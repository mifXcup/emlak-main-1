from fastapi import HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from supabase import create_client, Client
from .database import SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL, supabase

# Service role client — token dogrulama icin
_auth_client: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

security = HTTPBearer()

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    try:
        auth_response = _auth_client.auth.get_user(token)
        if not auth_response or not auth_response.user:
            raise HTTPException(status_code=401, detail="Gecersiz token")
        auth_user = auth_response.user
        result = supabase.table('users').select('*').eq('auth_id', str(auth_user.id)).single().execute()
        if not result.data:
            raise HTTPException(status_code=401, detail="Kullanici profili bulunamadi")
        return result.data
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Token error: {type(e).__name__}: {str(e)}")
