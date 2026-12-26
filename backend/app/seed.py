from datetime import date, datetime, timedelta
from sqlalchemy.orm import Session

from .models import StudySession, Subject, Task, Topic, User
from .planner import generate_timetable, score_task
from .security import hash_password

DEMO_EMAIL = "demo@studypilot.ai"
DEMO_PASSWORD = "StudyPilot123!"


def seed_demo_data(db: Session) -> User:
    existing = db.query(User).filter(User.email == DEMO_EMAIL).first()
    if existing:
        return existing

    demo_user = User(
        name="Aarav Nair",
        email=DEMO_EMAIL,
        password_hash=hash_password(DEMO_PASSWORD),
        daily_study_hours=2.0,
        preferred_start_hour=18,
    )
    db.add(demo_user)
    db.flush()

    today = date.today()

    # Subjects matching the project proposal example
    java = Subject(
        user_id=demo_user.id,
        subject_name="Java",
        color="#4f46e5",
        description="Core OOP, Collections, Multithreading and Exception Handling",
    )
    math = Subject(
        user_id=demo_user.id,
        subject_name="Mathematics",
        color="#0d9488",
        description="Linear Algebra, Probability and Differential Equations",
    )
    cn = Subject(
        user_id=demo_user.id,
        subject_name="Computer Networks",
        color="#d97706",
        description="OSI Model, TCP/IP, Routing Algorithms and Socket Programming",
    )
    db.add_all([java, math, cn])
    db.flush()

    t_java_oop = Topic(
        subject_id=java.id,
        topic_name="OOP & Multithreading",
        difficulty="High",
        estimated_hours=3.0,
        importance=5,
        confidence=2,
        needs_revision=True,
        missed_sessions_count=0,
    )
    t_java_coll = Topic(
        subject_id=java.id,
        topic_name="Collections Framework",
        difficulty="Medium",
        estimated_hours=2.0,
        importance=4,
        confidence=3,
        needs_revision=False,
        missed_sessions_count=0,
    )
    t_math_la = Topic(
        subject_id=math.id,
        topic_name="Eigenvalues & Matrices",
        difficulty="Medium",
        estimated_hours=2.5,
        importance=4,
        confidence=3,
        needs_revision=False,
        missed_sessions_count=0,
    )
    t_math_prob = Topic(
        subject_id=math.id,
        topic_name="Probability Distributions",
        difficulty="Low",
        estimated_hours=1.5,
        importance=3,
        confidence=4,
        needs_revision=False,
        missed_sessions_count=0,
    )
    t_cn_tcp = Topic(
        subject_id=cn.id,
        topic_name="TCP Congestion & Routing",
        difficulty="High",
        estimated_hours=3.0,
        importance=5,
        confidence=2,
        needs_revision=True,
        missed_sessions_count=0,
    )
    db.add_all([t_java_oop, t_java_coll, t_math_la, t_math_prob, t_cn_tcp])
    db.flush()

    tasks = [
        Task(
            topic_id=t_java_oop.id,
            title="Java Lab Exam Prep: Threads & Locks",
            task_type="Exam",
            deadline=datetime.combine(today + timedelta(days=3), datetime.min.time().replace(hour=23, minute=59)),
            estimated_hours=3.0,
            status="in_progress",
            notes="Focus on Runnable, synchronized blocks, and deadlock scenarios.",
        ),
        Task(
            topic_id=t_cn_tcp.id,
            title="Routing Protocols Assignment",
            task_type="Assignment",
            deadline=datetime.combine(today + timedelta(days=5), datetime.min.time().replace(hour=23, minute=59)),
            estimated_hours=2.5,
            status="pending",
            notes="Compare Dijkstra and Bellman-Ford with worked examples.",
        ),
        Task(
            topic_id=t_math_la.id,
            title="Linear Algebra Problem Set 4",
            task_type="Assignment",
            deadline=datetime.combine(today + timedelta(days=7), datetime.min.time().replace(hour=23, minute=59)),
            estimated_hours=2.5,
            status="pending",
            notes="Complete questions 1–8 on characteristic polynomials.",
        ),
        Task(
            topic_id=t_java_coll.id,
            title="HashMap & Streams Practice",
            task_type="Study",
            deadline=datetime.combine(today + timedelta(days=6), datetime.min.time().replace(hour=23, minute=59)),
            estimated_hours=1.5,
            status="pending",
            notes="Solve 5 coding drills on Java Streams API.",
        ),
        Task(
            topic_id=t_math_prob.id,
            title="Quick Revision: Bayes Theorem",
            task_type="Revision",
            deadline=datetime.combine(today + timedelta(days=9), datetime.min.time().replace(hour=23, minute=59)),
            estimated_hours=1.5,
            status="completed",
            notes="Finished summary sheet and 3 practice problems.",
        ),
    ]
    db.add_all(tasks)
    db.flush()

    topic_map = {
        t_java_oop.id: t_java_oop,
        t_java_coll.id: t_java_coll,
        t_math_la.id: t_math_la,
        t_math_prob.id: t_math_prob,
        t_cn_tcp.id: t_cn_tcp,
    }
    for task in tasks:
        score_task(task, topic_map[task.topic_id])

    # Add a few past completed sessions so weekly analytics are populated right away
    past_sessions = [
        StudySession(
            task_id=tasks[4].id,
            start_time=datetime.combine(today - timedelta(days=3), datetime.min.time().replace(hour=18)),
            duration=1.5,
            completed=True,
            status="completed",
            notes="Solid grasp of conditional probability.",
        ),
        StudySession(
            task_id=tasks[0].id,
            start_time=datetime.combine(today - timedelta(days=2), datetime.min.time().replace(hour=18)),
            duration=1.0,
            completed=True,
            status="completed",
            notes="Reviewed thread lifecycle diagrams.",
        ),
        StudySession(
            task_id=tasks[2].id,
            start_time=datetime.combine(today - timedelta(days=1), datetime.min.time().replace(hour=18)),
            duration=1.0,
            completed=True,
            status="completed",
            notes="Solved determinant warm-up problems.",
        ),
    ]
    db.add_all(past_sessions)
    db.commit()

    # Generate initial 7-day adaptive timetable
    generate_timetable(db, demo_user, daily_hours=2.0, days=7, preferred_start_hour=18)
    return demo_user
