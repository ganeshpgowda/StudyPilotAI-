from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any, Dict, List

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, status

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from .database import Base, SessionLocal, engine, get_db
from .models import Conversation, StudySession, Subject, Task, Topic, User
from .planner import (
    build_assistant_reply,
    completed_hours_for_task,
    generate_timetable,
    get_revision_suggestions,
    get_user_sessions,
    get_user_tasks,
    recalculate_user_priorities,
    score_task,
    serialize_session,
    to_naive_local,
)
from .schemas import (
    AssistantRequest,
    AssistantResponse,
    AuthResponse,
    PlannerGenerateRequest,
    PlannerRescheduleRequest,
    PlannerResult,
    SessionCompleteRequest,
    StudySessionOut,
    SubjectCreate,
    SubjectOut,
    TaskCreate,
    TaskOut,
    TaskUpdate,
    TopicCreate,
    TopicOut,
    TopicUpdate,
    UserLogin,
    UserOut,
    UserRegister,
    UserSettingsUpdate,
)
from .security import create_access_token, get_current_user, hash_password, verify_password
from .seed import DEMO_EMAIL, DEMO_PASSWORD, seed_demo_data
from .professor_router import router as professor_router
from .seed_extra import seed_extended_demo_data
from .smartnotes_router import router as smartnotes_router
from .suite_router import router as suite_router
from .v1_router import router as v1_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        demo_user = seed_demo_data(db)
        if demo_user:
            seed_extended_demo_data(db, demo_user)
    finally:
        db.close()
    yield


app = FastAPI(
    title="StudyPilot AI API",
    description=(
        "Adaptive academic planning backend built with FastAPI, SQLAlchemy, and SQLite. "
        "Implements explainable weighted priority scoring (P = 0.40U + 0.25D + 0.20I + 0.15R) "
        "and automatic schedule adjustment."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _serialize_task(task: Task) -> Dict[str, Any]:
    done = completed_hours_for_task(task)
    est = float(task.estimated_hours or 1.0)
    topic = task.topic
    subject = topic.subject
    return {
        "id": task.id,
        "topic_id": topic.id,
        "topic_name": topic.topic_name,
        "subject_id": subject.id,
        "subject_name": subject.subject_name,
        "subject_color": subject.color,
        "title": task.title,
        "task_type": task.task_type,
        "deadline": to_naive_local(task.deadline),
        "priority": round(task.priority, 1),
        "urgency_score": round(task.urgency_score, 1),
        "difficulty_score": round(task.difficulty_score, 1),
        "importance_score": round(task.importance_score, 1),
        "revision_score": round(task.revision_score, 1),
        "estimated_hours": round(est, 2),
        "completed_hours": round(done, 2),
        "remaining_hours": round(max(0.0, est - done), 2),
        "status": task.status,
        "difficulty": topic.difficulty,
        "importance": topic.importance,
        "confidence": topic.confidence,
        "needs_revision": bool(topic.needs_revision),
        "notes": task.notes or "",
    }


def _serialize_subject(subject: Subject) -> Dict[str, Any]:
    return {
        "id": subject.id,
        "subject_name": subject.subject_name,
        "color": subject.color,
        "description": subject.description or "",
        "topics": [
            {
                "id": t.id,
                "subject_id": t.subject_id,
                "topic_name": t.topic_name,
                "difficulty": t.difficulty,
                "estimated_hours": t.estimated_hours,
                "importance": t.importance,
                "confidence": t.confidence,
                "needs_revision": bool(t.needs_revision),
                "missed_sessions_count": t.missed_sessions_count or 0,
                "task_count": len(t.tasks),
            }
            for t in subject.topics
        ],
    }


# ---------- Health ----------
@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": "StudyPilot AI API",
        "demo_hint": {"email": DEMO_EMAIL, "password": DEMO_PASSWORD},
    }


# ---------- Auth ----------
@app.post("/api/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED, tags=["Auth"])
def register(payload: UserRegister, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    user = User(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        daily_study_hours=payload.daily_study_hours,
        preferred_start_hour=payload.preferred_start_hour,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.email)
    return {"access_token": token, "token_type": "bearer", "user": user}


@app.post("/api/auth/login", response_model=AuthResponse, tags=["Auth"])
def login(payload: UserLogin, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = create_access_token(user.id, user.email)
    return {"access_token": token, "token_type": "bearer", "user": user}


@app.get("/api/auth/me", response_model=UserOut, tags=["Auth"])
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@app.patch("/api/auth/settings", response_model=UserOut, tags=["Auth"])
def update_settings(
    payload: UserSettingsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.daily_study_hours is not None:
        current_user.daily_study_hours = payload.daily_study_hours
    if payload.preferred_start_hour is not None:
        current_user.preferred_start_hour = payload.preferred_start_hour
    db.commit()
    db.refresh(current_user)
    return current_user


# ---------- Subjects & Topics ----------
@app.get("/api/subjects", response_model=List[SubjectOut], tags=["Subjects"])
def list_subjects(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    subjects = db.query(Subject).filter(Subject.user_id == current_user.id).order_by(Subject.id.asc()).all()
    return [_serialize_subject(s) for s in subjects]


@app.post("/api/subjects", response_model=SubjectOut, status_code=status.HTTP_201_CREATED, tags=["Subjects"])
def create_subject(
    payload: SubjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    subject = Subject(
        user_id=current_user.id,
        subject_name=payload.subject_name.strip(),
        color=payload.color.strip() or "#4f46e5",
        description=payload.description.strip(),
    )
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return _serialize_subject(subject)


@app.delete("/api/subjects/{subject_id}", tags=["Subjects"])
def delete_subject(
    subject_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    subject = db.query(Subject).filter(Subject.id == subject_id, Subject.user_id == current_user.id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found.")
    db.delete(subject)
    db.commit()
    return {"deleted": True, "id": subject_id}


@app.post("/api/topics", response_model=TopicOut, status_code=status.HTTP_201_CREATED, tags=["Topics"])
def create_topic(
    payload: TopicCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    subject = db.query(Subject).filter(Subject.id == payload.subject_id, Subject.user_id == current_user.id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found.")

    diff = payload.difficulty.strip().title()
    if diff not in {"Low", "Medium", "High"}:
        diff = "Medium"

    topic = Topic(
        subject_id=subject.id,
        topic_name=payload.topic_name.strip(),
        difficulty=diff,
        estimated_hours=payload.estimated_hours,
        importance=payload.importance,
        confidence=payload.confidence,
        needs_revision=payload.needs_revision,
    )
    db.add(topic)
    db.commit()
    db.refresh(topic)
    return {
        "id": topic.id,
        "subject_id": topic.subject_id,
        "topic_name": topic.topic_name,
        "difficulty": topic.difficulty,
        "estimated_hours": topic.estimated_hours,
        "importance": topic.importance,
        "confidence": topic.confidence,
        "needs_revision": bool(topic.needs_revision),
        "missed_sessions_count": topic.missed_sessions_count or 0,
        "task_count": 0,
    }


@app.patch("/api/topics/{topic_id}", response_model=TopicOut, tags=["Topics"])
def update_topic(
    topic_id: int,
    payload: TopicUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    topic = (
        db.query(Topic)
        .join(Subject, Topic.subject_id == Subject.id)
        .filter(Topic.id == topic_id, Subject.user_id == current_user.id)
        .first()
    )
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found.")

    if payload.topic_name is not None:
        topic.topic_name = payload.topic_name.strip()
    if payload.difficulty is not None and payload.difficulty.strip().title() in {"Low", "Medium", "High"}:
        topic.difficulty = payload.difficulty.strip().title()
    if payload.estimated_hours is not None:
        topic.estimated_hours = payload.estimated_hours
    if payload.importance is not None:
        topic.importance = payload.importance
    if payload.confidence is not None:
        topic.confidence = payload.confidence
    if payload.needs_revision is not None:
        topic.needs_revision = payload.needs_revision

    for task in topic.tasks:
        score_task(task, topic)

    db.commit()
    db.refresh(topic)
    return {
        "id": topic.id,
        "subject_id": topic.subject_id,
        "topic_name": topic.topic_name,
        "difficulty": topic.difficulty,
        "estimated_hours": topic.estimated_hours,
        "importance": topic.importance,
        "confidence": topic.confidence,
        "needs_revision": bool(topic.needs_revision),
        "missed_sessions_count": topic.missed_sessions_count or 0,
        "task_count": len(topic.tasks),
    }


@app.delete("/api/topics/{topic_id}", tags=["Topics"])
def delete_topic(
    topic_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    topic = (
        db.query(Topic)
        .join(Subject, Topic.subject_id == Subject.id)
        .filter(Topic.id == topic_id, Subject.user_id == current_user.id)
        .first()
    )
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found.")
    db.delete(topic)
    db.commit()
    return {"deleted": True, "id": topic_id}


# ---------- Tasks ----------
@app.get("/api/tasks", response_model=List[TaskOut], tags=["Tasks"])
def list_tasks(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    recalculate_user_priorities(db, current_user.id)
    db.commit()
    tasks = get_user_tasks(db, current_user.id)
    tasks.sort(key=lambda t: (t.status == "completed", -t.priority, to_naive_local(t.deadline)))
    return [_serialize_task(t) for t in tasks]


@app.post("/api/tasks", response_model=TaskOut, status_code=status.HTTP_201_CREATED, tags=["Tasks"])
def create_task(
    payload: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    topic = (
        db.query(Topic)
        .join(Subject, Topic.subject_id == Subject.id)
        .filter(Topic.id == payload.topic_id, Subject.user_id == current_user.id)
        .first()
    )
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found.")

    task = Task(
        topic_id=topic.id,
        title=payload.title.strip(),
        task_type=payload.task_type.strip() or "Study",
        deadline=to_naive_local(payload.deadline),
        estimated_hours=payload.estimated_hours if payload.estimated_hours is not None else topic.estimated_hours,
        status="pending",
        notes=payload.notes.strip(),
    )
    score_task(task, topic)
    db.add(task)
    db.commit()
    db.refresh(task)
    return _serialize_task(task)


@app.patch("/api/tasks/{task_id}", response_model=TaskOut, tags=["Tasks"])
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = (
        db.query(Task)
        .join(Topic, Task.topic_id == Topic.id)
        .join(Subject, Topic.subject_id == Subject.id)
        .filter(Task.id == task_id, Subject.user_id == current_user.id)
        .first()
    )
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")

    if payload.title is not None:
        task.title = payload.title.strip()
    if payload.task_type is not None:
        task.task_type = payload.task_type.strip()
    if payload.deadline is not None:
        task.deadline = to_naive_local(payload.deadline)
    if payload.estimated_hours is not None:
        task.estimated_hours = payload.estimated_hours
    if payload.status is not None:
        task.status = payload.status.strip().lower()
    if payload.notes is not None:
        task.notes = payload.notes.strip()

    score_task(task, task.topic)
    db.commit()
    db.refresh(task)
    return _serialize_task(task)


@app.delete("/api/tasks/{task_id}", tags=["Tasks"])
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = (
        db.query(Task)
        .join(Topic, Task.topic_id == Topic.id)
        .join(Subject, Topic.subject_id == Subject.id)
        .filter(Task.id == task_id, Subject.user_id == current_user.id)
        .first()
    )
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    db.delete(task)
    db.commit()
    return {"deleted": True, "id": task_id}


# ---------- Planner & Sessions ----------
@app.get("/api/sessions", response_model=List[StudySessionOut], tags=["Planner"])
def list_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sessions = get_user_sessions(db, current_user.id)
    return [serialize_session(s) for s in sessions]


@app.post("/api/planner/generate", response_model=PlannerResult, tags=["Planner"])
def planner_generate(
    payload: PlannerGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return generate_timetable(
        db=db,
        user=current_user,
        daily_hours=payload.daily_hours,
        days=payload.days,
        preferred_start_hour=payload.preferred_start_hour,
        start_date_str=payload.start_date,
        reschedule_mode=False,
    )


@app.post("/api/planner/reschedule", response_model=PlannerResult, tags=["Planner"])
def planner_reschedule(
    payload: PlannerRescheduleRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return generate_timetable(
        db=db,
        user=current_user,
        daily_hours=payload.daily_hours,
        days=payload.days,
        preferred_start_hour=payload.preferred_start_hour,
        reschedule_mode=True,
        missed_session_id=payload.missed_session_id,
        reason=payload.reason,
    )


@app.patch("/api/sessions/{session_id}/complete", response_model=StudySessionOut, tags=["Planner"])
def complete_session(
    session_id: int,
    payload: SessionCompleteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = (
        db.query(StudySession)
        .join(Task, StudySession.task_id == Task.id)
        .join(Topic, Task.topic_id == Topic.id)
        .join(Subject, Topic.subject_id == Subject.id)
        .filter(StudySession.id == session_id, Subject.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Study session not found.")

    session.completed = bool(payload.completed)
    session.status = "completed" if payload.completed else "scheduled"
    if payload.notes is not None:
        session.notes = payload.notes.strip()

    topic = session.task.topic
    if payload.confidence_feedback is not None:
        topic.confidence = payload.confidence_feedback
        if payload.confidence_feedback <= 2:
            topic.needs_revision = True
        elif payload.confidence_feedback >= 4 and payload.needs_revision is None:
            topic.needs_revision = False
    if payload.needs_revision is not None:
        topic.needs_revision = payload.needs_revision

    db.flush()

    # Update parent task status based on logged completed hours
    task = session.task
    done_hrs = completed_hours_for_task(task)
    if done_hrs >= float(task.estimated_hours or 0.5):
        task.status = "completed"
    elif done_hrs > 0:
        task.status = "in_progress"
    else:
        task.status = "pending"

    score_task(task, topic)
    db.commit()
    db.refresh(session)
    return serialize_session(session)


# ---------- Analytics & Recommendations ----------
@app.get("/api/analytics/weekly", tags=["Analytics"])
def weekly_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    recalculate_user_priorities(db, current_user.id)
    db.commit()

    today = date.today()
    week_start = today - timedelta(days=6)

    sessions = get_user_sessions(db, current_user.id)
    tasks = get_user_tasks(db, current_user.id)
    subjects = db.query(Subject).filter(Subject.user_id == current_user.id).all()

    # Daily breakdown for the trailing 7 days
    daily_breakdown = []
    for i in range(7):
        d = week_start + timedelta(days=i)
        day_sessions = [s for s in sessions if to_naive_local(s.start_time).date() == d]
        completed_h = round(sum(s.duration for s in day_sessions if s.completed), 2)
        planned_h = round(sum(s.duration for s in day_sessions), 2)
        daily_breakdown.append(
            {
                "date": d.isoformat(),
                "label": d.strftime("%a"),
                "completed_hours": completed_h,
                "planned_hours": planned_h,
                "target_hours": current_user.daily_study_hours,
                "sessions_completed": sum(1 for s in day_sessions if s.completed),
                "sessions_total": len(day_sessions),
            }
        )

    # Subject breakdown
    subject_breakdown = []
    for subj in subjects:
        subj_tasks = [t for t in tasks if t.topic.subject_id == subj.id]
        subj_task_ids = {t.id for t in subj_tasks}
        subj_sessions = [s for s in sessions if s.task_id in subj_task_ids]
        completed_h = round(sum(s.duration for s in subj_sessions if s.completed), 2)
        scheduled_h = round(sum(s.duration for s in subj_sessions if not s.completed), 2)
        completed_tasks = sum(1 for t in subj_tasks if t.status == "completed")
        subject_breakdown.append(
            {
                "subject_id": subj.id,
                "subject_name": subj.subject_name,
                "color": subj.color,
                "completed_hours": completed_h,
                "scheduled_hours": scheduled_h,
                "tasks_total": len(subj_tasks),
                "tasks_completed": completed_tasks,
            }
        )

    # Upcoming 7 days summary
    week_future_sessions = [
        s for s in sessions if today <= to_naive_local(s.start_time).date() <= today + timedelta(days=6)
    ]
    total_completed_sessions = sum(1 for s in sessions if s.completed)
    total_sessions = len(sessions)
    total_completed_hours = round(sum(s.duration for s in sessions if s.completed), 2)
    upcoming_hours = round(sum(s.duration for s in week_future_sessions if not s.completed), 2)

    completed_tasks_count = sum(1 for t in tasks if t.status == "completed")
    pending_tasks_count = len(tasks) - completed_tasks_count
    completion_rate = round((total_completed_sessions / total_sessions) * 100, 1) if total_sessions else 0.0

    # Simple streak count backwards from today (or yesterday if nothing logged today yet)
    streak = 0
    check_day = today
    studied_days = {
        to_naive_local(s.start_time).date() for s in sessions if s.completed
    }
    if check_day not in studied_days:
        check_day = today - timedelta(days=1)
    while check_day in studied_days:
        streak += 1
        check_day -= timedelta(days=1)

    revision_suggestions = get_revision_suggestions(db, current_user.id)

    return {
        "summary": {
            "total_completed_hours": total_completed_hours,
            "upcoming_scheduled_hours": upcoming_hours,
            "completed_sessions": total_completed_sessions,
            "total_sessions": total_sessions,
            "completion_rate": completion_rate,
            "completed_tasks": completed_tasks_count,
            "pending_tasks": pending_tasks_count,
            "daily_target_hours": current_user.daily_study_hours,
            "streak_days": streak,
        },
        "daily_breakdown": daily_breakdown,
        "subject_breakdown": subject_breakdown,
        "revision_suggestions": revision_suggestions,
    }


# ---------- Study Assistant (Local Rule-Based Engine + Persistent History) ----------
@app.post("/api/assistant/chat", response_model=AssistantResponse, tags=["Assistant"])
def assistant_chat(
    payload: AssistantRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = build_assistant_reply(db, current_user, payload.message)
    db.add(Conversation(user_id=current_user.id, role="user", content=payload.message.strip()))
    db.add(Conversation(user_id=current_user.id, role="assistant", content=result["reply"]))
    db.commit()
    return result


app.include_router(v1_router)
app.include_router(suite_router)
app.include_router(professor_router)
app.include_router(smartnotes_router)


# ---------- Serve Built Frontend (SPA) ----------
FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if (FRONTEND_DIST / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")


@app.get("/", include_in_schema=False)
def serve_root():
    index_file = FRONTEND_DIST / "index.html"
    if index_file.is_file():
        return FileResponse(str(index_file), headers={"Cache-Control": "no-store, no-cache, must-revalidate"})
    return {
        "service": "StudyPilot AI API",
        "status": "running",
        "docs": "/docs",
        "health": "/api/health",
        "note": "Frontend build not found. Run 'npm.cmd run dev' in frontend/ or 'npm.cmd run build'.",
    }


@app.get("/{full_path:path}", include_in_schema=False)
def serve_spa(full_path: str):
    if full_path.startswith("api/") or full_path in {"docs", "redoc", "openapi.json"}:
        raise HTTPException(status_code=404, detail="Not Found")
    candidate = FRONTEND_DIST / full_path
    if candidate.is_file():
        return FileResponse(str(candidate))
    index_file = FRONTEND_DIST / "index.html"
    if index_file.is_file():
        return FileResponse(str(index_file), headers={"Cache-Control": "no-store, no-cache, must-revalidate"})
    raise HTTPException(status_code=404, detail="Not Found")
