"""
models.py
---------
Pydantic schemas for request/response validation across the API.
"""

from datetime import datetime
from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Request schemas
# ---------------------------------------------------------------------------
class RegisterStudentRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, description="Person name / label")


class TrainRequest(BaseModel):
    model_type: str = Field("knn", description="Classifier type: 'knn' or 'svm'")


# ---------------------------------------------------------------------------
# Response schemas
# ---------------------------------------------------------------------------
class StudentResponse(BaseModel):
    name: str
    photo_count: int
    created_at: str | None = None


class AttendanceResponse(BaseModel):
    person_name: str
    timestamp: str
    confidence_score: float
    status: str


class TrainResponse(BaseModel):
    success: bool
    message: str
    classes: int = 0
    samples: int = 0


class EncodingResponse(BaseModel):
    success: bool
    message: str
    encodings_created: int = 0


class AnalyticsSummary(BaseModel):
    total_registered: int
    present_today: int
    absent_today: int


class BoundingBox(BaseModel):
    top: int
    right: int
    bottom: int
    left: int


class FaceDetection(BaseModel):
    name: str
    confidence: float
    box: BoundingBox
    is_known: bool


class RecognitionResult(BaseModel):
    faces: list[FaceDetection] = []
    timestamp: str
    attendance_marked: list[dict] = []