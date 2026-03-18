from fastapi import APIRouter, Depends
from backend.core.database import supabase
from backend.core.security import get_current_user

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

@router.get("/stats")
def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    stats = {}
    uid = current_user["id"]

    if current_user["role"] == "agent":
        total = supabase.table('properties').select('id', count='exact').eq('agent_id', uid).execute()
        occupied = supabase.table('properties').select('id', count='exact').eq('agent_id', uid).eq('status', 'occupied').execute()

        # Agent'in mulklerine ait makbuz ve bakim sayilari
        props = supabase.table('properties').select('id').eq('agent_id', uid).execute()
        prop_ids = [p['id'] for p in props.data]

        pending_receipts = 0
        pending_maintenance = 0
        if prop_ids:
            pr = supabase.table('receipts').select('id', count='exact').in_('property_id', prop_ids).eq('status', 'pending').execute()
            pending_receipts = pr.count or 0
            pm = supabase.table('maintenance_requests').select('id', count='exact').in_('property_id', prop_ids).eq('status', 'pending').execute()
            pending_maintenance = pm.count or 0

        total_count = total.count or 0
        occupied_count = occupied.count or 0
        stats = {
            "total_properties": total_count,
            "occupied_properties": occupied_count,
            "vacant_properties": total_count - occupied_count,
            "pending_receipts": pending_receipts,
            "pending_maintenance": pending_maintenance
        }

    elif current_user["role"] == "landlord":
        props = supabase.table('properties').select('id, status').eq('landlord_id', uid).execute()
        properties = props.data
        prop_ids = [p['id'] for p in properties]

        total_properties = len(properties)
        occupied = len([p for p in properties if p['status'] == 'occupied'])

        approved_receipts = 0
        pending_receipts = 0
        if prop_ids:
            ar = supabase.table('receipts').select('id', count='exact').in_('property_id', prop_ids).eq('status', 'approved').execute()
            approved_receipts = ar.count or 0
            pr = supabase.table('receipts').select('id', count='exact').in_('property_id', prop_ids).eq('status', 'pending').execute()
            pending_receipts = pr.count or 0

        stats = {
            "total_properties": total_properties,
            "occupied_properties": occupied,
            "approved_receipts": approved_receipts,
            "pending_receipts": pending_receipts
        }

    elif current_user["role"] == "tenant":
        prop = supabase.table('properties').select('id, monthly_rent').eq('tenant_id', uid).limit(1).execute()
        if prop.data:
            property_id = prop.data[0]['id']
            monthly_rent = prop.data[0].get('monthly_rent', 0)

            tr = supabase.table('receipts').select('id', count='exact').eq('property_id', property_id).execute()
            ar = supabase.table('receipts').select('id', count='exact').eq('property_id', property_id).eq('status', 'approved').execute()
            pr = supabase.table('receipts').select('id', count='exact').eq('property_id', property_id).eq('status', 'pending').execute()
            mr = supabase.table('maintenance_requests').select('id', count='exact').eq('property_id', property_id).execute()

            stats = {
                "total_receipts": tr.count or 0,
                "approved_receipts": ar.count or 0,
                "pending_receipts": pr.count or 0,
                "maintenance_requests": mr.count or 0,
                "monthly_rent": monthly_rent
            }
        else:
            stats = {"message": "No property assigned"}

    return stats
