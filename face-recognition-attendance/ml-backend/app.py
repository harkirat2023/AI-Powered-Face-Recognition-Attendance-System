"""
app.py
------
FastAPI entrypoint for VisionMark - AI Face Recognition Attendance Management System.
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from config import settings
import database as db

from routers.auth_routes import router as auth_router
from routers.students import router as students_router
from routers.classes import router as classes_router
from routers.sessions import router as sessions_router
from routers.analytics import router as analytics_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    print(f"[{settings.APP_NAME}] Starting up v{settings.APP_VERSION}...")
    await db.init_db()
    yield
    # Shutdown
    if db.client:
        db.client.close()
    print(f"[{settings.APP_NAME}] Shutting down.")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Production-grade AI Face Recognition Attendance Management Platform for Professors.",
    lifespan=lifespan,
)

# ---------------------------------------------------------------------------
# CORS Configuration
# ---------------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS if "*" not in settings.CORS_ORIGINS else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Global Exception Handlers
# ---------------------------------------------------------------------------
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"[Unhandled Error] {request.method} {request.url}: {exc}")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "The recognition service encountered an unexpected error. Please try again."},
    )


# ---------------------------------------------------------------------------
# Mount Routers
# ---------------------------------------------------------------------------
app.include_router(auth_router)
app.include_router(students_router)
app.include_router(classes_router)
app.include_router(sessions_router)
app.include_router(analytics_router)


@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "database_connected": db.is_mongo_connected,
    }


@app.get("/", tags=["Health"])
async def root():
    return {
        "message": "VisionMark AI Attendance System API is running.",
        "docs": "/docs",
        "health": "/health",
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host=settings.HOST, port=settings.PORT, reload=settings.DEBUG)
