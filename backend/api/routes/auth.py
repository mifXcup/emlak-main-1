from fastapi import APIRouter, HTTPException, Depends
from backend.core.database import db
from backend.models.schemas import LoginRequest, LoginResponse
from backend.core.security import verify_password, create_access_token, get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/login", response_model=LoginResponse)
async def login(request: LoginRequest):
    user = await db.users.find_one({"username": request.username})
    if not user or not verify_password(request.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    
    token = create_access_token({"user_id": str(user["_id"]), "role": user["role"]})
    user["_id"] = str(user["_id"])
    del user["password"]
    
    return {"token": token, "user": user}

@router.get("/verify")
async def verify_token_route(current_user: dict = Depends(get_current_user)):
    return {"valid": True, "user": current_user}
