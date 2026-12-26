from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# ---------- Auth ----------
class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    daily_study_hours: float = Field(default=2.0, ge=0.5, le=12.0)
    preferred_start_hour: int = Field(default=18, ge=5, le=22)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserSettingsUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    daily_study_hours: Optional[float] = Field(default=None, ge=0.5, le=12.0)
    preferred_start_hour: Optional[int] = Field(default=None, ge=5, le=22)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    daily_study_hours: float
    preferred_start_hour: int
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Subjects & Topics ----------
class SubjectCreate(BaseModel):
    subject_name: str = Field(..., min_length=1, max_length=120)
    color: str = Field(default="#4f46e5", max_length=24)
    description: str = Field(default="", max_length=500)


class TopicCreate(BaseModel):
    subject_id: int
    topic_name: str = Field(..., min_length=1, max_length=160)
    difficulty: str = Field(default="Medium")  # Low, Medium, High
    estimated_hours: float = Field(default=2.0, ge=0.5, le=40.0)
    importance: int = Field(default=3, ge=1, le=5)
    confidence: int = Field(default=3, ge=1, le=5)
    needs_revision: bool = Field(default=False)


class TopicUpdate(BaseModel):
    topic_name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    difficulty: Optional[str] = None
    estimated_hours: Optional[float] = Field(default=None, ge=0.5, le=40.0)
    importance: Optional[int] = Field(default=None, ge=1, le=5)
    confidence: Optional[int] = Field(default=None, ge=1, le=5)
    needs_revision: Optional[bool] = None


class TopicOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    subject_id: int
    topic_name: str
    difficulty: str
    estimated_hours: float
    importance: int
    confidence: int
    needs_revision: bool
    missed_sessions_count: int
    task_count: int = 0


class SubjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    subject_name: str
    color: str
    description: str
    topics: List[TopicOut] = []


# ---------- Tasks ----------
class TaskCreate(BaseModel):
    topic_id: int
    title: str = Field(..., min_length=1, max_length=200)
    task_type: str = Field(default="Study")  # Study, Assignment, Exam, Revision
    deadline: datetime
    estimated_hours: Optional[float] = Field(default=None, ge=0.5, le=40.0)
    notes: str = Field(default="", max_length=1000)


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    task_type: Optional[str] = None
    deadline: Optional[datetime] = None
    estimated_hours: Optional[float] = Field(default=None, ge=0.5, le=40.0)
    status: Optional[str] = None
    notes: Optional[str] = None


class TaskOut(BaseModel):
    id: int
    topic_id: int
    topic_name: str
    subject_id: int
    subject_name: str
    subject_color: str
    title: str
    task_type: str
    deadline: datetime
    priority: float
    urgency_score: float
    difficulty_score: float
    importance_score: float
    revision_score: float
    estimated_hours: float
    completed_hours: float
    remaining_hours: float
    status: str
    difficulty: str
    importance: int
    confidence: int
    needs_revision: bool
    notes: str


# ---------- Study Sessions & Planner ----------
class StudySessionOut(BaseModel):
    id: int
    task_id: int
    task_title: str
    task_type: str
    topic_id: int
    topic_name: str
    subject_id: int
    subject_name: str
    subject_color: str
    difficulty: str
    priority: float
    deadline: datetime
    start_time: datetime
    duration: float
    completed: bool
    status: str
    rescheduled_count: int
    notes: str


class PlannerGenerateRequest(BaseModel):
    daily_hours: Optional[float] = Field(default=None, ge=0.5, le=12.0)
    days: int = Field(default=7, ge=1, le=21)
    preferred_start_hour: Optional[int] = Field(default=None, ge=5, le=22)
    start_date: Optional[str] = None  # YYYY-MM-DD


class PlannerRescheduleRequest(BaseModel):
    missed_session_id: Optional[int] = None
    daily_hours: Optional[float] = Field(default=None, ge=0.5, le=12.0)
    days: int = Field(default=7, ge=1, le=21)
    preferred_start_hour: Optional[int] = Field(default=None, ge=5, le=22)
    reason: str = Field(default="Session missed or deadline updated")


class SessionCompleteRequest(BaseModel):
    completed: bool = True
    confidence_feedback: Optional[int] = Field(default=None, ge=1, le=5)
    needs_revision: Optional[bool] = None
    notes: Optional[str] = None


class PlannerResult(BaseModel):
    message: str
    daily_hours: float
    days: int
    sessions_created: int
    total_scheduled_hours: float
    unscheduled_hours: float
    overflow_tasks: List[Dict[str, Any]] = []
    priority_updates: List[Dict[str, Any]] = []
    sessions: List[StudySessionOut] = []


# ---------- Assistant ----------
class AssistantRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)


class AssistantResponse(BaseModel):
    reply: str
    suggested_prompts: List[str] = []
    referenced_tasks: List[Dict[str, Any]] = []
    engine_note: str = "Powered by StudyPilot's local rule-based planning assistant using your live schedule data."
