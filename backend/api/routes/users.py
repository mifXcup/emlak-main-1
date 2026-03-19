from fastapi import APIRouter, HTTPException, Depends
from typing import Optional
from datetime import datetime
import time
from core.database import supabase
from models.schemas import CreateUserRequest
from core.security import get_current_user

router = APIRouter(prefix="/users", tags=["users"])

@router.post("/create")
def create_user(request: CreateUserRequest, current_user: dict = Depends(get_current_user)):
    # Yetki kontrolu
    if request.role == "agent" and current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Yalnizca admin agent olusturabilir")
    if request.role in ["landlord", "tenant", "employee"] and current_user["role"] not in ["admin", "agent"]:
        raise HTTPException(status_code=403, detail="Yalnizca admin veya agent kullanici olusturabilir")

    if request.role == "tenant" and request.property_id:
        prop = supabase.table('properties').select('id').eq('id', request.property_id).single().execute()
        if not prop.data:
            raise HTTPException(status_code=404, detail="Mulk bulunamadi")

    # Supabase Auth'a ekle (trigger public.users'a yazar)
    if request.password:
        auth_response = supabase.auth.admin.create_user({
            'email': request.email,
            'password': request.password,
            'email_confirm': True,
            'user_metadata': {
                'role': request.role,
                'full_name': request.full_name,
                'phone': request.phone or ''
            }
        })
    else:
        auth_response = supabase.auth.admin.invite_user_by_email(
            request.email,
            options={
                'data': {
                    'role': request.role,
                    'full_name': request.full_name,
                    'phone': request.phone or ''
                },
                'redirect_to': 'emlak://auth/callback'
            }
        )

    if not auth_response.user:
        raise HTTPException(status_code=400, detail="Kullanici olusturulamadi")

    # Trigger public.users'a async yazabilir; 3 deneme yap
    auth_id = str(auth_response.user.id)
    profile_data = None
    for attempt in range(3):
        result = supabase.table('users').select('*').eq('auth_id', auth_id).maybeSingle().execute()
        if result.data:
            profile_data = result.data
            break
        time.sleep(0.5)

    if not profile_data:
        # Trigger çalışmadıysa doğrudan ekle
        insert_result = supabase.table('users').insert({
            'auth_id': auth_id,
            'email': request.email,
            'full_name': request.full_name,
            'role': request.role,
            'phone': request.phone,
            'created_by': current_user['id'],
        }).execute()
        if not insert_result.data:
            raise HTTPException(status_code=500, detail="Profil olusturulamadi")
        profile_data = insert_result.data[0]
    else:
        supabase.table('users').update({
            'created_by': current_user['id'],
            'phone': request.phone
        }).eq('id', profile_data['id']).execute()

    user_id = profile_data['id']

    # Tenant ise mulke ata
    if request.role == "tenant" and request.property_id:
        supabase.table('properties').update({
            'tenant_id': user_id,
            'status': 'occupied',
            'updated_at': datetime.utcnow().isoformat()
        }).eq('id', request.property_id).execute()

    return {"success": True, "user_id": user_id, "message": "Kullanici basariyla olusturuldu"}

@router.get("/list")
def list_users(role: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "agent", "employee"]:
        raise HTTPException(status_code=403, detail="Yetkiniz yok")

    query = supabase.table('users').select('id, email, full_name, role, phone, active, created_at')

    if current_user["role"] == "agent":
        query = query.eq('created_by', current_user['id'])

    if role:
        query = query.eq('role', role)

    result = query.execute()

    return {"users": result.data}
