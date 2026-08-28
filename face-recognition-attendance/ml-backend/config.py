"""
config.py
---------
Central configuration for VisionMark backend.
"""

import os
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # App info
    APP_NAME: str = "VisionMark - AI Face Recognition Attendance API"
    APP_VERSION: str = "2.0.0"
    DEBUG: bool = os.getenv("DEBUG", "False").lower() in ("true", "1", "yes")

    # Server & CORS
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", 8000))
    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://localhost:3000,http://localhost:80,https://visionmark-hazel.vercel.app",
        ).split(",")
        if origin.strip()
    ]

    # Database (MongoDB)
    MONGO_URI: str = os.getenv("MONGO_URI", "mongodb://localhost:27017")
    MONGO_DB_NAME: str = os.getenv("MONGO_DB_NAME", "visionmark_attendance")

    # Clerk Authentication
    CLERK_SECRET_KEY: str = os.getenv("CLERK_SECRET_KEY", "")
    CLERK_PUBLISHABLE_KEY: str = os.getenv("CLERK_PUBLISHABLE_KEY", "")
    CLERK_ISSUER: str = os.getenv("CLERK_ISSUER", "")  # e.g. https://<your-app>.clerk.accounts.dev

    # Dev / Mock Auth Mode (Allows running locally without Clerk keys configured)
    ALLOW_DEV_AUTH: bool = os.getenv("ALLOW_DEV_AUTH", "True").lower() in ("true", "1", "yes")
    DEV_DEFAULT_USER_ID: str = "prof_default_demo"
    DEV_DEFAULT_USER_NAME: str = "Dr. Harkirat Singh"
    DEV_DEFAULT_USER_EMAIL: str = "harkirat@university.edu"

    # Face Recognition & ML Thresholds
    # Distance <= threshold is considered a match (Lower = stricter)
    FACE_MATCH_THRESHOLD: float = float(os.getenv("FACE_MATCH_THRESHOLD", 0.50))
    # Distance <= duplicate threshold triggers "Already Registered" alert
    DUPLICATE_FACE_THRESHOLD: float = float(os.getenv("DUPLICATE_FACE_THRESHOLD", 0.42))
    # Minimum blurriness score (Laplacian variance) to accept image
    MIN_SHARPNESS_SCORE: float = float(os.getenv("MIN_SHARPNESS_SCORE", 40.0))
    # Minimum face dimension in pixels
    MIN_FACE_SIZE: int = int(os.getenv("MIN_FACE_SIZE", 60))
    # Processing scale for live camera frames (0.25 = quarter resolution for real-time FPS)
    RECOGNITION_FRAME_SCALE: float = float(os.getenv("RECOGNITION_FRAME_SCALE", 0.35))
    # Default recommended samples per student
    DEFAULT_SAMPLE_COUNT: int = 5
    MIN_REQUIRED_SAMPLES: int = 3

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
