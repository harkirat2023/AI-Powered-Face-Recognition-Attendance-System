"""
auth.py
-------
Authentication and multi-tenant isolation middleware using Clerk.
"""

from typing import Optional
from fastapi import Header, HTTPException, status, Depends
from pydantic import BaseModel
import httpx
from config import settings


class ProfessorContext(BaseModel):
    user_id: str
    name: str
    email: str
    avatar_url: Optional[str] = None


async def get_current_professor(
    authorization: Optional[str] = Header(None),
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    x_user_name: Optional[str] = Header(None, alias="X-User-Name"),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
) -> ProfessorContext:
    """
    Authenticates the request and extracts the multi-tenant professor context.
    
    1. If a valid Clerk Bearer token is passed, verifies with Clerk API/JWT.
    2. In dev/local mode (or when Clerk is not configured), supports fallback headers or default professor.
    """
    token: Optional[str] = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:].strip()

    # If Clerk secret key is configured and token is provided, verify with Clerk
    if settings.CLERK_SECRET_KEY and token:
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(
                    "https://api.clerk.com/v1/users/me",
                    headers={"Authorization": f"Bearer {token}"},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    user_id = data.get("id")
                    first_name = data.get("first_name", "")
                    last_name = data.get("last_name", "")
                    name = f"{first_name} {last_name}".strip() or "Professor"
                    email = ""
                    if data.get("email_addresses"):
                        email = data["email_addresses"][0].get("email_address", "")
                    avatar = data.get("image_url")
                    return ProfessorContext(
                        user_id=user_id,
                        name=name,
                        email=email,
                        avatar_url=avatar,
                    )
        except Exception:
            # Fall back to token inspection or dev auth if permitted
            pass

    # Support Frontend passing Clerk session claims via headers in dev / custom mode
    if x_user_id:
        return ProfessorContext(
            user_id=x_user_id,
            name=x_user_name or "Professor",
            email=x_user_email or "professor@university.edu",
        )

    # Dev / Local fallback
    if settings.ALLOW_DEV_AUTH:
        return ProfessorContext(
            user_id=settings.DEV_DEFAULT_USER_ID,
            name=settings.DEV_DEFAULT_USER_NAME,
            email=settings.DEV_DEFAULT_USER_EMAIL,
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required. Please sign in via Clerk.",
        headers={"WWW-Authenticate": "Bearer"},
    )
