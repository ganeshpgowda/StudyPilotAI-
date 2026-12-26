import difflib
import json
import os
import re
from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .database import get_db
from .models import (
    Assessment,
    Attempt,
    Bookmark,
    JournalEntry,
    PortfolioItem,
    RevisionItem,
    StudySession,
    Subject,
    SyllabusDocument,
    Task,
    Topic,
    TopicMastery,
    User,
)
from .planner import get_user_sessions, get_user_tasks, score_task, to_naive_local
from .security import get_current_user

router = APIRouter(prefix="/api/v1/suite", tags=["suite-40"])


# ---------- Schemas ----------
class ConceptRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=200)
    level: str = Field(default="beginner")  # beginner | intermediate | advanced


class NotesRequest(BaseModel):
    text: str = Field(..., min_length=5, max_length=10000)
    mode: str = Field(default="summary")  # summary | flashcards | quiz | audio


class CodeRequest(BaseModel):
    code: str = Field(..., min_length=2, max_length=8000)
    language: str = Field(default="python")


class GoalRequest(BaseModel):
    goal: str = Field(..., min_length=3, max_length=400)
    days: int = Field(default=14, ge=3, le=120)
    create_tasks: bool = False
    topic_id: Optional[int] = None


class DocQARequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=500)


class DocCompareRequest(BaseModel):
    text_a: str = Field(..., min_length=1)
    text_b: str = Field(..., min_length=1)
    label_a: str = "Version A"
    label_b: str = "Version B"


class JournalCreate(BaseModel):
    topic_id: Optional[int] = None
    title: str = Field(..., min_length=1, max_length=180)
    content: str = Field(..., min_length=1, max_length=5000)
    mood: str = "Focused"
    entry_type: str = "journal"  # journal | reflection


class BookmarkCreate(BaseModel):
    topic_id: Optional[int] = None
    title: str = Field(..., min_length=1, max_length=200)
    url: str = ""
    category: str = "Article"
    notes: str = ""


class PortfolioCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    item_type: str = "Project"
    description: str = ""
    skills: str = ""
    completed_date: str = ""


class BreakdownRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    estimated_hours: float = Field(default=4.0, ge=0.5, le=40.0)


def _gemini_json(prompt: str, max_tokens: int = 1200) -> tuple[Dict[str, Any], str]:
    api_key = (
        os.getenv("GEMINI_FLASH_API_KEY", "").strip()
        or os.getenv("GEMINI_ARAGON_API_KEY", "").strip()
        or os.getenv("GEMINI_API_KEY", "").strip()
    )
    if not api_key:
        raise ValueError("No Gemini API key configured.")
    body = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.4,
            "maxOutputTokens": max_tokens,
            "responseMimeType": "application/json",
        },
    }
    models = [
        os.getenv("GEMINI_FLASH_MODEL", "gemini-3.5-flash-lite").strip(),
        "gemini-3.1-flash-lite",
    ]
    tried = []
    last_err = None
    for model_name in models:
        if not model_name or model_name in tried:
            continue
        tried.append(model_name)
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            resp = httpx.post(url, params={"key": api_key}, json=body, timeout=16.0)
            resp.raise_for_status()
            cands = resp.json().get("candidates") or []
            if not cands:
                continue
            parts = cands[0].get("content", {}).get("parts") or []
            raw = "".join(p.get("text", "") for p in parts if p.get("text")).strip()
            raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.I).strip()
            return json.loads(raw), f"Gemini ({model_name})"
        except Exception as exc:
            last_err = exc
            continue
    raise last_err or ValueError("Gemini unavailable.")


# ---------- #1–#8: Learning Studio ----------
@router.post("/simplify")
def simplify_concept(payload: ConceptRequest):
    topic = payload.topic.strip()
    level = payload.level.lower()
    if level not in {"beginner", "intermediate", "advanced"}:
        level = "beginner"

    # Try live Gemini for accurate, genuinely tailored simplification
    try:
        prompt = f"""You are an expert tutor. Explain the exact concept below clearly at the {level} level.
Concept: {topic}

Return ONLY valid JSON with these exact keys (no markdown fences):
{{
  "explanation": "A crisp, accurate, genuinely informative 3-5 sentence explanation of {topic} tailored to {level} level.",
  "key_takeaways": [
    "Specific takeaway 1 about {topic}",
    "Specific takeaway 2 about {topic}",
    "Specific takeaway 3 about {topic}",
    "Specific takeaway 4 about {topic}"
  ],
  "real_world_example": "A concrete, genuinely accurate real-world analogy AND practical example for {topic} (NOT a generic campus desk analogy)."
}}"""
        parsed, engine = _gemini_json(prompt, max_tokens=1000)
        if parsed.get("explanation") and parsed.get("real_world_example"):
            return {
                "topic": topic,
                "level": level,
                "engine": engine,
                "explanation": parsed["explanation"],
                "key_takeaways": parsed.get("key_takeaways", []),
                "real_world_example": parsed["real_world_example"],
            }
    except Exception:
        pass

    # Fallback if API is unavailable
    if level == "beginner":
        explanation = (
            f"Think of {topic} as a focused tool designed to solve one specific problem cleanly. "
            f"Start by identifying its main inputs, the core rule it applies, and the output it produces."
        )
        takeaways = [
            f"Define {topic} in one plain sentence without jargon.",
            "Sketch a small picture showing how items move or connect.",
            "Trace one tiny example by hand before writing code or formulas.",
        ]
    elif level == "advanced":
        explanation = (
            f"At an advanced level, examine {topic} through its formal invariants, edge cases, complexity/performance "
            f"trade-offs, and failure modes. Compare {topic} against alternative mechanisms to see why it is chosen."
        )
        takeaways = [
            f"Identify the exact assumptions required for {topic} to stay correct.",
            "Analyze worst-case behavior and bottlenecks.",
            "Derive or prove the key property from first principles.",
        ]
    else:
        explanation = (
            f"{topic} connects core theory to practical implementation. Understand its operations, "
            f"internal structure, and how data or control flows step by step."
        )
        takeaways = [
            f"List the core operations or building blocks of {topic}.",
            "Trace one realistic scenario step by step.",
            "Watch out for common exam mistakes and boundary cases.",
        ]

    example = f"Real-world example for {topic}: Look for an everyday process where clear rules govern order, state, or transformation — trace that exact process to build intuition for {topic}."
    return {
        "topic": topic,
        "level": level,
        "engine": "Local Engine (API fallback)",
        "explanation": explanation,
        "key_takeaways": takeaways,
        "real_world_example": example,
    }


@router.post("/mindmap")
def generate_mindmap(payload: ConceptRequest):
    topic = payload.topic.strip()
    try:
        prompt = f"""Create a concise, accurate mind map for the exact topic: {topic}.
Return ONLY valid JSON with these exact keys:
{{
  "center": "{topic}",
  "branches": [
    {{"label": "Branch 1", "children": ["point 1", "point 2", "point 3"]}},
    {{"label": "Branch 2", "children": ["point 1", "point 2", "point 3"]}},
    {{"label": "Branch 3", "children": ["point 1", "point 2", "point 3"]}},
    {{"label": "Branch 4", "children": ["point 1", "point 2", "point 3"]}}
  ]
}}"""
        parsed, engine = _gemini_json(prompt, max_tokens=900)
        if parsed.get("branches"):
            return {"center": parsed.get("center") or topic, "branches": parsed["branches"][:4], "engine": engine}
    except Exception:
        pass

    branches = [
        {"label": "Core Concept", "children": ["Definition", "Why it matters", "Key rule"]},
        {"label": "Components", "children": ["Inputs", "Mechanism", "Outputs"]},
        {"label": "Examples", "children": ["Everyday analogy", "Exam problem", "Real system"]},
        {"label": "Common Pitfalls", "children": ["Edge cases", "Misconceptions", "Time/Space cost"]},
    ]
    return {"center": topic, "branches": branches, "engine": "Local Engine (API fallback)"}


@router.post("/code-explain")
def explain_code(payload: CodeRequest):
    lines = payload.code.splitlines()
    explained = []
    for idx, raw in enumerate(lines, start=1):
        s = raw.strip()
        if not s:
            continue
        if s.startswith("#") or s.startswith("//"):
            note = "Comment explaining intent — ignored by the compiler/interpreter."
        elif re.match(r"^(import|from)\s+", s):
            note = "Imports an external module or library for reuse."
        elif re.match(r"^(def|function|public|private|protected)\s+", s):
            note = "Declares a function or method signature and its parameters."
        elif s.startswith("class "):
            note = "Defines a class blueprint encapsulating data and behavior."
        elif re.match(r"^(for|while)\s*", s):
            note = "Starts a loop that repeats the indented block until a condition changes."
        elif re.match(r"^(if|elif|else\s+if|else)\b", s):
            note = "Conditional branch controlling execution based on a boolean expression."
        elif s.startswith("return "):
            note = "Returns a computed value back to the caller and exits the function."
        elif s.startswith("try") or s.startswith("except") or s.startswith("catch"):
            note = "Error-handling block to gracefully manage runtime exceptions."
        elif "print(" in s or "console.log(" in s or "System.out.print" in s:
            note = "Outputs information to the console for inspection or debugging."
        elif "=" in s and "==" not in s and "!=" not in s:
            note = "Assigns the result of the right-hand expression to a variable."
        else:
            note = "Executes a statement or method call as part of the current block."
        explained.append({"line": idx, "code": raw, "explanation": note})
    return {
        "language": payload.language,
        "line_count": len(explained),
        "lines": explained,
        "summary": f"Analyzed {len(explained)} executable/comment line(s) in {payload.language}.",
    }


@router.post("/convert-notes")
def convert_notes(payload: NotesRequest):
    sentences = [s.strip() for s in re.split(r"[.!?\n]+", payload.text) if len(s.strip()) >= 8]
    if not sentences:
        sentences = [payload.text.strip()]
    mode = payload.mode.lower()

    if mode == "flashcards":
        cards = []
        for s in sentences[:6]:
            parts = s.split(" is ", 1) if " is " in s else s.split(":", 1) if ":" in s else [s[:40], s]
            front = f"Explain: {parts[0].strip()}?" if len(parts) > 1 else f"What do you recall about: {s[:45]}...?"
            back = parts[1].strip() if len(parts) > 1 else s
            cards.append({"front": front, "back": back})
        return {"mode": "flashcards", "cards": cards}
    if mode == "quiz":
        questions = []
        for i, s in enumerate(sentences[:4]):
            words = [w.strip(",;()") for w in s.split() if len(w) > 4]
            blank = words[0] if words else "concept"
            prompt = s.replace(blank, "______", 1)
            questions.append(
                {
                    "q": i + 1,
                    "prompt": f"Fill in the blank: {prompt}",
                    "answer": blank,
                }
            )
        return {"mode": "quiz", "questions": questions}
    if mode == "audio":
        script = "Here is your quick audio-friendly lesson. " + " Next: ".join(sentences[:6]) + ". Repeat the key points once from memory!"
        return {"mode": "audio", "script": script}
    return {"mode": "summary", "bullets": sentences[:6]}


# ---------- #9–#16: Intelligence Hub ----------
@router.post("/decompose-goal")
def decompose_goal(
    payload: GoalRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    goal = payload.goal.strip()
    total_days = payload.days
    today = date.today()
    engine = "Local Planner Engine"
    raw_steps = []

    # Try live Gemini for a genuinely tailored milestone roadmap
    try:
        prompt = f"""You are an expert academic strategist. Break down this student goal into 5–6 specific, concrete, actionable study milestones spread across {total_days} days.
Goal: {goal}

Return ONLY valid JSON with this exact format (no markdown fences):
{{
  "steps": [
    {{
      "title": "Specific milestone title tailored to the goal",
      "task_type": "Study",
      "estimated_hours": 2.0,
      "day_offset": 2
    }}
  ]
}}
Rules:
- task_type must be one of: "Study", "Assignment", "Revision", "Exam"
- day_offset must be an integer between 1 and {total_days}, strictly increasing
- estimated_hours must be between 0.5 and 4.0"""
        parsed, engine = _gemini_json(prompt, max_tokens=1100)
        if isinstance(parsed.get("steps"), list) and len(parsed["steps"]) >= 3:
            raw_steps = parsed["steps"][:6]
    except Exception:
        pass

    if not raw_steps:
        fallback_phases = [
            ("Scope & Foundations", 0.2, 2.0, "Study"),
            ("Core Concept Deep Dive", 0.45, 3.0, "Study"),
            ("Guided Practice & Problems", 0.7, 2.5, "Assignment"),
            ("Mock Test & Gap Check", 0.85, 2.0, "Revision"),
            ("Final Review & Mastery", 1.0, 1.5, "Exam"),
        ]
        raw_steps = [
            {
                "title": f"{goal}: {label}",
                "task_type": ttype,
                "estimated_hours": hrs,
                "day_offset": max(1, int(round(total_days * frac))),
            }
            for label, frac, hrs, ttype in fallback_phases
        ]

    steps = []
    created_ids = []
    for idx, item in enumerate(raw_steps, start=1):
        offset = max(1, min(total_days, int(item.get("day_offset") or idx)))
        due = today + timedelta(days=offset)
        step_title = str(item.get("title") or f"{goal} Step {idx}").strip()[:200]
        ttype = str(item.get("task_type") or "Study").title()
        if ttype not in {"Study", "Assignment", "Revision", "Exam"}:
            ttype = "Study"
        hrs = max(0.5, min(6.0, float(item.get("estimated_hours") or 2.0)))
        steps.append(
            {
                "step": idx,
                "title": step_title,
                "task_type": ttype,
                "estimated_hours": round(hrs, 1),
                "deadline": due.isoformat(),
            }
        )
        if payload.create_tasks and payload.topic_id:
            topic = (
                db.query(Topic)
                .join(Subject, Topic.subject_id == Subject.id)
                .filter(Topic.id == payload.topic_id, Subject.user_id == current_user.id)
                .first()
            )
            if topic:
                t = Task(
                    topic_id=topic.id,
                    title=step_title,
                    task_type=ttype,
                    deadline=datetime.combine(due, datetime.min.time().replace(hour=23, minute=59)),
                    estimated_hours=hrs,
                    status="pending",
                    notes=f"Auto-generated from goal: {goal}",
                )
                score_task(t, topic)
                db.add(t)
                db.flush()
                created_ids.append(t.id)
    if created_ids:
        db.commit()
    return {"goal": goal, "days": total_days, "engine": engine, "steps": steps, "created_task_ids": created_ids}


@router.get("/intelligence-overview")
def intelligence_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    subjects = db.query(Subject).filter(Subject.user_id == current_user.id).all()
    tasks = get_user_tasks(db, current_user.id)
    sessions = get_user_sessions(db, current_user.id)
    attempts = db.query(Attempt).filter(Attempt.user_id == current_user.id).order_by(Attempt.created_at.desc()).all()
    revisions = db.query(RevisionItem).filter(RevisionItem.user_id == current_user.id).all()

    # #10 & #15: Topic prerequisite graph
    nodes = []
    edges = []
    for subj in subjects:
        ordered = sorted(subj.topics, key=lambda t: t.id)
        for i, t in enumerate(ordered):
            nodes.append({"id": t.id, "label": t.topic_name, "subject": subj.subject_name, "color": subj.color, "difficulty": t.difficulty})
            if i > 0:
                edges.append({"from_id": ordered[i - 1].id, "to_id": t.id, "from_label": ordered[i - 1].topic_name, "to_label": t.topic_name, "subject": subj.subject_name})

    # #13: Learning Velocity (avg hours per completed task)
    completed_tasks = [t for t in tasks if t.status == "completed"]
    completed_hours = sum(s.duration for s in sessions if s.completed)
    velocity = round(completed_hours / len(completed_tasks), 2) if completed_tasks else 0.0

    # #14: Academic Risk Alerts
    today = date.today()
    risks = []
    for t in tasks:
        if t.status == "completed":
            continue
        days_left = (to_naive_local(t.deadline).date() - today).days
        if days_left <= 3 or t.topic.missed_sessions_count > 0:
            risks.append(
                {
                    "task_id": t.id,
                    "title": t.title,
                    "subject": t.topic.subject.subject_name,
                    "severity": "high" if days_left <= 1 else "medium",
                    "reason": "Overdue!" if days_left < 0 else (f"Due in {days_left}d" if days_left <= 3 else f"{t.topic.missed_sessions_count} missed session(s)"),
                }
            )

    # #12: Revision Memory Tracker
    reviewed_cards = sum(1 for r in revisions if r.repetitions > 0)
    memory_score = round((reviewed_cards / len(revisions)) * 100, 1) if revisions else 0.0

    return {
        "prerequisites": edges,
        "graph_nodes": nodes,
        "velocity_hours_per_task": velocity,
        "completed_tasks_count": len(completed_tasks),
        "risk_alerts": risks[:8],
        "revision_memory": {
            "total_cards": len(revisions),
            "reviewed_cards": reviewed_cards,
            "retention_readiness_pct": memory_score,
        },
        "recent_attempts": [
            {"id": a.id, "score_percent": a.score_percent, "correct": a.correct_count, "total": a.total_questions, "date": a.created_at.strftime("%Y-%m-%d")}
            for a in attempts[:5]
        ],
    }


@router.get("/simulate-load")
def simulate_load(
    daily_hours: float = Query(default=2.0, ge=0.5, le=12.0),
    days: int = Query(default=7, ge=1, le=30),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tasks = get_user_tasks(db, current_user.id)
    pending_hours = round(sum(max(0.5, t.estimated_hours - sum(s.duration for s in t.sessions if s.completed)) for t in tasks if t.status != "completed"), 2)
    capacity = round(daily_hours * days, 2)
    spare = round(capacity - pending_hours, 2)
    flexibility = round(max(0.0, min(100.0, (spare / capacity) * 100)) if capacity else 0.0, 1)
    return {
        "pending_hours": pending_hours,
        "capacity_hours": capacity,
        "spare_hours": spare,
        "overloaded": pending_hours > capacity,
        "flexibility_score": flexibility,
        "recommendation": (
            f"Overloaded by {abs(spare):g}h — increase daily cap or extend window."
            if spare < 0
            else f"Healthy buffer of {spare:g}h ({flexibility}% schedule flexibility)."
        ),
    }


# ---------- #17–#24: Multi-PDF Knowledge Base ----------
@router.post("/docs/ask")
def ask_documents(
    payload: DocQARequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    docs = db.query(SyllabusDocument).filter(SyllabusDocument.user_id == current_user.id).all()
    q_words = {w for w in re.findall(r"[a-zA-Z0-9]+", payload.question.lower()) if len(w) > 2}
    citations = []

    for d in docs:
        text = d.raw_text_preview or ""
        if not text:
            continue
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        for idx, ln in enumerate(lines):
            l_words = set(re.findall(r"[a-zA-Z0-9]+", ln.lower()))
            overlap = q_words & l_words
            if overlap:
                citations.append(
                    {
                        "document": d.filename,
                        "page": min(d.page_count, max(1, (idx // 25) + 1)),
                        "snippet": ln[:220],
                        "score": len(overlap),
                    }
                )
    citations.sort(key=lambda c: -c["score"])
    top = citations[:4]
    answer = (
        f"Found {len(top)} matching passage(s) across your uploaded documents. Best match from {top[0]['document']} (p.{top[0]['page']}): \"{top[0]['snippet']}\""
        if top
        else "No exact match found in your uploaded documents yet. Try uploading a syllabus PDF or broadening your question."
    )
    return {"question": payload.question, "answer": answer, "citations": top}


@router.post("/docs/compare")
def compare_documents(payload: DocCompareRequest):
    a_lines = payload.text_a.splitlines()
    b_lines = payload.text_b.splitlines()
    diff = list(difflib.unified_diff(a_lines, b_lines, fromfile=payload.label_a, tofile=payload.label_b, lineterm=""))
    added = sum(1 for ln in diff if ln.startswith("+") and not ln.startswith("+++"))
    removed = sum(1 for ln in diff if ln.startswith("-") and not ln.startswith("---"))
    ratio = round(difflib.SequenceMatcher(None, payload.text_a, payload.text_b).ratio() * 100, 1)
    return {"similarity_pct": ratio, "added_lines": added, "removed_lines": removed, "diff_preview": diff[:60]}


@router.get("/docs/insights")
def docs_insights(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    docs = db.query(SyllabusDocument).filter(SyllabusDocument.user_id == current_user.id).all()
    subjects = db.query(Subject).filter(Subject.user_id == current_user.id).all()
    all_topics = [t for s in subjects for t in s.topics]
    completed_topic_ids = {t.topic_id for t in get_user_tasks(db, current_user.id) if t.status == "completed"}

    # #20: Duplicate detection across docs
    duplicates = []
    for i in range(len(docs)):
        for j in range(i + 1, len(docs)):
            sim = difflib.SequenceMatcher(None, docs[i].raw_text_preview or "", docs[j].raw_text_preview or "").ratio()
            if sim >= 0.65:
                duplicates.append({"doc_a": docs[i].filename, "doc_b": docs[j].filename, "similarity_pct": round(sim * 100, 1)})

    # #21: Important concepts extractor
    concepts = []
    seen = set()
    for d in docs:
        for item in json.loads(d.extracted_topics_json or "[]"):
            if item["name"].lower() not in seen:
                seen.add(item["name"].lower())
                concepts.append({"term": item["name"], "source": d.filename, "difficulty": item.get("difficulty", "Medium")})

    # #24: Syllabus coverage tracker
    total_topics = len(all_topics)
    covered = sum(1 for t in all_topics if t.id in completed_topic_ids)
    coverage_pct = round((covered / total_topics) * 100, 1) if total_topics else 0.0

    return {
        "document_count": len(docs),
        "duplicates": duplicates,
        "important_concepts": concepts[:12],
        "coverage": {"covered_topics": covered, "total_topics": total_topics, "coverage_pct": coverage_pct},
    }


# ---------- #25–#32: Smart Planner Tools & Global Search ----------
@router.get("/planner-tools")
def get_planner_tools(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tasks = get_user_tasks(db, current_user.id)
    sessions = get_user_sessions(db, current_user.id)
    today = date.today()

    # #26: Deadline conflict detector
    by_day: Dict[str, List[str]] = {}
    for t in tasks:
        if t.status == "completed":
            continue
        k = to_naive_local(t.deadline).strftime("%Y-%m-%d")
        by_day.setdefault(k, []).append(t.title)
    conflicts = [{"date": d, "tasks": lst} for d, lst in sorted(by_day.items()) if len(lst) > 1]

    # #27: Schedule flexibility score
    week_end = today + timedelta(days=6)
    scheduled_hrs = sum(s.duration for s in sessions if not s.completed and today <= to_naive_local(s.start_time).date() <= week_end)
    cap = float(current_user.daily_study_hours or 2.0) * 7.0
    flex = round(max(0.0, min(100.0, ((cap - scheduled_hrs) / cap) * 100)) if cap else 0.0, 1)

    # #28: Automatic daily briefing
    today_sessions = [s for s in sessions if to_naive_local(s.start_time).date() == today]
    briefing = {
        "date": today.isoformat(),
        "session_count": len(today_sessions),
        "total_hours": round(sum(s.duration for s in today_sessions), 2),
        "top_focus": today_sessions[0].task.title if today_sessions else "No sessions scheduled yet",
        "message": (
            f"You have {len(today_sessions)} session(s) totaling {sum(s.duration for s in today_sessions):g}h today. Start with {today_sessions[0].task.title}."
            if today_sessions
            else "Today is open! Open Adaptive Planner to fill your available study slots."
        ),
    }
    return {"conflicts": conflicts, "flexibility_score": flex, "scheduled_week_hours": round(scheduled_hrs, 2), "week_capacity_hours": round(cap, 2), "daily_briefing": briefing}


@router.post("/breakdown-task")
def breakdown_task(payload: BreakdownRequest):
    est = payload.estimated_hours
    steps = [
        {"step": 1, "label": "Read requirements & gather notes", "hours": round(est * 0.15, 1)},
        {"step": 2, "label": "Outline structure / core concepts", "hours": round(est * 0.2, 1)},
        {"step": 3, "label": "Main work / problem solving", "hours": round(est * 0.45, 1)},
        {"step": 4, "label": "Review, test & polish submission", "hours": round(est * 0.2, 1)},
    ]
    return {"title": payload.title, "estimated_hours": est, "steps": steps}


@router.get("/search")
def personal_academic_search(
    q: str = Query(default=""),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    term = q.strip().lower()
    if not term:
        return {"results": []}
    results = []
    for s in db.query(Subject).filter(Subject.user_id == current_user.id).all():
        if term in s.subject_name.lower():
            results.append({"type": "Subject", "title": s.subject_name, "meta": s.description or "Subject"})
        for t in s.topics:
            if term in t.topic_name.lower():
                results.append({"type": "Topic", "title": t.topic_name, "meta": s.subject_name})
    for tk in get_user_tasks(db, current_user.id):
        if term in tk.title.lower():
            results.append({"type": "Task", "title": tk.title, "meta": f"Priority {tk.priority:.1f}"})
    for b in db.query(Bookmark).filter(Bookmark.user_id == current_user.id).all():
        if term in b.title.lower() or term in (b.notes or "").lower():
            results.append({"type": "Bookmark", "title": b.title, "meta": b.category})
    for j in db.query(JournalEntry).filter(JournalEntry.user_id == current_user.id).all():
        if term in j.title.lower() or term in j.content.lower():
            results.append({"type": "Journal", "title": j.title, "meta": j.mood})
    for d in db.query(SyllabusDocument).filter(SyllabusDocument.user_id == current_user.id).all():
        if term in d.filename.lower() or term in (d.raw_text_preview or "").lower():
            results.append({"type": "Document", "title": d.filename, "meta": f"{d.page_count} page(s)"})
    return {"query": q, "results": results[:25]}


# ---------- #30, #31, #35, #36, #40: Journal, Bookmarks, Portfolio ----------
@router.get("/journal")
def list_journal(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = db.query(JournalEntry).filter(JournalEntry.user_id == current_user.id).order_by(JournalEntry.created_at.desc()).all()
    return [{"id": r.id, "topic_id": r.topic_id, "title": r.title, "content": r.content, "mood": r.mood, "entry_type": r.entry_type, "created_at": r.created_at.isoformat()} for r in rows]


@router.post("/journal")
def create_journal(payload: JournalCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    row = JournalEntry(user_id=current_user.id, topic_id=payload.topic_id, title=payload.title.strip(), content=payload.content.strip(), mood=payload.mood, entry_type=payload.entry_type)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "title": row.title}


@router.delete("/journal/{entry_id}")
def delete_journal(entry_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    row = db.query(JournalEntry).filter(JournalEntry.id == entry_id, JournalEntry.user_id == current_user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Entry not found.")
    db.delete(row)
    db.commit()
    return {"deleted": True}


@router.get("/bookmarks")
def list_bookmarks(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = db.query(Bookmark).filter(Bookmark.user_id == current_user.id).order_by(Bookmark.created_at.desc()).all()
    return [{"id": r.id, "topic_id": r.topic_id, "title": r.title, "url": r.url, "category": r.category, "notes": r.notes} for r in rows]


@router.post("/bookmarks")
def create_bookmark(payload: BookmarkCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    row = Bookmark(user_id=current_user.id, topic_id=payload.topic_id, title=payload.title.strip(), url=payload.url.strip(), category=payload.category, notes=payload.notes.strip())
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "title": row.title}


@router.delete("/bookmarks/{bm_id}")
def delete_bookmark(bm_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    row = db.query(Bookmark).filter(Bookmark.id == bm_id, Bookmark.user_id == current_user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Bookmark not found.")
    db.delete(row)
    db.commit()
    return {"deleted": True}


@router.get("/portfolio")
def list_portfolio(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = db.query(PortfolioItem).filter(PortfolioItem.user_id == current_user.id).order_by(PortfolioItem.created_at.desc()).all()
    return [{"id": r.id, "title": r.title, "item_type": r.item_type, "description": r.description, "skills": r.skills, "completed_date": r.completed_date} for r in rows]


@router.post("/portfolio")
def create_portfolio(payload: PortfolioCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    row = PortfolioItem(user_id=current_user.id, title=payload.title.strip(), item_type=payload.item_type, description=payload.description.strip(), skills=payload.skills.strip(), completed_date=payload.completed_date or date.today().isoformat())
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "title": row.title}


@router.delete("/portfolio/{item_id}")
def delete_portfolio(item_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    row = db.query(PortfolioItem).filter(PortfolioItem.id == item_id, PortfolioItem.user_id == current_user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Portfolio item not found.")
    db.delete(row)
    db.commit()
    return {"deleted": True}
