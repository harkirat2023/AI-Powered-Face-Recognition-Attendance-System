"""
routers/auth_routes.py
----------------------
Routes for professor profile, settings, and health checks.
"""

from fastapi import APIRouter, Depends
from auth import get_current_professor, ProfessorContext
from models import ProfessorProfileResponse, UpdateSettingsRequest, ProfessorSettings
import database as db

router = APIRouter(prefix="/api", tags=["Auth & Profile"])


@router.get("/me", response_model=ProfessorProfileResponse)
async def get_me(prof: ProfessorContext = Depends(get_current_professor)):
    prof_doc = await db.get_or_create_professor(
        clerk_id=prof.user_id,
        name=prof.name,
        email=prof.email,
        avatar_url=prof.avatar_url,
    )
    
    students = await db.get_students_by_professor(prof.user_id)
    classes = await db.get_classes_by_professor(prof.user_id)
    sessions = await db.get_sessions_by_professor(prof.user_id)

    settings_dict = prof_doc.get("settings", {})
    return ProfessorProfileResponse(
        user_id=prof.user_id,
        name=prof_doc.get("name", prof.name),
        email=prof_doc.get("email", prof.email),
        avatar_url=prof_doc.get("avatar_url", prof.avatar_url),
        settings=ProfessorSettings(**settings_dict),
        total_students=len(students),
        total_classes=len(classes),
        total_sessions=len(sessions),
    )


@router.put("/settings", response_model=ProfessorSettings)
async def update_settings(
    req: UpdateSettingsRequest,
    prof: ProfessorContext = Depends(get_current_professor),
):
    updated = await db.update_professor_settings(prof.user_id, req.model_dump(exclude_unset=True))
    return ProfessorSettings(**updated.get("settings", {}))
