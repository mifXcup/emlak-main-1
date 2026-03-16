from fastapi import APIRouter, HTTPException, Depends
from typing import Optional
from bson import ObjectId
from datetime import datetime
from backend.core.database import db
from backend.models.schemas import CreateUserRequest, GenerateUsernameRequest
from backend.core.security import get_current_user, hash_password, generate_unique_username

router = APIRouter(prefix="/users", tags=["users"])

@router.post("/generate-username")
async def generate_username_route(request: GenerateUsernameRequest):
    username = generate_unique_username(request.full_name)
    while await db.users.find_one({"username": username}):
        username = generate_unique_username(request.full_name)
    return {"username": username}

@router.post("/create")
async def create_user(request: CreateUserRequest, current_user: dict = Depends(get_current_user)):
    if request.role == "agent" and current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only admins can create agents")
    if request.role in ["landlord", "tenant"] and current_user["role"] not in ["admin", "agent"]:
        raise HTTPException(status_code=403, detail="Only admins and agents can create landlords/tenants")
    
    existing_user = await db.users.find_one({"username": request.username})
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already exists")
    
    if request.role == "tenant" and request.property_id:
        property_doc = await db.properties.find_one({"_id": ObjectId(request.property_id)})
        if not property_doc:
            raise HTTPException(status_code=404, detail="Property not found")
    
    user_doc = {
        "username": request.username,
        "password": hash_password(request.password),
        "role": request.role,
        "full_name": request.full_name,
        "phone": request.phone,
        "created_by": current_user["_id"],
        "created_at": datetime.utcnow(),
        "active": True
    }
    
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    
    if request.role == "tenant" and request.property_id:
        await db.properties.update_one(
            {"_id": ObjectId(request.property_id)},
            {
                "$set": {
                    "tenant_id": user_id,
                    "status": "occupied",
                    "updated_at": datetime.utcnow()
                }
            }
        )
    return {"success": True, "user_id": user_id, "username": request.username}

@router.get("/list")
async def list_users(role: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if current_user["role"] == "agent":
        query["created_by"] = current_user["_id"]
    if role:
        query["role"] = role
    users = await db.users.find(query).to_list(1000)
    for user in users:
        user["_id"] = str(user["_id"])
        del user["password"]
    return {"users": users}
