import json
import re
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .database import get_db
from .models import (
    Assessment,
    Attempt,
    Conversation,
    Notification,
    Question,
    RevisionItem,
    StudySession,
    Subject,
    SyllabusDocument,
    Task,
    Topic,
    TopicMastery,
    User,
)
from .planner import get_user_sessions, get_user_tasks, to_naive_local
from .security import get_current_user

router = APIRouter(prefix="/api/v1", tags=["v1"])


# ---------- Schemas ----------
class RevisionCreate(BaseModel):
    topic_id: Optional[int] = None
    front_text: str = Field(..., min_length=2, max_length=500)
    back_text: str = Field(..., min_length=2, max_length=1500)


class RevisionReview(BaseModel):
    rating: str = Field(..., description="again | hard | good | easy")


class SyllabusImportRequest(BaseModel):
    subject_id: int
    topics: List[str] = Field(..., min_length=1)


class QuestionIn(BaseModel):
    topic_id: Optional[int] = None
    prompt: str = Field(..., min_length=3)
    options: List[str] = Field(..., min_length=2, max_length=6)
    correct_index: int = Field(..., ge=0)
    explanation: str = ""


class AssessmentCreate(BaseModel):
    subject_id: Optional[int] = None
    title: str = Field(..., min_length=2, max_length=200)
    description: str = ""
    difficulty: str = "Medium"
    duration_minutes: int = Field(default=15, ge=5, le=180)
    questions: List[QuestionIn] = Field(default_factory=list)


class AttemptSubmit(BaseModel):
    answers: Dict[str, int]  # question_id (str) -> selected option index


# ---------- Helpers ----------
def _extract_candidate_topics(text: str) -> List[Dict[str, Any]]:
    lines = [re.sub(r"\s+", " ", ln).strip(" •-*\t") for ln in text.splitlines()]
    candidates: List[str] = []
    seen = set()

    for ln in lines:
        if len(ln) < 5 or len(ln) > 95:
            continue
        low = ln.lower()
        if any(skip in low for skip in ["table of contents", "copyright", "page ", "instructor", "office hours", "grading policy", "email:"]):
            continue
        is_heading = bool(
            re.match(r"^(unit|module|chapter|week|topic|part|lesson)\s*[\dIVX]+[\s:.\-]+", ln, re.I)
            or re.match(r"^\d+[\.)]\s+[A-Za-z]", ln)
            or (ln.endswith(":") and len(ln) <= 65)
            or (ln.isupper() and 5 <= len(ln) <= 50)
        )
        if is_heading or (len(candidates) < 6 and ":" in ln and len(ln.split(":")[0]) < 40):
            cleaned = re.sub(r"^(unit|module|chapter|week|topic|part|lesson)\s*[\dIVX]+[\s:.\-]+", "", ln, flags=re.I)
            cleaned = re.sub(r"^\d+[\.)]\s*", "", cleaned).strip(": ").strip()
            if len(cleaned) >= 4 and cleaned.lower() not in seen:
                seen.add(cleaned.lower())
                candidates.append(cleaned)
        if len(candidates) >= 14:
            break

    # Fallback if text is plain prose / comma-separated
    if not candidates:
        chunks = [c.strip() for c in re.split(r"[,;\n]+", text) if 4 <= len(c.strip()) <= 60]
        for c in chunks[:10]:
            if c.lower() not in seen:
                seen.add(c.lower())
                candidates.append(c)

    results = []
    for idx, name in enumerate(candidates):
        diff = "High" if any(k in name.lower() for k in ["thread", "algorithm", "matrix", "tcp", "congestion", "dynamic", "deadlock", "eigen", "routing"]) else ("Low" if any(k in name.lower() for k in ["intro", "overview", "basics", "history"]) else "Medium")
        results.append(
            {
                "name": name,
                "difficulty": diff,
                "estimated_hours": 3.0 if diff == "High" else (1.5 if diff == "Low" else 2.0),
                "order": idx + 1,
            }
        )
    return results


def _ensure_mastery(db: Session, user_id: int, topic: Topic) -> TopicMastery:
    m = db.query(TopicMastery).filter(TopicMastery.user_id == user_id, TopicMastery.topic_id == topic.id).first()
    if not m:
        m = TopicMastery(
            user_id=user_id,
            topic_id=topic.id,
            self_confidence=topic.confidence or 3,
            assessment_accuracy=None,
            questions_attempted=0,
            questions_correct=0,
            evidence_summary="Self-reported confidence only; complete a quiz to verify mastery.",
        )
        db.add(m)
        db.flush()
    else:
        m.self_confidence = topic.confidence or 3
    return m


# ---------- Academic Calendar ----------
@router.get("/calendar")
def get_calendar_events(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sessions = get_user_sessions(db, current_user.id)
    tasks = get_user_tasks(db, current_user.id)
    events: List[Dict[str, Any]] = []

    for s in sessions:
        events.append(
            {
                "id": f"session-{s.id}",
                "kind": "session",
                "title": s.task.title,
                "subject": s.task.topic.subject.subject_name,
                "color": s.task.topic.subject.color,
                "date": to_naive_local(s.start_time).strftime("%Y-%m-%d"),
                "time": to_naive_local(s.start_time).strftime("%H:%M"),
                "duration": s.duration,
                "completed": bool(s.completed),
                "priority": round(s.task.priority, 1),
            }
        )
    for t in tasks:
        events.append(
            {
                "id": f"deadline-{t.id}",
                "kind": "exam" if t.task_type.lower() == "exam" else "deadline",
                "title": f"{t.task_type}: {t.title}",
                "subject": t.topic.subject.subject_name,
                "color": "#DC5268" if t.task_type.lower() == "exam" else t.topic.subject.color,
                "date": to_naive_local(t.deadline).strftime("%Y-%m-%d"),
                "time": "23:59",
                "completed": t.status == "completed",
                "priority": round(t.priority, 1),
            }
        )
    events.sort(key=lambda e: (e["date"], e["time"]))
    return {"events": events}


# ---------- Syllabus Analyzer ----------
@router.get("/syllabus")
def list_syllabus_documents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    docs = (
        db.query(SyllabusDocument)
        .filter(SyllabusDocument.user_id == current_user.id)
        .order_by(SyllabusDocument.created_at.desc())
        .all()
    )
    return [
        {
            "id": d.id,
            "subject_id": d.subject_id,
            "filename": d.filename,
            "status": d.status,
            "page_count": d.page_count,
            "raw_text_preview": d.raw_text_preview or "",
            "extracted_topics": json.loads(d.extracted_topics_json or "[]"),
            "created_at": d.created_at.isoformat() if d.created_at else None,
        }
        for d in docs
    ]


@router.post("/syllabus/upload")
async def upload_syllabus(
    file: Optional[UploadFile] = File(default=None),
    pasted_text: Optional[str] = Form(default=None),
    subject_id: Optional[int] = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    filename = "Pasted Syllabus"
    text = ""
    page_count = 1

    if file is not None and file.filename:
        filename = file.filename
        raw = await file.read()
        if filename.lower().endswith(".pdf"):
            try:
                import pymupdf

                pdf = pymupdf.open(stream=raw, filetype="pdf")
                page_count = len(pdf)
                pages_text = [pdf[i].get_text() for i in range(min(page_count, 30))]
                text = "\n".join(pages_text)
                pdf.close()
            except Exception as exc:
                raise HTTPException(status_code=400, detail=f"Could not extract text from PDF: {exc}")
        else:
            text = raw.decode("utf-8", errors="ignore")
    elif pasted_text and pasted_text.strip():
        text = pasted_text.strip()
        filename = f"Syllabus Notes ({datetime.now().strftime('%b %d')})"
    else:
        raise HTTPException(status_code=400, detail="Upload a PDF/TXT file or paste syllabus text.")

    topics = _extract_candidate_topics(text)
    doc = SyllabusDocument(
        user_id=current_user.id,
        subject_id=subject_id,
        filename=filename,
        status="extracted",
        page_count=page_count,
        raw_text_preview=text[:1200],
        extracted_topics_json=json.dumps(topics),
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return {
        "id": doc.id,
        "subject_id": doc.subject_id,
        "filename": doc.filename,
        "status": doc.status,
        "page_count": doc.page_count,
        "raw_text_preview": doc.raw_text_preview,
        "extracted_topics": topics,
        "created_at": doc.created_at.isoformat() if doc.created_at else None,
    }


@router.post("/syllabus/{doc_id}/import")
def import_syllabus_topics(
    doc_id: int,
    payload: SyllabusImportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = db.query(SyllabusDocument).filter(SyllabusDocument.id == doc_id, SyllabusDocument.user_id == current_user.id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Syllabus document not found.")
    subject = db.query(Subject).filter(Subject.id == payload.subject_id, Subject.user_id == current_user.id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found.")

    extracted = {item["name"].lower(): item for item in json.loads(doc.extracted_topics_json or "[]")}
    existing_names = {t.topic_name.lower() for t in subject.topics}
    created = 0

    for name in payload.topics:
        clean = name.strip()
        if not clean or clean.lower() in existing_names:
            continue
        meta = extracted.get(clean.lower(), {})
        db.add(
            Topic(
                subject_id=subject.id,
                topic_name=clean[:160],
                difficulty=meta.get("difficulty", "Medium"),
                estimated_hours=float(meta.get("estimated_hours", 2.0)),
                importance=3,
                confidence=3,
                needs_revision=False,
            )
        )
        existing_names.add(clean.lower())
        created += 1

    doc.subject_id = subject.id
    doc.status = "imported"
    db.commit()
    return {"imported_count": created, "subject_name": subject.subject_name}


# ---------- Knowledge Gaps & Mastery ----------
@router.get("/knowledge")
def get_knowledge_gaps(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    subjects = db.query(Subject).filter(Subject.user_id == current_user.id).all()
    items = []
    gap_count = 0
    verified_count = 0

    for subj in subjects:
        for topic in subj.topics:
            mastery = _ensure_mastery(db, current_user.id, topic)
            has_evidence = mastery.questions_attempted > 0 and mastery.assessment_accuracy is not None
            if has_evidence:
                verified_count += 1
                score = mastery.assessment_accuracy
                source = "Quiz evidence"
            else:
                score = float((mastery.self_confidence or 3) * 20)
                source = "Self-reported confidence"

            if (has_evidence and score < 65) or topic.missed_sessions_count > 0 or topic.needs_revision or topic.confidence <= 2:
                status = "gap"
                gap_count += 1
            elif has_evidence and score >= 80:
                status = "strong"
            else:
                status = "developing"

            items.append(
                {
                    "topic_id": topic.id,
                    "topic_name": topic.topic_name,
                    "subject_id": subj.id,
                    "subject_name": subj.subject_name,
                    "subject_color": subj.color,
                    "difficulty": topic.difficulty,
                    "self_confidence": topic.confidence,
                    "assessment_accuracy": round(mastery.assessment_accuracy, 1) if has_evidence else None,
                    "questions_attempted": mastery.questions_attempted,
                    "questions_correct": mastery.questions_correct,
                    "missed_sessions_count": topic.missed_sessions_count or 0,
                    "needs_revision": bool(topic.needs_revision),
                    "mastery_indicator": round(score, 1),
                    "evidence_source": source,
                    "evidence_summary": mastery.evidence_summary,
                    "status": status,
                }
            )
    db.commit()
    items.sort(key=lambda x: (0 if x["status"] == "gap" else 1 if x["status"] == "developing" else 2, x["mastery_indicator"]))
    return {
        "summary": {
            "total_topics": len(items),
            "knowledge_gaps": gap_count,
            "evidence_verified": verified_count,
            "strong_topics": sum(1 for i in items if i["status"] == "strong"),
        },
        "topics": items,
    }


# ---------- Revision Centre (Spaced Repetition) ----------
@router.get("/revision")
def list_revision_items(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items = (
        db.query(RevisionItem)
        .filter(RevisionItem.user_id == current_user.id)
        .order_by(RevisionItem.next_review.asc())
        .all()
    )
    topic_map = {}
    for subj in db.query(Subject).filter(Subject.user_id == current_user.id).all():
        for t in subj.topics:
            topic_map[t.id] = (t.topic_name, subj.subject_name, subj.color)

    now = datetime.now()
    result = []
    due_count = 0
    for it in items:
        t_name, s_name, s_color = topic_map.get(it.topic_id, ("General", "Study", "#5145D8"))
        is_due = to_naive_local(it.next_review) <= now
        if is_due:
            due_count += 1
        result.append(
            {
                "id": it.id,
                "topic_id": it.topic_id,
                "topic_name": t_name,
                "subject_name": s_name,
                "subject_color": s_color,
                "front_text": it.front_text,
                "back_text": it.back_text,
                "interval_days": it.interval_days,
                "ease_factor": round(it.ease_factor, 2),
                "repetitions": it.repetitions,
                "next_review": to_naive_local(it.next_review).strftime("%Y-%m-%d"),
                "is_due": is_due,
                "last_rating": it.last_rating,
            }
        )
    return {"due_count": due_count, "total_count": len(result), "items": result}


@router.post("/revision")
def create_revision_item(
    payload: RevisionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.topic_id is not None:
        t = (
            db.query(Topic)
            .join(Subject, Topic.subject_id == Subject.id)
            .filter(Topic.id == payload.topic_id, Subject.user_id == current_user.id)
            .first()
        )
        if not t:
            raise HTTPException(status_code=404, detail="Topic not found.")
    item = RevisionItem(
        user_id=current_user.id,
        topic_id=payload.topic_id,
        front_text=payload.front_text.strip(),
        back_text=payload.back_text.strip(),
        next_review=datetime.now(),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"id": item.id, "front_text": item.front_text, "back_text": item.back_text}


@router.post("/revision/{item_id}/review")
def review_revision_item(
    item_id: int,
    payload: RevisionReview,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = db.query(RevisionItem).filter(RevisionItem.id == item_id, RevisionItem.user_id == current_user.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Revision card not found.")

    rating = payload.rating.lower().strip()
    if rating == "again":
        item.repetitions = 0
        item.interval_days = 1
        item.ease_factor = max(1.3, item.ease_factor - 0.2)
    elif rating == "hard":
        item.interval_days = max(1, int(round(item.interval_days * 1.2)))
        item.ease_factor = max(1.3, item.ease_factor - 0.1)
    elif rating == "good":
        item.repetitions += 1
        item.interval_days = 1 if item.repetitions == 1 else (3 if item.repetitions == 2 else int(round(item.interval_days * item.ease_factor)))
    else:  # easy
        item.repetitions += 1
        item.interval_days = 4 if item.repetitions == 1 else int(round(item.interval_days * (item.ease_factor + 0.3)))
        item.ease_factor = min(3.2, item.ease_factor + 0.15)

    item.last_rating = rating
    item.next_review = datetime.now() + timedelta(days=item.interval_days)
    db.commit()
    return {
        "id": item.id,
        "interval_days": item.interval_days,
        "next_review": to_naive_local(item.next_review).strftime("%Y-%m-%d"),
        "last_rating": rating,
    }


@router.delete("/revision/{item_id}")
def delete_revision_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = db.query(RevisionItem).filter(RevisionItem.id == item_id, RevisionItem.user_id == current_user.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Revision card not found.")
    db.delete(item)
    db.commit()
    return {"deleted": True}


# ---------- Assessment Centre ----------
@router.get("/assessment")
def list_assessments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    assessments = (
        db.query(Assessment)
        .filter(Assessment.user_id == current_user.id)
        .order_by(Assessment.created_at.desc())
        .all()
    )
    subj_map = {s.id: (s.subject_name, s.color) for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}

    out = []
    for a in assessments:
        s_name, s_color = subj_map.get(a.subject_id, ("General", "#5145D8"))
        latest = sorted(a.attempts, key=lambda x: x.created_at, reverse=True)
        out.append(
            {
                "id": a.id,
                "subject_id": a.subject_id,
                "subject_name": s_name,
                "subject_color": s_color,
                "title": a.title,
                "description": a.description or "",
                "difficulty": a.difficulty,
                "duration_minutes": a.duration_minutes,
                "question_count": len(a.questions),
                "attempt_count": len(a.attempts),
                "latest_score": round(latest[0].score_percent, 1) if latest else None,
                "questions": [
                    {
                        "id": q.id,
                        "topic_id": q.topic_id,
                        "prompt": q.prompt,
                        "options": json.loads(q.options_json or "[]"),
                        "correct_index": q.correct_index,
                        "explanation": q.explanation or "",
                    }
                    for q in a.questions
                ],
            }
        )
    return {"assessments": out}


@router.post("/assessment")
def create_assessment(
    payload: AssessmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    a = Assessment(
        user_id=current_user.id,
        subject_id=payload.subject_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        difficulty=payload.difficulty,
        duration_minutes=payload.duration_minutes,
    )
    db.add(a)
    db.flush()
    for q in payload.questions:
        db.add(
            Question(
                assessment_id=a.id,
                topic_id=q.topic_id,
                prompt=q.prompt.strip(),
                options_json=json.dumps(q.options),
                correct_index=q.correct_index,
                explanation=q.explanation.strip(),
            )
        )
    db.commit()
    return {"id": a.id, "title": a.title}


@router.post("/assessment/{assessment_id}/attempt")
def submit_attempt(
    assessment_id: int,
    payload: AttemptSubmit,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    assessment = (
        db.query(Assessment)
        .filter(Assessment.id == assessment_id, Assessment.user_id == current_user.id)
        .first()
    )
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found.")
    if not assessment.questions:
        raise HTTPException(status_code=400, detail="This assessment has no questions.")

    correct = 0
    breakdown = []
    topic_stats: Dict[int, List[bool]] = {}

    for q in assessment.questions:
        chosen = payload.answers.get(str(q.id), -1)
        is_right = int(chosen) == int(q.correct_index)
        if is_right:
            correct += 1
        if q.topic_id:
            topic_stats.setdefault(q.topic_id, []).append(is_right)
        breakdown.append(
            {
                "question_id": q.id,
                "prompt": q.prompt,
                "chosen_index": chosen,
                "correct_index": q.correct_index,
                "is_correct": is_right,
                "explanation": q.explanation or "",
            }
        )

    total = len(assessment.questions)
    score = round((correct / total) * 100.0, 1)

    attempt = Attempt(
        user_id=current_user.id,
        assessment_id=assessment.id,
        score_percent=score,
        correct_count=correct,
        total_questions=total,
        answers_json=json.dumps(payload.answers),
    )
    db.add(attempt)

    # Update TopicMastery evidence
    for t_id, results in topic_stats.items():
        topic = db.query(Topic).filter(Topic.id == t_id).first()
        if not topic:
            continue
        mastery = _ensure_mastery(db, current_user.id, topic)
        mastery.questions_attempted += len(results)
        mastery.questions_correct += sum(1 for r in results if r)
        mastery.assessment_accuracy = round((mastery.questions_correct / mastery.questions_attempted) * 100.0, 1)
        mastery.evidence_summary = (
            f"Based on {mastery.questions_attempted} quiz question(s): "
            f"{mastery.questions_correct} correct ({mastery.assessment_accuracy}%)."
        )
        mastery.updated_at = datetime.now()
        if mastery.assessment_accuracy < 65:
            topic.needs_revision = True

    db.commit()
    return {
        "attempt_id": attempt.id,
        "score_percent": score,
        "correct_count": correct,
        "total_questions": total,
        "breakdown": breakdown,
    }


# ---------- Achievements ----------
@router.get("/achievements")
def get_achievements(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sessions = get_user_sessions(db, current_user.id)
    tasks = get_user_tasks(db, current_user.id)
    subjects = db.query(Subject).filter(Subject.user_id == current_user.id).all()
    attempts = db.query(Attempt).filter(Attempt.user_id == current_user.id).all()
    syllabi = db.query(SyllabusDocument).filter(SyllabusDocument.user_id == current_user.id).all()

    completed_hours = sum(s.duration for s in sessions if s.completed)
    completed_sessions = sum(1 for s in sessions if s.completed)
    completed_tasks = sum(1 for t in tasks if t.status == "completed")
    best_quiz = max((a.score_percent for a in attempts), default=0)

    milestones = [
        {"code": "first_session", "title": "First Step", "description": "Complete your first study session.", "progress": min(100, int(completed_sessions * 100)), "unlocked": completed_sessions >= 1, "icon": "sparkles"},
        {"code": "three_subjects", "title": "Organized Scholar", "description": "Manage 3 or more academic subjects.", "progress": min(100, int((len(subjects) / 3) * 100)), "unlocked": len(subjects) >= 3, "icon": "book"},
        {"code": "three_hours", "title": "Focused Finisher", "description": "Log at least 3 hours of study time.", "progress": min(100, int((completed_hours / 3) * 100)), "unlocked": completed_hours >= 3, "icon": "clock"},
        {"code": "ten_hours", "title": "Deep Work Builder", "description": "Log 10 hours of focused study.", "progress": min(100, int((completed_hours / 10) * 100)), "unlocked": completed_hours >= 10, "icon": "flame"},
        {"code": "task_master", "title": "Deadline Crusher", "description": "Complete 5 assignments or exams.", "progress": min(100, int((completed_tasks / 5) * 100)), "unlocked": completed_tasks >= 5, "icon": "check"},
        {"code": "quiz_ace", "title": "Quiz Ace", "description": "Score 80% or higher on a practice test.", "progress": min(100, int((best_quiz / 80) * 100)) if best_quiz else 0, "unlocked": best_quiz >= 80, "icon": "award"},
        {"code": "syllabus_pro", "title": "Syllabus Strategist", "description": "Upload and analyze a syllabus document.", "progress": 100 if len(syllabi) >= 1 else 0, "unlocked": len(syllabi) >= 1, "icon": "file"},
    ]
    unlocked_count = sum(1 for m in milestones if m["unlocked"])
    return {
        "unlocked_count": unlocked_count,
        "total_count": len(milestones),
        "points": unlocked_count * 150 + int(completed_hours * 40),
        "achievements": milestones,
    }


# ---------- Notifications ----------
@router.get("/notifications")
def get_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tasks = get_user_tasks(db, current_user.id)
    now = datetime.now()
    alerts: List[Dict[str, Any]] = []

    for t in sorted(tasks, key=lambda x: to_naive_local(x.deadline)):
        if t.status == "completed":
            continue
        days_left = (to_naive_local(t.deadline).date() - now.date()).days
        if days_left <= 3:
            alerts.append(
                {
                    "id": f"dl-{t.id}",
                    "category": "deadline",
                    "title": f"{'Overdue' if days_left < 0 else 'Due soon'}: {t.title}",
                    "message": f"{t.topic.subject.subject_name} • {'Due today' if days_left == 0 else f'{abs(days_left)}d left' if days_left > 0 else f'{abs(days_left)}d overdue'}",
                }
            )
    due_cards = (
        db.query(RevisionItem)
        .filter(RevisionItem.user_id == current_user.id, RevisionItem.next_review <= now)
        .count()
    )
    if due_cards > 0:
        alerts.append(
            {
                "id": "rev-due",
                "category": "revision",
                "title": f"{due_cards} flashcard(s) ready for review",
                "message": "Open Revision Centre for a quick spaced-repetition session.",
            }
        )
    saved = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read == False)  # noqa: E712
        .order_by(Notification.created_at.desc())
        .limit(5)
        .all()
    )
    for n in saved:
        alerts.append({"id": f"n-{n.id}", "category": n.category, "title": n.title, "message": n.message})
    return {"unread_count": len(alerts), "notifications": alerts[:10]}


# ---------- Assistant Conversation History ----------
@router.get("/assistant/history")
def get_assistant_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.query(Conversation)
        .filter(Conversation.user_id == current_user.id)
        .order_by(Conversation.created_at.asc())
        .limit(60)
        .all()
    )
    return {
        "messages": [
            {"id": r.id, "role": r.role, "content": r.content, "created_at": r.created_at.isoformat()}
            for r in rows
        ]
    }


@router.delete("/assistant/history")
def clear_assistant_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.query(Conversation).filter(Conversation.user_id == current_user.id).delete()
    db.commit()
    return {"cleared": True}
