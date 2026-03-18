from fastapi import APIRouter, Depends
from backend.core.security import get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])

@router.get("/verify")
def verify_token(current_user: dict = Depends(get_current_user)):
    return {"valid": True, "user": {k: v for k, v in current_user.items() if k != 'password'}}
