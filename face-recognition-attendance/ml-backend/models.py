"""
models.py
---------
Pydantic v2 schemas for all multi-tenant API requests and responses.
"""

from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Professor & Settings
# ---------------------------------------------------------------------------
class ProfessorSettings(BaseModel):
    match_threshold: float = Field(0.50, ge=0.2, le=0.8, description="Face match distance threshold")
    duplicate_threshold: float = Field(0.42, ge=0.2, le=0.6, description="Duplicate detection distance threshold")
    min_samples: int = Field(3, ge=1, le=10, description="Minimum face samples for student registration")
    require_quality_check: bool = Field(True, description="Strict blur & illumination validation")


class ProfessorProfileResponse(BaseModel):
    user_id: str
    name: str
    email: str
    avatar_url: Optional[str] = None
    settings: ProfessorSettings
    total_students: int = 0
    total_classes: int = 0
    total_sessions: int = 0


class UpdateSettingsRequest(BaseModel):
    match_threshold: Optional[float] = None
    duplicate_threshold: Optional[float] = None
    min_samples: Optional[int] = None
    require_quality_check: Optional[bool] = None


# ---------------------------------------------------------------------------
# Image Validation & Duplicate Checking
# ---------------------------------------------------------------------------
class ValidateImageRequest(BaseModel):
    image: str = Field(..., description="Base64 Data URL or string")
    strict_quality: bool = False


class ValidateImageResponse(BaseModel):
    is_valid: bool
    face_count: int
    message: str
    has_embedding: bool
    sharpness_score: float
    brightness_score: float
    warnings: List[str] = []
    box: Optional[Dict[str, int]] = None


class CheckDuplicateRequest(BaseModel):
    images: List[str] = Field(..., min_length=1, max_length=10, description="List of Base64 images")
    exclude_student_id: Optional[str] = None


class DuplicateMatchInfo(BaseModel):
    is_duplicate: bool
    existing_student_id: str
    existing_student_name: str
    existing_student_code: Optional[str] = ""
    similarity: float
    distance: float
    registered_at: Optional[str] = None


class CheckDuplicateResponse(BaseModel):
    has_duplicate: bool
    match: Optional[DuplicateMatchInfo] = None
    message: str


# ---------------------------------------------------------------------------
# Student Management
# ---------------------------------------------------------------------------
class RegisterStudentRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    student_id: Optional[str] = Field(None, max_length=50, description="Roll Number / Student ID")
    email: Optional[str] = Field(None, max_length=120)
    department: Optional[str] = Field(None, max_length=100)
    class_ids: List[str] = Field(default_factory=list, description="IDs of classes this student belongs to")
    images: List[str] = Field(..., min_length=1, max_length=10, description="3-5 Base64 face images")


class AddFaceSamplesRequest(BaseModel):
    images: List[str] = Field(..., min_length=1, max_length=10)


class FaceSampleResponse(BaseModel):
    id: str
    quality_score: float
    created_at: str
    thumbnail_url: Optional[str] = None


class StudentResponse(BaseModel):
    id: str
    name: str
    student_id: Optional[str] = ""
    email: Optional[str] = ""
    department: Optional[str] = ""
    class_ids: List[str] = []
    class_names: List[str] = []
    sample_count: int = 0
    status: str = "active"
    avatar_url: Optional[str] = None
    total_classes_held: int = 0
    total_present: int = 0
    attendance_rate: float = 0.0
    created_at: str
    updated_at: Optional[str] = None


class StudentDetailResponse(StudentResponse):
    samples: List[FaceSampleResponse] = []
    recent_attendance: List[Dict[str, Any]] = []


# ---------------------------------------------------------------------------
# Classes
# ---------------------------------------------------------------------------
class CreateClassRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120, description="Class name e.g. Database Management")
    course_code: str = Field(..., min_length=1, max_length=30, description="Course Code e.g. CS301")
    section: Optional[str] = Field("Section A", max_length=30)
    semester: Optional[str] = Field("Fall 2026", max_length=50)
    academic_year: Optional[str] = Field("2026-2027", max_length=50)
    student_ids: List[str] = Field(default_factory=list)


class UpdateClassRequest(BaseModel):
    name: Optional[str] = None
    course_code: Optional[str] = None
    section: Optional[str] = None
    semester: Optional[str] = None
    academic_year: Optional[str] = None
    student_ids: Optional[List[str]] = None


class ClassResponse(BaseModel):
    id: str
    name: str
    course_code: str
    section: str
    semester: str
    academic_year: str
    student_count: int = 0
    total_sessions: int = 0
    avg_attendance_rate: float = 0.0
    created_at: str


# ---------------------------------------------------------------------------
# Attendance Sessions
# ---------------------------------------------------------------------------
class CreateSessionRequest(BaseModel):
    class_id: str
    room: Optional[str] = Field(None, max_length=50)
    date: Optional[str] = None  # YYYY-MM-DD
    start_time: Optional[str] = None  # e.g. 10:00 AM
    end_time: Optional[str] = None


class AttendanceRecordResponse(BaseModel):
    id: str
    student_id: str
    student_name: str
    student_code: Optional[str] = ""
    status: str  # present | late | absent | excused
    confidence: float
    recognized_at: Optional[str] = None
    is_manual: bool = False


class SessionResponse(BaseModel):
    id: str
    class_id: str
    class_name: str
    course_code: str
    section: str
    date: str
    start_time: str
    end_time: Optional[str] = None
    room: Optional[str] = None
    status: str  # active | completed
    expected_students: int
    present_count: int
    absent_count: int
    late_count: int = 0
    attendance_rate: float
    created_at: str
    completed_at: Optional[str] = None
    records: List[AttendanceRecordResponse] = []


class ManualOverrideRequest(BaseModel):
    student_id: str
    status: str = Field(..., pattern="^(present|absent|late|excused)$")
    reason: Optional[str] = "Professor manual override"


# ---------------------------------------------------------------------------
# Analytics & Reports
# ---------------------------------------------------------------------------
class AnalyticsDashboardKPIs(BaseModel):
    total_students: int
    total_classes: int
    total_sessions_conducted: int
    overall_attendance_rate: float
    today_sessions_count: int
    today_present_count: int


class AttendanceTrendPoint(BaseModel):
    date: str
    attendance_percentage: float
    present: int
    total_expected: int


class ClassAttendanceStat(BaseModel):
    class_id: str
    class_name: str
    course_code: str
    section: str
    enrolled_count: int
    sessions_held: int
    avg_attendance_rate: float


class AnalyticsDashboardResponse(BaseModel):
    kpis: AnalyticsDashboardKPIs
    trends: List[AttendanceTrendPoint]
    status_distribution: Dict[str, int]  # { 'present': X, 'absent': Y, 'late': Z }
    class_stats: List[ClassAttendanceStat]
    top_attending_students: List[StudentResponse]
    low_attending_students: List[StudentResponse]
    recent_sessions: List[SessionResponse]