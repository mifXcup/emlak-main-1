from fastapi import APIRouter, HTTPException, Depends
from datetime import datetime
from backend.core.database import supabase
from backend.models.schemas import CreatePropertyRequest, AssignTenantRequest
from backend.core.security import get_current_user

router = APIRouter(prefix="/properties", tags=["properties"])

@router.post("/create")
def create_property(request: CreatePropertyRequest, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "agent"]:
        raise HTTPException(status_code=403, detail="Yalnizca agent mulk olusturabilir")

    # Landlord kontrolu
    landlord = supabase.table('users').select('id, full_name').eq('id', request.landlord_id).eq('role', 'landlord').single().execute()
    if not landlord.data:
        raise HTTPException(status_code=404, detail="Ev sahibi bulunamadi")

    now = datetime.utcnow().isoformat()
    property_doc = {
        "address": request.address,
        "city": request.city,
        "district": request.district,
        "property_type": request.property_type,
        "landlord_id": request.landlord_id,
        "agent_id": current_user["id"],
        "monthly_rent": request.monthly_rent,
        "description": request.description,
        "status": "vacant",
        "tenant_id": None,
        "created_at": now,
        "updated_at": now
    }

    result = supabase.table('properties').insert(property_doc).execute()
    return {"success": True, "property_id": result.data[0]['id']}

@router.get("/list")
def list_properties(current_user: dict = Depends(get_current_user)):
    query = supabase.table('properties').select('*')

    if current_user["role"] == "agent":
        query = query.eq('agent_id', current_user['id'])
    elif current_user["role"] == "landlord":
        query = query.eq('landlord_id', current_user['id'])
    elif current_user["role"] == "tenant":
        query = query.eq('tenant_id', current_user['id'])

    properties = query.execute().data

    # Landlord ve tenant isimlerini cek
    landlord_ids = list(set([p.get('landlord_id') for p in properties if p.get('landlord_id')]))
    tenant_ids = list(set([p.get('tenant_id') for p in properties if p.get('tenant_id')]))
    all_user_ids = landlord_ids + tenant_ids

    users = {}
    if all_user_ids:
        user_list = supabase.table('users').select('id, full_name, email').in_('id', all_user_ids).execute().data
        users = {u['id']: u for u in user_list}

    for prop in properties:
        if prop.get('landlord_id'):
            landlord = users.get(prop['landlord_id'])
            prop['landlord_name'] = landlord['full_name'] if landlord else 'Unknown'
        if prop.get('tenant_id'):
            tenant = users.get(prop['tenant_id'])
            prop['tenant_name'] = tenant['full_name'] if tenant else 'Unknown'
            prop['tenant_email'] = tenant.get('email', 'Unknown') if tenant else 'Unknown'
        else:
            prop['tenant_name'] = None
            prop['tenant_email'] = None

    return {"properties": properties}

@router.get("/{property_id}")
def get_property(property_id: str, current_user: dict = Depends(get_current_user)):
    result = supabase.table('properties').select('*').eq('id', property_id).single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Mulk bulunamadi")

    property_doc = result.data

    if current_user["role"] == "landlord" and property_doc["landlord_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Erisim engellendi")
    if current_user["role"] == "tenant" and property_doc.get("tenant_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="Erisim engellendi")

    if property_doc.get("landlord_id"):
        landlord = supabase.table('users').select('full_name').eq('id', property_doc['landlord_id']).single().execute()
        property_doc["landlord_name"] = landlord.data['full_name'] if landlord.data else "Unknown"
    if property_doc.get("tenant_id"):
        tenant = supabase.table('users').select('full_name, email').eq('id', property_doc['tenant_id']).single().execute()
        property_doc["tenant_name"] = tenant.data['full_name'] if tenant.data else "Unknown"
        property_doc["tenant_email"] = tenant.data.get('email', 'Unknown') if tenant.data else "Unknown"

    return property_doc

@router.put("/assign-tenant")
def assign_tenant(request: AssignTenantRequest, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "agent"]:
        raise HTTPException(status_code=403, detail="Yalnizca agent kiraci atayabilir")

    tenant = supabase.table('users').select('id').eq('id', request.tenant_id).eq('role', 'tenant').single().execute()
    if not tenant.data:
        raise HTTPException(status_code=404, detail="Kiraci bulunamadi")

    result = supabase.table('properties').update({
        'tenant_id': request.tenant_id,
        'status': 'occupied',
        'updated_at': datetime.utcnow().isoformat()
    }).eq('id', request.property_id).execute()

    if not result.data:
        raise HTTPException(status_code=404, detail="Mulk bulunamadi")

    return {"success": True}
