import json
from datetime import datetime
from sqlalchemy.orm import Session

from .models import Assessment, Question, RevisionItem, Subject, Topic, User


def seed_extended_demo_data(db: Session, user: User) -> None:
    """Idempotently add sample flashcards & practice quiz for demo account."""
    if db.query(Assessment).filter(Assessment.user_id == user.id).count() > 0:
        return

    subjects = db.query(Subject).filter(Subject.user_id == user.id).all()
    if not subjects:
        return

    subj_by_name = {s.subject_name.lower(): s for s in subjects}
    java = subj_by_name.get("java") or subjects[0]
    cn = subj_by_name.get("computer networks") or subjects[0]

    java_topics = java.topics
    cn_topics = cn.topics
    t_threads = java_topics[0].id if java_topics else None
    t_coll = java_topics[1].id if len(java_topics) > 1 else t_threads
    t_tcp = cn_topics[0].id if cn_topics else None

    # Sample flashcards (Revision Centre)
    cards = [
        (t_threads, "What causes a deadlock in Java multithreading?", "Mutual exclusion, hold & wait, no preemption, and circular wait occurring together across synchronized locks."),
        (t_threads, "Difference between Runnable and Thread?", "Runnable defines a task (preferred, supports extending another class); Thread represents the execution worker itself."),
        (t_tcp, "How does TCP congestion avoidance adjust cwnd?", "Additive Increase (by ~1 MSS per RTT) when healthy; Multiplicative Decrease (halving) on packet loss."),
        (t_coll, "When should you prefer HashMap vs TreeMap?", "HashMap for O(1) average lookups without ordering; TreeMap for O(log n) sorted keys."),
    ]
    for tid, front, back in cards:
        db.add(
            RevisionItem(
                user_id=user.id,
                topic_id=tid,
                front_text=front,
                back_text=back,
                next_review=datetime.now(),
            )
        )

    # Sample practice quiz (Assessment Centre)
    quiz = Assessment(
        user_id=user.id,
        subject_id=java.id,
        title="Java OOP & Multithreading Quick Check",
        description="Test your understanding of threads, locks, and collections.",
        difficulty="Medium",
        duration_minutes=10,
    )
    db.add(quiz)
    db.flush()

    questions = [
        (
            t_threads,
            "Which keyword ensures only one thread executes a critical section at a time?",
            ["volatile", "synchronized", "static", "transient"],
            1,
            "`synchronized` acquires an intrinsic monitor lock so only one thread enters the block at a time.",
        ),
        (
            t_threads,
            "Which method moves a thread from Runnable to Waiting until notify() is called?",
            ["sleep()", "yield()", "wait()", "join()"],
            2,
            "`wait()` releases the monitor lock and pauses the thread until another thread calls `notify()` or `notifyAll()`.",
        ),
        (
            t_coll,
            "What is the average time complexity of HashMap.get(key)?",
            ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
            0,
            "With a good hash function and load factor, HashMap lookups run in O(1) average time.",
        ),
        (
            t_tcp,
            "Which algorithm computes shortest paths in Link-State routing protocols like OSPF?",
            ["Bellman-Ford", "Dijkstra", "Prim's", "Kruskal's"],
            1,
            "OSPF uses Dijkstra's shortest-path-first algorithm on the link-state graph.",
        ),
    ]
    for tid, prompt, options, correct_idx, expl in questions:
        db.add(
            Question(
                assessment_id=quiz.id,
                topic_id=tid,
                prompt=prompt,
                options_json=json.dumps(options),
                correct_index=correct_idx,
                explanation=expl,
            )
        )

    db.commit()
