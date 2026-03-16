from fastapi import APIRouter, HTTPException, Depends
from typing import Optional
from bson import ObjectId
from datetime import datetime
from backend.core.database import db
from backend.models.schemas import UploadReceiptRequest, UpdateReceiptStatusRequest
from backend.core.security import get_current_user

router = APIRouter(prefix="/receipts", tags=["receipts"])

@router.post("/upload")
async def upload_receipt(request: UploadReceiptRequest, current_user: dict = Depends(get_current_user)):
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

@router.get("/list")
async def list_receipts(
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
    
    receipts = await db.receipts.find(query).sort("created_at", -1).to_list(1000)
    property_ids = list(set([receipt.get("property_id") for receipt in receipts if receipt.get("property_id")]))
    
    properties_dict = {}
    if property_ids:
        properties_list = await db.properties.find({"_id": {"$in": [ObjectId(pid) for pid in property_ids]}}).to_list(1000)
        properties_dict = {str(prop["_id"]): prop for prop in properties_list}
    
    for receipt in receipts:
        receipt["_id"] = str(receipt["_id"])
        if receipt.get("property_id"):
            prop = properties_dict.get(receipt["property_id"])
            if prop:
                receipt["property_address"] = prop["address"]
    
    return {"receipts": receipts}

@router.put("/{receipt_id}/status")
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
