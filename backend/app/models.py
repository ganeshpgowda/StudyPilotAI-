from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    daily_study_hours = Column(Float, nullable=False, default=2.0)
    preferred_start_hour = Column(Integer, nullable=False, default=18)
    created_at = Column(DateTime, default=utcnow)

    subjects = relationship("Subject", back_populates="user", cascade="all, delete-orphan")


class Subject(Base):
    __tablename__ = "subjects"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_name = Column(String(120), nullable=False)
    color = Column(String(24), nullable=False, default="#4f46e5")
    description = Column(Text, nullable=True, default="")
    created_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="subjects")
    topics = relationship("Topic", back_populates="subject", cascade="all, delete-orphan")


class Topic(Base):
    __tablename__ = "topics"

    id = Column(Integer, primary_key=True, index=True)
    subject_id = Column(Integer, ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False, index=True)
    topic_name = Column(String(160), nullable=False)
    difficulty = Column(String(20), nullable=False, default="Medium")  # Low, Medium, High
    estimated_hours = Column(Float, nullable=False, default=2.0)
    importance = Column(Integer, nullable=False, default=3)  # 1 to 5
    confidence = Column(Integer, nullable=False, default=3)  # 1 (weak) to 5 (strong)
    needs_revision = Column(Boolean, nullable=False, default=False)
    missed_sessions_count = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, default=utcnow)

    subject = relationship("Subject", back_populates="topics")
    tasks = relationship("Task", back_populates="topic", cascade="all, delete-orphan")


class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    topic_id = Column(Integer, ForeignKey("topics.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    task_type = Column(String(30), nullable=False, default="Study")  # Study, Assignment, Exam, Revision
    deadline = Column(DateTime, nullable=False)
    priority = Column(Float, nullable=False, default=50.0)
    urgency_score = Column(Float, nullable=False, default=50.0)
    difficulty_score = Column(Float, nullable=False, default=60.0)
    importance_score = Column(Float, nullable=False, default=60.0)
    revision_score = Column(Float, nullable=False, default=40.0)
    estimated_hours = Column(Float, nullable=False, default=1.5)
    status = Column(String(30), nullable=False, default="pending")  # pending, in_progress, completed
    notes = Column(Text, nullable=True, default="")
    created_at = Column(DateTime, default=utcnow)

    topic = relationship("Topic", back_populates="tasks")
    sessions = relationship("StudySession", back_populates="task", cascade="all, delete-orphan")


class StudySession(Base):
    __tablename__ = "study_sessions"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False, index=True)
    start_time = Column(DateTime, nullable=False, index=True)
    duration = Column(Float, nullable=False, default=1.0)  # hours
    completed = Column(Boolean, nullable=False, default=False)
    status = Column(String(30), nullable=False, default="scheduled")  # scheduled, completed, missed
    rescheduled_count = Column(Integer, nullable=False, default=0)
    notes = Column(Text, nullable=True, default="")
    created_at = Column(DateTime, default=utcnow)

    task = relationship("Task", back_populates="sessions")


class SyllabusDocument(Base):
    __tablename__ = "syllabus_documents"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id = Column(Integer, ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)
    filename = Column(String(255), nullable=False)
    status = Column(String(30), nullable=False, default="extracted")  # extracted, imported, failed
    raw_text_preview = Column(Text, nullable=True, default="")
    extracted_topics_json = Column(Text, nullable=False, default="[]")
    page_count = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime, default=utcnow)


class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id = Column(Integer, ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True, default="")
    difficulty = Column(String(20), nullable=False, default="Medium")
    duration_minutes = Column(Integer, nullable=False, default=15)
    created_at = Column(DateTime, default=utcnow)

    questions = relationship("Question", back_populates="assessment", cascade="all, delete-orphan")
    attempts = relationship("Attempt", back_populates="assessment", cascade="all, delete-orphan")


class Question(Base):
    __tablename__ = "questions"

    id = Column(Integer, primary_key=True, index=True)
    assessment_id = Column(Integer, ForeignKey("assessments.id", ondelete="CASCADE"), nullable=False, index=True)
    topic_id = Column(Integer, ForeignKey("topics.id", ondelete="SET NULL"), nullable=True)
    prompt = Column(Text, nullable=False)
    options_json = Column(Text, nullable=False, default="[]")
    correct_index = Column(Integer, nullable=False, default=0)
    explanation = Column(Text, nullable=True, default="")

    assessment = relationship("Assessment", back_populates="questions")


class Attempt(Base):
    __tablename__ = "attempts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    assessment_id = Column(Integer, ForeignKey("assessments.id", ondelete="CASCADE"), nullable=False, index=True)
    score_percent = Column(Float, nullable=False, default=0.0)
    correct_count = Column(Integer, nullable=False, default=0)
    total_questions = Column(Integer, nullable=False, default=0)
    answers_json = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime, default=utcnow)

    assessment = relationship("Assessment", back_populates="attempts")


class TopicMastery(Base):
    __tablename__ = "topic_mastery"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    topic_id = Column(Integer, ForeignKey("topics.id", ondelete="CASCADE"), nullable=False, index=True)
    self_confidence = Column(Integer, nullable=False, default=3)  # 1..5 self-reported
    assessment_accuracy = Column(Float, nullable=True)  # 0..100 from actual quiz attempts
    questions_attempted = Column(Integer, nullable=False, default=0)
    questions_correct = Column(Integer, nullable=False, default=0)
    evidence_summary = Column(Text, nullable=True, default="Self-reported only; take a quiz for evidence.")
    updated_at = Column(DateTime, default=utcnow)


class RevisionItem(Base):
    __tablename__ = "revision_items"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    topic_id = Column(Integer, ForeignKey("topics.id", ondelete="SET NULL"), nullable=True)
    front_text = Column(Text, nullable=False)
    back_text = Column(Text, nullable=False)
    interval_days = Column(Integer, nullable=False, default=1)
    ease_factor = Column(Float, nullable=False, default=2.5)
    repetitions = Column(Integer, nullable=False, default=0)
    next_review = Column(DateTime, nullable=False, default=utcnow)
    last_rating = Column(String(20), nullable=True)
    created_at = Column(DateTime, default=utcnow)


class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(20), nullable=False)  # user | assistant
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=utcnow)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    message = Column(Text, nullable=False)
    category = Column(String(30), nullable=False, default="reminder")  # deadline | gap | revision | achievement
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=utcnow)


class Achievement(Base):
    __tablename__ = "achievements"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    code = Column(String(60), nullable=False)
    title = Column(String(120), nullable=False)
    description = Column(String(255), nullable=False)
    unlocked_at = Column(DateTime, default=utcnow)


class JournalEntry(Base):
    __tablename__ = "journal_entries"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    topic_id = Column(Integer, ForeignKey("topics.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(180), nullable=False)
    content = Column(Text, nullable=False)
    mood = Column(String(30), nullable=False, default="Focused")
    entry_type = Column(String(30), nullable=False, default="journal")  # journal | reflection
    created_at = Column(DateTime, default=utcnow)


class Bookmark(Base):
    __tablename__ = "bookmarks"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    topic_id = Column(Integer, ForeignKey("topics.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(200), nullable=False)
    url = Column(String(500), nullable=True, default="")
    category = Column(String(40), nullable=False, default="Article")  # Article | Video | Docs | Notes
    notes = Column(Text, nullable=True, default="")
    created_at = Column(DateTime, default=utcnow)


class PortfolioItem(Base):
    __tablename__ = "portfolio_items"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    item_type = Column(String(40), nullable=False, default="Project")  # Project | Skill | Certificate | Milestone
    description = Column(Text, nullable=True, default="")
    skills = Column(String(300), nullable=True, default="")
    completed_date = Column(String(30), nullable=True, default="")
    created_at = Column(DateTime, default=utcnow)


class SmartNote(Base):
    __tablename__ = "smart_notes"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id = Column(Integer, ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)
    topic = Column(String(200), nullable=False)
    note_type = Column(String(30), nullable=False, default="short")  # short | complete | summary
    content = Column(Text, nullable=False)
    engine = Column(String(80), nullable=False, default="Local SmartNotes Engine")
    created_at = Column(DateTime, default=utcnow)
