from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from .models import StudySession, Subject, Task, Topic, User

# Initial explainable priority weights (proposal formula):
# P = 0.40 * U + 0.25 * D + 0.20 * I + 0.15 * R
W_URGENCY = 0.40
W_DIFFICULTY = 0.25
W_IMPORTANCE = 0.20
W_REVISION = 0.15

DIFFICULTY_MAP = {
    "low": 30.0,
    "medium": 60.0,
    "high": 90.0,
}


def to_naive_local(dt: datetime) -> datetime:
    """Normalize datetimes to naive for consistent SQLite comparisons."""
    if dt.tzinfo is not None:
        return dt.replace(tzinfo=None)
    return dt


def clamp(val: float, low: float = 0.0, high: float = 100.0) -> float:
    return max(low, min(high, val))


def compute_urgency_score(deadline: datetime, now: Optional[datetime] = None) -> float:
    now_dt = to_naive_local(now or datetime.now())
    dl = to_naive_local(deadline)
    days_left = (dl.date() - now_dt.date()).days

    if days_left <= 0:
        return 100.0
    if days_left == 1:
        return 92.0
    if days_left <= 3:
        return round(92.0 - (days_left - 1) * 7.0, 1)  # 2d=85, 3d=78
    if days_left <= 7:
        return round(78.0 - (days_left - 3) * 7.5, 1)  # 5d=63, 7d=48
    if days_left <= 14:
        return round(48.0 - (days_left - 7) * 3.0, 1)  # 14d=27
    if days_left <= 30:
        return round(27.0 - (days_left - 14) * 1.1, 1)
    return 10.0


def compute_difficulty_score(difficulty: str) -> float:
    return DIFFICULTY_MAP.get((difficulty or "medium").strip().lower(), 60.0)


def compute_importance_score(importance: int) -> float:
    # 1..5 -> 20..100
    return clamp(float(importance or 3) * 20.0)


def compute_revision_score(topic: Topic, task: Task) -> float:
    # Higher score when confidence is low, revision flag is set, or sessions were missed
    confidence = max(1, min(5, int(topic.confidence or 3)))
    base = (6 - confidence) * 16.0  # conf 1 -> 80, conf 3 -> 48, conf 5 -> 16
    if topic.needs_revision or task.task_type.lower() == "revision":
        base += 20.0
    if task.task_type.lower() == "exam":
        base += 10.0
    base += min(25.0, (topic.missed_sessions_count or 0) * 10.0)
    return round(clamp(base), 1)


def score_task(task: Task, topic: Topic, now: Optional[datetime] = None) -> Tuple[float, float, float, float, float]:
    u = compute_urgency_score(task.deadline, now=now)
    d = compute_difficulty_score(topic.difficulty)
    i = compute_importance_score(topic.importance)
    r = compute_revision_score(topic, task)
    p = round(W_URGENCY * u + W_DIFFICULTY * d + W_IMPORTANCE * i + W_REVISION * r, 1)

    task.urgency_score = u
    task.difficulty_score = d
    task.importance_score = i
    task.revision_score = r
    task.priority = p
    return p, u, d, i, r


def get_user_tasks(db: Session, user_id: int) -> List[Task]:
    return (
        db.query(Task)
        .join(Topic, Task.topic_id == Topic.id)
        .join(Subject, Topic.subject_id == Subject.id)
        .filter(Subject.user_id == user_id)
        .all()
    )


def get_user_sessions(db: Session, user_id: int) -> List[StudySession]:
    return (
        db.query(StudySession)
        .join(Task, StudySession.task_id == Task.id)
        .join(Topic, Task.topic_id == Topic.id)
        .join(Subject, Topic.subject_id == Subject.id)
        .filter(Subject.user_id == user_id)
        .order_by(StudySession.start_time.asc())
        .all()
    )


def recalculate_user_priorities(db: Session, user_id: int) -> List[Dict[str, Any]]:
    now = datetime.now()
    tasks = get_user_tasks(db, user_id)
    updates: List[Dict[str, Any]] = []
    for task in tasks:
        old_p = task.priority
        new_p, u, d, i, r = score_task(task, task.topic, now=now)
        if abs(new_p - old_p) >= 0.1:
            updates.append(
                {
                    "task_id": task.id,
                    "title": task.title,
                    "subject_name": task.topic.subject.subject_name,
                    "old_priority": round(old_p, 1),
                    "new_priority": round(new_p, 1),
                    "urgency": u,
                    "difficulty": d,
                    "importance": i,
                    "revision": r,
                }
            )
    db.flush()
    return updates


def completed_hours_for_task(task: Task) -> float:
    return round(sum(s.duration for s in task.sessions if s.completed), 2)


def serialize_session(s: StudySession) -> Dict[str, Any]:
    task = s.task
    topic = task.topic
    subject = topic.subject
    return {
        "id": s.id,
        "task_id": task.id,
        "task_title": task.title,
        "task_type": task.task_type,
        "topic_id": topic.id,
        "topic_name": topic.topic_name,
        "subject_id": subject.id,
        "subject_name": subject.subject_name,
        "subject_color": subject.color,
        "difficulty": topic.difficulty,
        "priority": round(task.priority, 1),
        "deadline": to_naive_local(task.deadline),
        "start_time": to_naive_local(s.start_time),
        "duration": round(s.duration, 2),
        "completed": bool(s.completed),
        "status": s.status,
        "rescheduled_count": s.rescheduled_count or 0,
        "notes": s.notes or "",
    }


def _round_half_hour(hours: float) -> float:
    return max(0.5, round(hours * 2) / 2)


def generate_timetable(
    db: Session,
    user: User,
    daily_hours: Optional[float] = None,
    days: int = 7,
    preferred_start_hour: Optional[int] = None,
    start_date_str: Optional[str] = None,
    reschedule_mode: bool = False,
    missed_session_id: Optional[int] = None,
    reason: str = "",
) -> Dict[str, Any]:
    """
    Generate or adaptively reschedule a realistic study timetable without
    exceeding daily available study hours.
    """
    hours_per_day = float(daily_hours if daily_hours is not None else user.daily_study_hours or 2.0)
    hours_per_day = max(0.5, min(12.0, round(hours_per_day * 2) / 2))
    start_hour = int(preferred_start_hour if preferred_start_hour is not None else user.preferred_start_hour or 18)

    if start_date_str:
        try:
            start_day = date.fromisoformat(start_date_str)
        except ValueError:
            start_day = date.today()
    else:
        start_day = date.today()

    # Keep user defaults in sync if explicitly customized
    if daily_hours is not None:
        user.daily_study_hours = hours_per_day
    if preferred_start_hour is not None:
        user.preferred_start_hour = start_hour

    # Track bumped rescheduled count if we're replacing uncompleted sessions
    prior_reschedule_counts: Dict[int, int] = {}

    if missed_session_id is not None:
        missed = (
            db.query(StudySession)
            .join(Task, StudySession.task_id == Task.id)
            .join(Topic, Task.topic_id == Topic.id)
            .join(Subject, Topic.subject_id == Subject.id)
            .filter(StudySession.id == missed_session_id, Subject.user_id == user.id)
            .first()
        )
        if missed:
            missed.completed = False
            missed.status = "missed"
            missed.notes = reason or "Marked incomplete — rescheduled by Adaptive Planner"
            topic = missed.task.topic
            topic.missed_sessions_count = (topic.missed_sessions_count or 0) + 1
            topic.needs_revision = True
            prior_reschedule_counts[missed.task_id] = prior_reschedule_counts.get(missed.task_id, 0) + 1
            db.flush()

    # Recalculate priorities for all tasks using the updated signals
    priority_updates = recalculate_user_priorities(db, user.id)

    # Remove existing uncompleted scheduled sessions inside the planning window
    # (and any missed sessions we are actively replanning)
    window_start_dt = datetime.combine(start_day, datetime.min.time())
    existing_sessions = get_user_sessions(db, user.id)
    for s in existing_sessions:
        if s.completed:
            continue
        if reschedule_mode:
            prior_reschedule_counts[s.task_id] = max(
                prior_reschedule_counts.get(s.task_id, 0), (s.rescheduled_count or 0) + 1
            )
            db.delete(s)
        else:
            if to_naive_local(s.start_time) >= window_start_dt or s.status == "missed":
                db.delete(s)
    db.flush()

    # Account for completed hours ALREADY logged inside the planning window
    # so we never overload a day where the student already studied.
    day_used_hours: Dict[date, float] = {start_day + timedelta(days=i): 0.0 for i in range(days)}
    refreshed_sessions = get_user_sessions(db, user.id)
    for s in refreshed_sessions:
        if s.completed:
            s_day = to_naive_local(s.start_time).date()
            if s_day in day_used_hours:
                day_used_hours[s_day] = round(day_used_hours[s_day] + s.duration, 2)

    # Build work queue of pending/in_progress tasks ordered by priority desc, deadline asc
    tasks = get_user_tasks(db, user.id)
    pending_tasks = [t for t in tasks if t.status != "completed"]
    pending_tasks.sort(key=lambda t: (-t.priority, to_naive_local(t.deadline)))

    created_sessions: List[StudySession] = []
    overflow_tasks: List[Dict[str, Any]] = []
    total_scheduled = 0.0
    total_unscheduled = 0.0

    # If a missed session happened today, start rescheduling from tomorrow
    # (unless only 1 day is in the window or today still has room for other tasks).
    day_list = [start_day + timedelta(days=i) for i in range(days)]

    for task in pending_tasks:
        done_hrs = completed_hours_for_task(task)
        remaining = round(max(0.0, float(task.estimated_hours or 1.0) - done_hrs), 2)
        if remaining <= 0.0:
            task.status = "completed"
            continue

        remaining = _round_half_hour(remaining)
        deadline_day = to_naive_local(task.deadline).date()

        # Prefer scheduling on days up to the deadline first, then after if needed
        before_deadline = [d for d in day_list if d <= deadline_day]
        after_deadline = [d for d in day_list if d > deadline_day]
        candidate_days = before_deadline + after_deadline

        # Spread work across days so student gets balanced daily blocks (max 1.5h–2h per task per day
        # unless daily_hours is larger and deadline is imminent).
        max_block = 1.5 if (deadline_day - start_day).days > 2 else 2.0
        if max_block > hours_per_day:
            max_block = hours_per_day

        task_resched_count = prior_reschedule_counts.get(task.id, 0)

        for d in candidate_days:
            if remaining <= 0.0:
                break
            available = round(hours_per_day - day_used_hours[d], 2)
            if available < 0.5:
                continue

            # If we have missed a session today in reschedule mode, push that exact task
            # to the next available day when possible so today isn't re-assigned the missed block
            if reschedule_mode and missed_session_id is not None and d == start_day and len(candidate_days) > 1:
                if task.topic.missed_sessions_count > 0:
                    continue

            block = min(remaining, available, max_block)
            block = _round_half_hour(block)
            if block > available:
                block = available

            # Calculate start timestamp cleanly on that day
            used_before = day_used_hours[d]
            start_minutes = int(round((start_hour + used_before) * 60))
            slot_hour = min(23, start_minutes // 60)
            slot_minute = start_minutes % 60
            slot_dt = datetime(d.year, d.month, d.day, slot_hour, slot_minute)

            note_parts = [f"Priority {task.priority:.1f} (U:{task.urgency_score:.0f} D:{task.difficulty_score:.0f} I:{task.importance_score:.0f} R:{task.revision_score:.0f})"]
            if d > deadline_day:
                note_parts.append("Placed after deadline due to limited daily hours")
            elif task_resched_count > 0:
                note_parts.append("Adaptively rescheduled")

            session = StudySession(
                task_id=task.id,
                start_time=slot_dt,
                duration=round(block, 2),
                completed=False,
                status="scheduled",
                rescheduled_count=task_resched_count,
                notes=" • ".join(note_parts),
            )
            db.add(session)
            created_sessions.append(session)

            day_used_hours[d] = round(day_used_hours[d] + block, 2)
            remaining = round(max(0.0, remaining - block), 2)
            total_scheduled = round(total_scheduled + block, 2)

        if remaining > 0.0:
            total_unscheduled = round(total_unscheduled + remaining, 2)
            overflow_tasks.append(
                {
                    "task_id": task.id,
                    "title": task.title,
                    "subject_name": task.topic.subject.subject_name,
                    "unscheduled_hours": remaining,
                    "deadline": to_naive_local(task.deadline).isoformat(),
                    "priority": task.priority,
                }
            )

    db.commit()
    for s in created_sessions:
        db.refresh(s)

    if reschedule_mode:
        msg = (
            f"Schedule adaptively updated: {len(created_sessions)} sessions reorganized across "
            f"{days} days without exceeding {hours_per_day:g}h/day."
        )
    else:
        msg = (
            f"Generated {len(created_sessions)} study sessions ({total_scheduled:g}h) across "
            f"{days} days capped at {hours_per_day:g}h/day."
        )
    if overflow_tasks:
        msg += f" {total_unscheduled:g}h could not fit in this window — consider increasing daily hours."

    all_sessions = get_user_sessions(db, user.id)
    return {
        "message": msg,
        "daily_hours": hours_per_day,
        "days": days,
        "sessions_created": len(created_sessions),
        "total_scheduled_hours": total_scheduled,
        "unscheduled_hours": total_unscheduled,
        "overflow_tasks": overflow_tasks,
        "priority_updates": priority_updates,
        "sessions": [serialize_session(s) for s in all_sessions],
    }


def get_revision_suggestions(db: Session, user_id: int) -> List[Dict[str, Any]]:
    tasks = get_user_tasks(db, user_id)
    suggestions: List[Dict[str, Any]] = []
    now = datetime.now()

    seen_topics = set()
    for task in sorted(tasks, key=lambda t: -t.priority):
        if task.status == "completed":
            continue
        topic = task.topic
        if topic.id in seen_topics:
            continue
        reasons = []
        days_left = (to_naive_local(task.deadline).date() - now.date()).days

        if topic.missed_sessions_count > 0:
            reasons.append(f"{topic.missed_sessions_count} missed session(s)")
        if topic.needs_revision:
            reasons.append("marked for revision")
        if topic.confidence <= 2:
            reasons.append(f"low confidence ({topic.confidence}/5)")
        if topic.difficulty.lower() == "high":
            reasons.append("high difficulty")
        if days_left <= 3:
            reasons.append("due very soon" if days_left >= 0 else "overdue")

        if reasons:
            seen_topics.add(topic.id)
            suggestions.append(
                {
                    "topic_id": topic.id,
                    "topic_name": topic.topic_name,
                    "subject_name": topic.subject.subject_name,
                    "subject_color": topic.subject.color,
                    "priority": round(task.priority, 1),
                    "confidence": topic.confidence,
                    "difficulty": topic.difficulty,
                    "recommended_minutes": 45 if topic.difficulty.lower() == "high" else 30,
                    "reasons": reasons,
                    "action": (
                        f"Schedule a short active-recall block on {topic.topic_name} "
                        f"because of {', '.join(reasons)}."
                    ),
                }
            )
    return suggestions[:6]


def build_assistant_reply(db: Session, user: User, message: str) -> Dict[str, Any]:
    """
    Transparent, data-aware study guidance assistant powered by StudyPilot's
    planning engine and the student's actual subjects, tasks, and schedule.
    No external LLM API key is required.
    """
    q = message.lower().strip()
    tasks = get_user_tasks(db, user.id)
    recalculate_user_priorities(db, user.id)
    pending = sorted([t for t in tasks if t.status != "completed"], key=lambda t: -t.priority)
    sessions = get_user_sessions(db, user.id)
    upcoming = [s for s in sessions if not s.completed]
    suggestions = get_revision_suggestions(db, user.id)

    referenced = [
        {
            "task_id": t.id,
            "title": t.title,
            "subject_name": t.topic.subject.subject_name,
            "priority": round(t.priority, 1),
            "deadline": to_naive_local(t.deadline).strftime("%Y-%m-%d"),
        }
        for t in pending[:3]
    ]

    if any(k in q for k in ["formula", "score", "priority", "how does", "weight", "calculate"]):
        reply = (
            "StudyPilot AI uses an explainable weighted priority formula:\n\n"
            "P = 0.40 × U + 0.25 × D + 0.20 × I + 0.15 × R\n\n"
            "• U (Urgency, 40%): How close the deadline is (overdue/today = 100, 3 days = 78, 7 days = 48).\n"
            "• D (Difficulty, 25%): High = 90, Medium = 60, Low = 30.\n"
            "• I (Importance, 20%): Your 1–5 importance rating mapped to 20–100.\n"
            "• R (Revision Need, 15%): Rises when confidence is low, you flag a topic for revision, or you miss a session.\n\n"
            "Note: These weights are initial design choices you can evaluate and refine — not a trained ML model."
        )
    elif any(k in q for k in ["reschedule", "miss", "behind", "overload", "skip"]):
        next_info = ""
        if pending:
            top = pending[0]
            next_info = f"\n\nRight now your highest-priority task is **{top.title}** ({top.topic.subject.subject_name}, Priority {top.priority:.1f})."
        reply = (
            "If you miss a session, open the **Adaptive Planner** and click **Missed / Reschedule** on that block.\n\n"
            "Here is what happens automatically:\n"
            "1. Completed sessions remain untouched.\n"
            "2. The missed topic's revision need score increases.\n"
            "3. All pending tasks are re-scored using the priority formula.\n"
            f"4. Remaining work is redistributed without exceeding your **{user.daily_study_hours:g}h/day** limit.{next_info}"
        )
    elif any(k in q for k in ["revision", "weak", "focus", "struggl", "review"]):
        if suggestions:
            lines = [
                f"• **{s['topic_name']}** ({s['subject_name']}) — Priority {s['priority']:.1f} ({', '.join(s['reasons'])}). Try a {s['recommended_minutes']}-min active recall block."
                for s in suggestions[:4]
            ]
            reply = "Based on your confidence ratings, deadlines, and missed sessions, prioritize revising:\n\n" + "\n".join(lines)
        else:
            reply = "Great job — none of your active topics are flagged as weak or overdue for revision right now. Keep logging confidence feedback after each session!"
    elif any(k in q for k in ["today", "next", "what should", "plan", "study"]):
        if pending:
            top_lines = [
                f"{idx + 1}. **{t.title}** ({t.topic.subject.subject_name}) — Priority **{t.priority:.1f}**, due {to_naive_local(t.deadline).strftime('%b %d')}, ~{max(0.5, t.estimated_hours - completed_hours_for_task(t)):g}h left"
                for idx, t in enumerate(pending[:3])
            ]
            next_slot = ""
            if upcoming:
                ns = upcoming[0]
                next_slot = f"\n\nNext scheduled block: **{ns.task.title}** on {to_naive_local(ns.start_time).strftime('%a %b %d at %I:%M %p')} ({ns.duration:g}h)."
            reply = (
                f"With your **{user.daily_study_hours:g}h/day** study budget, focus on these highest-priority tasks first:\n\n"
                + "\n".join(top_lines)
                + next_slot
            )
        else:
            reply = "You have no pending tasks right now! Add a subject, topic, and deadline to generate a personalized study timetable."
    else:
        reply = (
            f"Hi {user.name.split()[0]}! I'm tracking **{len(pending)} pending task(s)** and **{len(upcoming)} scheduled session(s)** "
            f"within your **{user.daily_study_hours:g}h/day** limit.\n\n"
        )
        if pending:
            top = pending[0]
            reply += (
                f"Top recommendation: Start with **{top.title}** ({top.topic.subject.subject_name}, "
                f"Priority {top.priority:.1f}). Use a 25/5 Pomodoro cycle: 25 min focused study, 5 min summary without notes."
            )
        else:
            reply += "Add your subjects and exam deadlines, then click **Generate Timetable** in the Planner."

    return {
        "reply": reply,
        "suggested_prompts": [
            "What should I study today?",
            "Which topics need revision most?",
        ],
        "referenced_tasks": referenced,
    }
