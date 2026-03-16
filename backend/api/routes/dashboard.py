from fastapi import APIRouter, Depends
from backend.core.database import db
from backend.core.security import get_current_user
from bson import ObjectId

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

@router.get("/stats")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    stats = {}
    
    if current_user["role"] == "agent":
        properties = await db.properties.count_documents({"agent_id": current_user["_id"]})
        occupied = await db.properties.count_documents({"agent_id": current_user["_id"], "status": "occupied"})
        pending_receipts = await db.receipts.count_documents({"status": "pending"})
        pending_maintenance = await db.maintenance_requests.count_documents({"status": "pending"})
        
        stats = {
            "total_properties": properties,
            "occupied_properties": occupied,
            "vacant_properties": properties - occupied,
            "pending_receipts": pending_receipts,
            "pending_maintenance": pending_maintenance
        }
    
    elif current_user["role"] == "landlord":
        properties = await db.properties.find({"landlord_id": current_user["_id"]}).to_list(100)
        property_ids = [str(prop["_id"]) for prop in properties]
        
        total_properties = len(properties)
        occupied = len([p for p in properties if p["status"] == "occupied"])
        
        approved_receipts = await db.receipts.count_documents({
            "property_id": {"$in": property_ids},
            "status": "approved"
        })
        
        pending_receipts = await db.receipts.count_documents({
            "property_id": {"$in": property_ids},
            "status": "pending"
        })
        
        stats = {
            "total_properties": total_properties,
            "occupied_properties": occupied,
            "approved_receipts": approved_receipts,
            "pending_receipts": pending_receipts
        }
    
    elif current_user["role"] == "tenant":
        property_doc = await db.properties.find_one({"tenant_id": current_user["_id"]})
        if property_doc:
            property_id = str(property_doc["_id"])
            total_receipts = await db.receipts.count_documents({"property_id": property_id})
            approved_receipts = await db.receipts.count_documents({"property_id": property_id, "status": "approved"})
            pending_receipts = await db.receipts.count_documents({"property_id": property_id, "status": "pending"})
            maintenance_requests = await db.maintenance_requests.count_documents({"property_id": property_id})
            
            stats = {
                "total_receipts": total_receipts,
                "approved_receipts": approved_receipts,
                "pending_receipts": pending_receipts,
                "maintenance_requests": maintenance_requests,
                "monthly_rent": property_doc.get("monthly_rent", 0)
            }
        else:
            stats = {"message": "No property assigned"}
    
    return stats
