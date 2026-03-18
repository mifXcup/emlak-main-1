from fastapi import APIRouter, HTTPException, Depends
from typing import Optional
from datetime import datetime
from backend.core.database import supabase
from backend.models.schemas import UploadReceiptRequest, UpdateReceiptStatusRequest
from backend.core.security import get_current_user

router = APIRouter(prefix="/receipts", tags=["receipts"])

@router.post("/upload")
def upload_receipt(request: UploadReceiptRequest, current_user: dict = Depends(get_current_user)):
    prop = supabase.table('properties').select('id, tenant_id').eq('id', request.property_id).single().execute()
    if not prop.data:
        raise HTTPException(status_code=404, detail="Mulk bulunamadi")

    if current_user["role"] == "tenant" and prop.data.get("tenant_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="Yalnizca kendi mulkunuz icin makbuz yukleyebilirsiniz")

    now = datetime.utcnow().isoformat()
    receipt_doc = {
        "property_id": request.property_id,
        "uploaded_by": current_user["id"],
        "uploader_name": current_user["full_name"],
        "receipt_type": request.receipt_type,
        "amount": request.amount,
        "month": request.month,
        "document_url": request.document_url,
        "notes": request.notes,
        "status": "pending",
        "created_at": now,
        "updated_at": now,
        "reviewed_by": None,
        "review_notes": None
    }

    result = supabase.table('receipts').insert(receipt_doc).execute()
    return {"success": True, "receipt_id": result.data[0]['id']}

@router.get("/list")
def list_receipts(
    property_id: Optional[str] = None,
    status: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    # Rol bazli mulk ID'leri
    if current_user["role"] == "tenant":
        props = supabase.table('properties').select('id').eq('tenant_id', current_user['id']).execute()
        property_ids = [p['id'] for p in props.data]
    elif current_user["role"] == "landlord":
        props = supabase.table('properties').select('id').eq('landlord_id', current_user['id']).execute()
        property_ids = [p['id'] for p in props.data]
    elif current_user["role"] == "agent":
        props = supabase.table('properties').select('id').eq('agent_id', current_user['id']).execute()
        property_ids = [p['id'] for p in props.data]
    else:
        property_ids = None  # admin — tumu

    query = supabase.table('receipts').select('*')

    if property_id:
        query = query.eq('property_id', property_id)
    elif property_ids is not None:
        if not property_ids:
            return {"receipts": []}
        query = query.in_('property_id', property_ids)

    if status:
        query = query.eq('status', status)

    query = query.order('created_at', desc=True)
    receipts = query.execute().data

    # Mulk adreslerini cek
    receipt_prop_ids = list(set([r.get('property_id') for r in receipts if r.get('property_id')]))
    properties_dict = {}
    if receipt_prop_ids:
        props_list = supabase.table('properties').select('id, address').in_('id', receipt_prop_ids).execute().data
        properties_dict = {p['id']: p for p in props_list}

    for receipt in receipts:
        if receipt.get('property_id'):
            prop = properties_dict.get(receipt['property_id'])
            if prop:
                receipt['property_address'] = prop['address']

    return {"receipts": receipts}

@router.put("/{receipt_id}/status")
def update_receipt_status(
    receipt_id: str,
    request: UpdateReceiptStatusRequest,
    current_user: dict = Depends(get_current_user)
):
    if current_user["role"] not in ["admin", "agent", "landlord"]:
        raise HTTPException(status_code=403, detail="Yalnizca agent ve ev sahipleri makbuz onaylayabilir")

    receipt = supabase.table('receipts').select('*').eq('id', receipt_id).single().execute()
    if not receipt.data:
        raise HTTPException(status_code=404, detail="Makbuz bulunamadi")

    if current_user["role"] == "landlord":
        prop = supabase.table('properties').select('landlord_id').eq('id', receipt.data['property_id']).single().execute()
        if prop.data and prop.data['landlord_id'] != current_user['id']:
            raise HTTPException(status_code=403, detail="Erisim engellendi")

    supabase.table('receipts').update({
        'status': request.status,
        'reviewed_by': current_user['id'],
        'reviewer_name': current_user['full_name'],
        'review_notes': request.notes,
        'updated_at': datetime.utcnow().isoformat()
    }).eq('id', receipt_id).execute()

    return {"success": True}
