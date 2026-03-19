from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
from datetime import datetime, timedelta
import jwt
import bcrypt
import random
import string

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
SECRET_KEY = os.environ['JWT_SECRET_KEY']
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 30

security = HTTPBearer()

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# ==================== MODELS ====================

class UserRole(str):
    ADMIN = "admin"
    AGENT = "agent"
    LANDLORD = "landlord"
    TENANT = "tenant"

class PropertyStatus(str):
    VACANT = "vacant"
    OCCUPIED = "occupied"
    MAINTENANCE = "maintenance"

class ReceiptStatus(str):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"

class MaintenanceStatus(str):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    REJECTED = "rejected"

# Request/Response Models
class LoginRequest(BaseModel):
    username: str
    password: str

class LoginResponse(BaseModel):
    token: str
    user: dict

class CreateUserRequest(BaseModel):
    username: str
    password: str
    role: Literal["agent", "landlord", "tenant"]
    full_name: str
    phone: Optional[str] = None
    property_id: Optional[str] = None  # For tenants

class GenerateUsernameRequest(BaseModel):
    full_name: str

class CreatePropertyRequest(BaseModel):
    address: str
    city: str
    district: str
    property_type: str  # apartment, house, commercial
    landlord_id: str
    monthly_rent: float
    description: Optional[str] = None

class AssignTenantRequest(BaseModel):
    property_id: str
    tenant_id: str

class UploadReceiptRequest(BaseModel):
    property_id: str
    receipt_type: Literal["rent", "dues", "other"]
    amount: float
    month: str  # Format: YYYY-MM
    document_base64: str  # Base64 encoded image or PDF
    document_type: str  # image/jpeg, image/png, application/pdf
    notes: Optional[str] = None

class UpdateReceiptStatusRequest(BaseModel):
    status: Literal["approved", "rejected"]
    notes: Optional[str] = None

class CreateMaintenanceRequest(BaseModel):
    property_id: str
    title: str
    description: str
    photos: List[str]  # Base64 encoded images
    priority: Literal["low", "medium", "high"] = "medium"

class UpdateMaintenanceStatusRequest(BaseModel):
    status: Literal["pending", "in_progress", "completed", "rejected"]
    notes: Optional[str] = None

# ==================== HELPER FUNCTIONS ====================

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_token(token: str):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    payload = verify_token(token)
    user_id = payload.get("user_id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    user["_id"] = str(user["_id"])
    return user

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def generate_unique_username(full_name: str) -> str:
    """Generate username like EMR-SEN315269"""
    parts = full_name.upper().split()
    if len(parts) >= 2:
        first = ''.join([c for c in parts[0] if c.isalnum()])[:3]
        last = ''.join([c for c in parts[1] if c.isalnum()])[:3]
        prefix = f"{first}-{last}"
    else:
        prefix = ''.join([c for c in parts[0] if c.isalnum()])[:6]
    
    random_num = ''.join(random.choices(string.digits, k=6))
    return f"{prefix}{random_num}"

def serialize_doc(doc):
    """Convert MongoDB document to JSON-serializable dict"""
    if doc is None:
        return None
    doc["_id"] = str(doc["_id"])
    if "created_at" in doc:
        doc["created_at"] = doc["created_at"].isoformat() if isinstance(doc["created_at"], datetime) else doc["created_at"]
    if "updated_at" in doc:
        doc["updated_at"] = doc["updated_at"].isoformat() if isinstance(doc["updated_at"], datetime) else doc["updated_at"]
    return doc

# ==================== AUTHENTICATION ROUTES ====================

@api_router.post("/auth/login", response_model=LoginResponse)
async def login(request: LoginRequest):
    user = await db.users.find_one({"username": request.username})
    if not user or not verify_password(request.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    
    token = create_access_token({"user_id": str(user["_id"]), "role": user["role"]})
    user["_id"] = str(user["_id"])
    del user["password"]
    
    return {"token": token, "user": user}

@api_router.get("/auth/verify")
async def verify_token_route(current_user: dict = Depends(get_current_user)):
    return {"valid": True, "user": current_user}

# ==================== USER MANAGEMENT ROUTES ====================

@api_router.post("/users/generate-username")
async def generate_username_route(request: GenerateUsernameRequest):
    username = generate_unique_username(request.full_name)
    # Check if username exists, regenerate if needed
    while await db.users.find_one({"username": username}):
        username = generate_unique_username(request.full_name)
    return {"username": username}

@api_router.post("/users/create")
async def create_user(request: CreateUserRequest, current_user: dict = Depends(get_current_user)):
    # Role-based access control
    if request.role == "agent" and current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only admins can create agents")
    
    if request.role in ["landlord", "tenant"] and current_user["role"] not in ["admin", "agent"]:
        raise HTTPException(status_code=403, detail="Only admins and agents can create landlords/tenants")
    
    # Check if username already exists
    existing_user = await db.users.find_one({"username": request.username})
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already exists")
    
    # For tenants, verify property exists
    if request.role == "tenant" and request.property_id:
        property_doc = await db.properties.find_one({"_id": ObjectId(request.property_id)})
        if not property_doc:
            raise HTTPException(status_code=404, detail="Property not found")
    
    # Create user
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
    
    # If tenant, assign to property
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

@api_router.get("/users/list")
async def list_users(role: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    
    # Agents can only see users they created
    if current_user["role"] == "agent":
        query["created_by"] = current_user["_id"]
    
    if role:
        query["role"] = role
    
    users = await db.users.find(query).to_list(1000)
    for user in users:
        user["_id"] = str(user["_id"])
        del user["password"]
    
    return {"users": users}

# ==================== PROPERTY MANAGEMENT ROUTES ====================

@api_router.post("/properties/create")
async def create_property(request: CreatePropertyRequest, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "agent"]:
        raise HTTPException(status_code=403, detail="Only agents can create properties")
    
    # Verify landlord exists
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

@api_router.get("/properties/list")
async def list_properties(current_user: dict = Depends(get_current_user)):
    query = {}
    
    if current_user["role"] == "agent":
        query["agent_id"] = current_user["_id"]
    elif current_user["role"] == "landlord":
        query["landlord_id"] = current_user["_id"]
    elif current_user["role"] == "tenant":
        query["tenant_id"] = current_user["_id"]
    
    properties = await db.properties.find(query).to_list(1000)
    
    # Optimize: Collect all unique user IDs and fetch in single query
    landlord_ids = list(set([prop.get("landlord_id") for prop in properties if prop.get("landlord_id")]))
    tenant_ids = list(set([prop.get("tenant_id") for prop in properties if prop.get("tenant_id")]))
    all_user_ids = landlord_ids + tenant_ids
    
    # Single query to fetch all users
    users = {}
    if all_user_ids:
        user_list = await db.users.find({"_id": {"$in": [ObjectId(uid) for uid in all_user_ids]}}).to_list(1000)
        users = {str(user["_id"]): user for user in user_list}
    
    # Enrich with user details using dictionary lookup
    for prop in properties:
        prop["_id"] = str(prop["_id"])
        
        # Get landlord details
        if prop.get("landlord_id"):
            landlord = users.get(prop["landlord_id"])
            prop["landlord_name"] = landlord["full_name"] if landlord else "Unknown"
        
        # Get tenant details
        if prop.get("tenant_id"):
            tenant = users.get(prop["tenant_id"])
            prop["tenant_name"] = tenant["full_name"] if tenant else "Unknown"
            prop["tenant_username"] = tenant["username"] if tenant else "Unknown"
        else:
            prop["tenant_name"] = None
            prop["tenant_username"] = None
    
    return {"properties": properties}

@api_router.get("/properties/{property_id}")
async def get_property(property_id: str, current_user: dict = Depends(get_current_user)):
    try:
        property_doc = await db.properties.find_one({"_id": ObjectId(property_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid property ID")
    
    if not property_doc:
        raise HTTPException(status_code=404, detail="Property not found")
    
    # Check access
    if current_user["role"] == "landlord" and property_doc["landlord_id"] != current_user["_id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    if current_user["role"] == "tenant" and property_doc.get("tenant_id") != current_user["_id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    property_doc = serialize_doc(property_doc)
    
    # Enrich with user details
    if property_doc.get("landlord_id"):
        landlord = await db.users.find_one({"_id": ObjectId(property_doc["landlord_id"])})
        property_doc["landlord_name"] = landlord["full_name"] if landlord else "Unknown"
    
    if property_doc.get("tenant_id"):
        tenant = await db.users.find_one({"_id": ObjectId(property_doc["tenant_id"])})
        property_doc["tenant_name"] = tenant["full_name"] if tenant else "Unknown"
        property_doc["tenant_username"] = tenant["username"] if tenant else "Unknown"
    
    return property_doc

@api_router.put("/properties/assign-tenant")
async def assign_tenant(request: AssignTenantRequest, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "agent"]:
        raise HTTPException(status_code=403, detail="Only agents can assign tenants")
    
    # Verify tenant exists
    tenant = await db.users.find_one({"_id": ObjectId(request.tenant_id), "role": "tenant"})
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")
    
    # Update property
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

# ==================== RECEIPT MANAGEMENT ROUTES ====================

@api_router.post("/receipts/upload")
async def upload_receipt(request: UploadReceiptRequest, current_user: dict = Depends(get_current_user)):
    # Verify property access
    property_doc = await db.properties.find_one({"_id": ObjectId(request.property_id)})
    if not property_doc:
        raise HTTPException(status_code=404, detail="Property not found")
    
    if current_user["role"] == "tenant" and property_doc.get("tenant_id") != current_user["_id"]:
        raise HTTPException(status_code=403, detail="You can only upload receipts for your property")
    
    receipt_doc = {
        "property_id": request.property_id,
        "uploaded_by": current_user["_id"],
        "uploader_name": current_user["full_name"],
        "receipt_type": request.receipt_type,
        "amount": request.amount,
        "month": request.month,
        "document_base64": request.document_base64,
        "document_type": request.document_type,
        "notes": request.notes,
        "status": "pending",
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
        "reviewed_by": None,
        "review_notes": None
    }
    
    result = await db.receipts.insert_one(receipt_doc)
    return {"success": True, "receipt_id": str(result.inserted_id)}

@api_router.get("/receipts/list")
async def list_receipts(
    property_id: Optional[str] = None,
    status: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    
    if current_user["role"] == "tenant":
        # Tenants see only their receipts
        tenant_properties = await db.properties.find({"tenant_id": current_user["_id"]}).to_list(100)
        property_ids = [str(prop["_id"]) for prop in tenant_properties]
        query["property_id"] = {"$in": property_ids}
    elif current_user["role"] == "landlord":
        # Landlords see receipts for their properties
        landlord_properties = await db.properties.find({"landlord_id": current_user["_id"]}).to_list(100)
        property_ids = [str(prop["_id"]) for prop in landlord_properties]
        query["property_id"] = {"$in": property_ids}
    elif current_user["role"] == "agent":
        # Agents see receipts for properties they manage
        agent_properties = await db.properties.find({"agent_id": current_user["_id"]}).to_list(1000)
        property_ids = [str(prop["_id"]) for prop in agent_properties]
        query["property_id"] = {"$in": property_ids}
    
    if property_id:
        query["property_id"] = property_id
    
    if status:
        query["status"] = status
    
    receipts = await db.receipts.find(query).sort("created_at", -1).to_list(1000)
    
    # Optimize: Collect all unique property IDs and fetch in single query
    property_ids = list(set([receipt.get("property_id") for receipt in receipts if receipt.get("property_id")]))
    
    # Single query to fetch all properties
    properties_dict = {}
    if property_ids:
        properties_list = await db.properties.find({"_id": {"$in": [ObjectId(pid) for pid in property_ids]}}).to_list(1000)
        properties_dict = {str(prop["_id"]): prop for prop in properties_list}
    
    # Enrich with property details using dictionary lookup
    for receipt in receipts:
        receipt["_id"] = str(receipt["_id"])
        if receipt.get("property_id"):
            prop = properties_dict.get(receipt["property_id"])
            if prop:
                receipt["property_address"] = prop["address"]
    
    return {"receipts": receipts}

@api_router.put("/receipts/{receipt_id}/status")
async def update_receipt_status(
    receipt_id: str,
    request: UpdateReceiptStatusRequest,
    current_user: dict = Depends(get_current_user)
):
    if current_user["role"] not in ["admin", "agent", "landlord"]:
        raise HTTPException(status_code=403, detail="Only agents and landlords can review receipts")
    
    receipt = await db.receipts.find_one({"_id": ObjectId(receipt_id)})
    if not receipt:
        raise HTTPException(status_code=404, detail="Receipt not found")
    
    # Verify access
    property_doc = await db.properties.find_one({"_id": ObjectId(receipt["property_id"])})
    if current_user["role"] == "landlord" and property_doc["landlord_id"] != current_user["_id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    result = await db.receipts.update_one(
        {"_id": ObjectId(receipt_id)},
        {
            "$set": {
                "status": request.status,
                "reviewed_by": current_user["_id"],
                "reviewer_name": current_user["full_name"],
                "review_notes": request.notes,
                "updated_at": datetime.utcnow()
            }
        }
    )
    
    return {"success": True}

# ==================== MAINTENANCE REQUEST ROUTES ====================

@api_router.post("/maintenance/create")
async def create_maintenance_request(request: CreateMaintenanceRequest, current_user: dict = Depends(get_current_user)):
    # Agents and tenants can create maintenance requests
    if current_user["role"] not in ["agent", "tenant"]:
        raise HTTPException(status_code=403, detail="Only agents and tenants can create maintenance requests")
    
    # Verify property exists
    property_doc = await db.properties.find_one({"_id": ObjectId(request.property_id)})
    if not property_doc:
        raise HTTPException(status_code=404, detail="Property not found")
    
    # If tenant, verify they are assigned to this property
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
    
    # Send notifications to agent, landlord, and tenant
    notifications_sent = []
    
    # Get agent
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
    
    # Get landlord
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
    
    # Get tenant (if request was created by agent)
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

@api_router.get("/maintenance/list")
async def list_maintenance_requests(
    property_id: Optional[str] = None,
    status: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    
    if current_user["role"] == "tenant":
        # Tenants see only their requests
        tenant_properties = await db.properties.find({"tenant_id": current_user["_id"]}).to_list(100)
        property_ids = [str(prop["_id"]) for prop in tenant_properties]
        query["property_id"] = {"$in": property_ids}
    elif current_user["role"] == "landlord":
        # Landlords see requests for their properties
        landlord_properties = await db.properties.find({"landlord_id": current_user["_id"]}).to_list(100)
        property_ids = [str(prop["_id"]) for prop in landlord_properties]
        query["property_id"] = {"$in": property_ids}
    elif current_user["role"] == "agent":
        # Agents see all requests for properties they manage
        agent_properties = await db.properties.find({"agent_id": current_user["_id"]}).to_list(1000)
        property_ids = [str(prop["_id"]) for prop in agent_properties]
        query["property_id"] = {"$in": property_ids}
    
    if property_id:
        query["property_id"] = property_id
    
    if status:
        query["status"] = status
    
    requests = await db.maintenance_requests.find(query).sort("created_at", -1).to_list(1000)
    
    # Optimize: Collect all unique property IDs and fetch in single query
    property_ids = list(set([req.get("property_id") for req in requests if req.get("property_id")]))
    
    # Single query to fetch all properties
    properties_dict = {}
    if property_ids:
        properties_list = await db.properties.find({"_id": {"$in": [ObjectId(pid) for pid in property_ids]}}).to_list(1000)
        properties_dict = {str(prop["_id"]): prop for prop in properties_list}
    
    # Enrich with property details using dictionary lookup
    for req in requests:
        req["_id"] = str(req["_id"])
        if req.get("property_id"):
            prop = properties_dict.get(req["property_id"])
            if prop:
                req["property_address"] = prop["address"]
    
    return {"maintenance_requests": requests}

@api_router.put("/maintenance/{request_id}/status")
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
    
    # Verify access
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

# ==================== DASHBOARD STATS ====================

@api_router.get("/dashboard/stats")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    stats = {}
    
    if current_user["role"] == "agent":
        # Agent stats
        properties = await db.properties.count_documents({"agent_id": current_user["_id"]})
        occupied = await db.properties.count_documents({"agent_id": current_user["_id"], "status": "occupied"})
        pending_receipts = await db.receipts.count_documents({
            "status": "pending"
        })
        pending_maintenance = await db.maintenance_requests.count_documents({
            "status": "pending"
        })
        
        stats = {
            "total_properties": properties,
            "occupied_properties": occupied,
            "vacant_properties": properties - occupied,
            "pending_receipts": pending_receipts,
            "pending_maintenance": pending_maintenance
        }
    
    elif current_user["role"] == "landlord":
        # Landlord stats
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
        # Tenant stats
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

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
