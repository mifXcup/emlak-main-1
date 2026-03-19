from pydantic import BaseModel
from typing import List, Optional, Literal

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
    email: str
    password: str

class LoginResponse(BaseModel):
    token: str
    user: dict

class CreateUserRequest(BaseModel):
    email: str
    password: Optional[str] = None
    role: Literal["agent", "landlord", "tenant", "employee"]
    full_name: str
    phone: Optional[str] = None
    property_id: Optional[str] = None  # For tenants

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
    document_url: str  # Supabase Storage URL
    notes: Optional[str] = None

class UpdateReceiptStatusRequest(BaseModel):
    status: Literal["approved", "rejected"]
    notes: Optional[str] = None

class CreateMaintenanceRequest(BaseModel):
    property_id: str
    title: str
    description: str
    photo_urls: List[str]  # Supabase Storage URLs
    priority: Literal["low", "medium", "high"] = "medium"

class UpdateMaintenanceStatusRequest(BaseModel):
    status: Literal["pending", "in_progress", "completed", "rejected"]
    notes: Optional[str] = None
