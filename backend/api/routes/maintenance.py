from fastapi import APIRouter, HTTPException, Depends
from typing import Optional
from bson import ObjectId
from datetime import datetime
from backend.core.database import db
from backend.models.schemas import CreateMaintenanceRequest, UpdateMaintenanceStatusRequest
from backend.core.security import get_current_user

router = APIRouter(prefix="/maintenance", tags=["maintenance"])

@router.post("/create")
async def create_maintenance_request(request: CreateMaintenanceRequest, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["agent", "tenant"]:
        raise HTTPException(status_code=403, detail="Only agents and tenants can create maintenance requests")
    
    property_doc = await db.properties.find_one({"_id": ObjectId(request.property_id)})
    if not property_doc:
        raise HTTPException(status_code=404, detail="Property not found")
    
    if current_user["role"] == "tenant" and property_doc.get("tenant_id") != current_user["_id"]:
        raise HTTPException(status_code=403, detail="You can only create requests for your property")
    
    maintenance_doc = {
        "property_id": request.property_id,
        "created_by": current_user["_id"],
        "creator_name": current_user["full_name"],
        "creator_role": current_user["role"],
        "title": request.title,
        "description": request.description,
        "photos": request.photos,
        "priority": request.priority,
        "status": "pending",
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
        "assigned_to": None,
        "status_notes": None
    }
    
    result = await db.maintenance_requests.insert_one(maintenance_doc)
    
    notifications_sent = []
    
    if property_doc.get("agent_id"):
        agent = await db.users.find_one({"_id": ObjectId(property_doc["agent_id"])})
        if agent:
            notification_doc = {
                "user_id": property_doc["agent_id"],
                "type": "maintenance_request",
                "title": "Yeni Bakım Talebi",
                "message": f"{current_user['full_name']} bir bakım talebi oluşturdu: {request.title}",
                "related_id": str(result.inserted_id),
                "read": False,
                "created_at": datetime.utcnow()
            }
            await db.notifications.insert_one(notification_doc)
            notifications_sent.append("agent")
    
    if property_doc.get("landlord_id"):
        landlord = await db.users.find_one({"_id": ObjectId(property_doc["landlord_id"])})
        if landlord:
            notification_doc = {
                "user_id": property_doc["landlord_id"],
                "type": "maintenance_request",
                "title": "Yeni Bakım Talebi",
                "message": f"Mülkünüz için yeni bakım talebi: {request.title}",
                "related_id": str(result.inserted_id),
                "read": False,
                "created_at": datetime.utcnow()
            }
            await db.notifications.insert_one(notification_doc)
            notifications_sent.append("landlord")
    
    if current_user["role"] == "agent" and property_doc.get("tenant_id"):
        tenant = await db.users.find_one({"_id": ObjectId(property_doc["tenant_id"])})
        if tenant:
            notification_doc = {
                "user_id": property_doc["tenant_id"],
                "type": "maintenance_request",
                "title": "Yeni Bakım Talebi",
                "message": f"Mülkünüz için bakım talebi oluşturuldu: {request.title}",
                "related_id": str(result.inserted_id),
                "read": False,
                "created_at": datetime.utcnow()
            }
            await db.notifications.insert_one(notification_doc)
            notifications_sent.append("tenant")
    
    return {
        "success": True,
        "request_id": str(result.inserted_id),
        "notifications_sent": notifications_sent
    }

@router.get("/list")
async def list_maintenance_requests(
    property_id: Optional[str] = None,
    status: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if current_user["role"] == "tenant":
        tenant_properties = await db.properties.find({"tenant_id": current_user["_id"]}).to_list(100)
        property_ids = [str(prop["_id"]) for prop in tenant_properties]
        query["property_id"] = {"$in": property_ids}
    elif current_user["role"] == "landlord":
        landlord_properties = await db.properties.find({"landlord_id": current_user["_id"]}).to_list(100)
        property_ids = [str(prop["_id"]) for prop in landlord_properties]
        query["property_id"] = {"$in": property_ids}
    elif current_user["role"] == "agent":
        agent_properties = await db.properties.find({"agent_id": current_user["_id"]}).to_list(1000)
        property_ids = [str(prop["_id"]) for prop in agent_properties]
        query["property_id"] = {"$in": property_ids}
    
    if property_id:
        query["property_id"] = property_id
    if status:
        query["status"] = status
    
    requests = await db.maintenance_requests.find(query).sort("created_at", -1).to_list(1000)
    
    property_ids = list(set([req.get("property_id") for req in requests if req.get("property_id")]))
    properties_dict = {}
    if property_ids:
        properties_list = await db.properties.find({"_id": {"$in": [ObjectId(pid) for pid in property_ids]}}).to_list(1000)
        properties_dict = {str(prop["_id"]): prop for prop in properties_list}
    
    for req in requests:
        req["_id"] = str(req["_id"])
        if req.get("property_id"):
            prop = properties_dict.get(req["property_id"])
            if prop:
                req["property_address"] = prop["address"]
    
    return {"maintenance_requests": requests}

@router.put("/{request_id}/status")
async def update_maintenance_status(
    request_id: str,
    request: UpdateMaintenanceStatusRequest,
    current_user: dict = Depends(get_current_user)
):
    if current_user["role"] not in ["admin", "agent", "landlord"]:
        raise HTTPException(status_code=403, detail="Only agents and landlords can update maintenance requests")
    
    maintenance_req = await db.maintenance_requests.find_one({"_id": ObjectId(request_id)})
    if not maintenance_req:
        raise HTTPException(status_code=404, detail="Maintenance request not found")
    
    property_doc = await db.properties.find_one({"_id": ObjectId(maintenance_req["property_id"])})
    if current_user["role"] == "landlord" and property_doc["landlord_id"] != current_user["_id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    result = await db.maintenance_requests.update_one(
        {"_id": ObjectId(request_id)},
        {
            "$set": {
                "status": request.status,
                "status_notes": request.notes,
                "updated_at": datetime.utcnow()
            }
        }
    )
    return {"success": True}
