from fastapi import APIRouter, HTTPException, Depends
from bson import ObjectId
from datetime import datetime
from backend.core.database import db, serialize_doc
from backend.models.schemas import CreatePropertyRequest, AssignTenantRequest
from backend.core.security import get_current_user

router = APIRouter(prefix="/properties", tags=["properties"])

@router.post("/create")
async def create_property(request: CreatePropertyRequest, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "agent"]:
        raise HTTPException(status_code=403, detail="Only agents can create properties")
    
    landlord = await db.users.find_one({"_id": ObjectId(request.landlord_id), "role": "landlord"})
    if not landlord:
        raise HTTPException(status_code=404, detail="Landlord not found")
    
    property_doc = {
        "address": request.address,
        "city": request.city,
        "district": request.district,
        "property_type": request.property_type,
        "landlord_id": request.landlord_id,
        "agent_id": current_user["_id"],
        "monthly_rent": request.monthly_rent,
        "description": request.description,
        "status": "vacant",
        "tenant_id": None,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    result = await db.properties.insert_one(property_doc)
    return {"success": True, "property_id": str(result.inserted_id)}

@router.get("/list")
async def list_properties(current_user: dict = Depends(get_current_user)):
    query = {}
    if current_user["role"] == "agent":
        query["agent_id"] = current_user["_id"]
    elif current_user["role"] == "landlord":
        query["landlord_id"] = current_user["_id"]
    elif current_user["role"] == "tenant":
        query["tenant_id"] = current_user["_id"]
    
    properties = await db.properties.find(query).to_list(1000)
    landlord_ids = list(set([prop.get("landlord_id") for prop in properties if prop.get("landlord_id")]))
    tenant_ids = list(set([prop.get("tenant_id") for prop in properties if prop.get("tenant_id")]))
    all_user_ids = landlord_ids + tenant_ids
    
    users = {}
    if all_user_ids:
        user_list = await db.users.find({"_id": {"$in": [ObjectId(uid) for uid in all_user_ids]}}).to_list(1000)
        users = {str(user["_id"]): user for user in user_list}
    
    for prop in properties:
        prop["_id"] = str(prop["_id"])
        if prop.get("landlord_id"):
            landlord = users.get(prop["landlord_id"])
            prop["landlord_name"] = landlord["full_name"] if landlord else "Unknown"
        if prop.get("tenant_id"):
            tenant = users.get(prop["tenant_id"])
            prop["tenant_name"] = tenant["full_name"] if tenant else "Unknown"
            prop["tenant_username"] = tenant["username"] if tenant else "Unknown"
        else:
            prop["tenant_name"] = None
            prop["tenant_username"] = None
    
    return {"properties": properties}

@router.get("/{property_id}")
async def get_property(property_id: str, current_user: dict = Depends(get_current_user)):
    try:
        property_doc = await db.properties.find_one({"_id": ObjectId(property_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid property ID")
    if not property_doc:
        raise HTTPException(status_code=404, detail="Property not found")
    
    if current_user["role"] == "landlord" and property_doc["landlord_id"] != current_user["_id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    if current_user["role"] == "tenant" and property_doc.get("tenant_id") != current_user["_id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    property_doc = serialize_doc(property_doc)
    if property_doc.get("landlord_id"):
        landlord = await db.users.find_one({"_id": ObjectId(property_doc["landlord_id"])})
        property_doc["landlord_name"] = landlord["full_name"] if landlord else "Unknown"
    if property_doc.get("tenant_id"):
        tenant = await db.users.find_one({"_id": ObjectId(property_doc["tenant_id"])})
        property_doc["tenant_name"] = tenant["full_name"] if tenant else "Unknown"
        property_doc["tenant_username"] = tenant["username"] if tenant else "Unknown"
    return property_doc

@router.put("/assign-tenant")
async def assign_tenant(request: AssignTenantRequest, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "agent"]:
        raise HTTPException(status_code=403, detail="Only agents can assign tenants")
    tenant = await db.users.find_one({"_id": ObjectId(request.tenant_id), "role": "tenant"})
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")
    
    result = await db.properties.update_one(
        {"_id": ObjectId(request.property_id)},
        {
            "$set": {
                "tenant_id": request.tenant_id,
                "status": "occupied",
                "updated_at": datetime.utcnow()
            }
        }
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Property not found")
    return {"success": True}
