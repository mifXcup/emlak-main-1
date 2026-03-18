from fastapi import APIRouter, HTTPException, Depends
from typing import Optional
from datetime import datetime
from backend.core.database import supabase
from backend.models.schemas import CreateMaintenanceRequest, UpdateMaintenanceStatusRequest
from backend.core.security import get_current_user

router = APIRouter(prefix="/maintenance", tags=["maintenance"])

@router.post("/create")
def create_maintenance_request(request: CreateMaintenanceRequest, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["agent", "tenant"]:
        raise HTTPException(status_code=403, detail="Yalnizca agent ve kiraciler bakim talebi olusturabilir")

    prop = supabase.table('properties').select('*').eq('id', request.property_id).single().execute()
    if not prop.data:
        raise HTTPException(status_code=404, detail="Mulk bulunamadi")

    property_doc = prop.data

    if current_user["role"] == "tenant" and property_doc.get("tenant_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="Yalnizca kendi mulkunuz icin talep olusturabilirsiniz")

    now = datetime.utcnow().isoformat()
    maintenance_doc = {
        "property_id": request.property_id,
        "created_by": current_user["id"],
        "creator_name": current_user["full_name"],
        "creator_role": current_user["role"],
        "title": request.title,
        "description": request.description,
        "photo_urls": request.photo_urls,
        "priority": request.priority,
        "status": "pending",
        "created_at": now,
        "updated_at": now,
        "assigned_to": None,
        "status_notes": None
    }

    result = supabase.table('maintenance_requests').insert(maintenance_doc).execute()
    request_id = result.data[0]['id']

    # Bildirimler
    notifications_sent = []

    if property_doc.get("agent_id"):
        supabase.table('notifications').insert({
            "user_id": property_doc["agent_id"],
            "type": "maintenance_request",
            "title": "Yeni Bakim Talebi",
            "message": f"{current_user['full_name']} bir bakim talebi olusturdu: {request.title}",
            "related_id": request_id,
            "read": False,
            "created_at": now
        }).execute()
        notifications_sent.append("agent")

    if property_doc.get("landlord_id"):
        supabase.table('notifications').insert({
            "user_id": property_doc["landlord_id"],
            "type": "maintenance_request",
            "title": "Yeni Bakim Talebi",
            "message": f"Mulkunuz icin yeni bakim talebi: {request.title}",
            "related_id": request_id,
            "read": False,
            "created_at": now
        }).execute()
        notifications_sent.append("landlord")

    if current_user["role"] == "agent" and property_doc.get("tenant_id"):
        supabase.table('notifications').insert({
            "user_id": property_doc["tenant_id"],
            "type": "maintenance_request",
            "title": "Yeni Bakim Talebi",
            "message": f"Mulkunuz icin bakim talebi olusturuldu: {request.title}",
            "related_id": request_id,
            "read": False,
            "created_at": now
        }).execute()
        notifications_sent.append("tenant")

    return {
        "success": True,
        "request_id": request_id,
        "notifications_sent": notifications_sent
    }

@router.get("/list")
def list_maintenance_requests(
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

    query = supabase.table('maintenance_requests').select('*')

    if property_id:
        query = query.eq('property_id', property_id)
    elif property_ids is not None:
        if not property_ids:
            return {"maintenance_requests": []}
        query = query.in_('property_id', property_ids)

    if status:
        query = query.eq('status', status)

    query = query.order('created_at', desc=True)
    requests = query.execute().data

    # Mulk adreslerini cek
    req_prop_ids = list(set([r.get('property_id') for r in requests if r.get('property_id')]))
    properties_dict = {}
    if req_prop_ids:
        props_list = supabase.table('properties').select('id, address').in_('id', req_prop_ids).execute().data
        properties_dict = {p['id']: p for p in props_list}

    for req in requests:
        if req.get('property_id'):
            prop = properties_dict.get(req['property_id'])
            if prop:
                req['property_address'] = prop['address']

    return {"maintenance_requests": requests}

@router.put("/{request_id}/status")
def update_maintenance_status(
    request_id: str,
    request: UpdateMaintenanceStatusRequest,
    current_user: dict = Depends(get_current_user)
):
    if current_user["role"] not in ["admin", "agent", "landlord"]:
        raise HTTPException(status_code=403, detail="Yalnizca agent ve ev sahipleri bakim taleplerini guncelleyebilir")

    maintenance_req = supabase.table('maintenance_requests').select('*').eq('id', request_id).single().execute()
    if not maintenance_req.data:
        raise HTTPException(status_code=404, detail="Bakim talebi bulunamadi")

    if current_user["role"] == "landlord":
        prop = supabase.table('properties').select('landlord_id').eq('id', maintenance_req.data['property_id']).single().execute()
        if prop.data and prop.data['landlord_id'] != current_user['id']:
            raise HTTPException(status_code=403, detail="Erisim engellendi")

    supabase.table('maintenance_requests').update({
        'status': request.status,
        'status_notes': request.notes,
        'updated_at': datetime.utcnow().isoformat()
    }).eq('id', request_id).execute()

    return {"success": True}
