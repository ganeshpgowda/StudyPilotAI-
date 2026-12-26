import json
import os
import re
from typing import Any, Dict, List, Optional

import httpx
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from .models import User
from .security import get_current_user

router = APIRouter(prefix="/api/v1/professor", tags=["ai-professor"])


# ---------- Schemas ----------
class TeachRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=200)
    level: str = Field(default="beginner")  # beginner | intermediate | advanced
    mode: str = Field(default="step-by-step")  # step-by-step | story | visual | exam | code
    speed: str = Field(default="balanced")  # slow | balanced | fast


class DoubtRequest(BaseModel):
    topic: str = Field(default="")
    question: str = Field(..., min_length=2, max_length=2000)
    history: List[Dict[str, str]] = Field(default_factory=list)
    provider: str = Field(default="auto")  # auto | gemini_flash | gemini_aragon | local
    api_key: Optional[str] = Field(default=None)
    model_name: Optional[str] = Field(default=None)


class DebugRequest(BaseModel):
    code: str = Field(..., min_length=2, max_length=8000)
    language: str = Field(default="java")
    error_message: str = Field(default="")


class CheckpointAnswerRequest(BaseModel):
    topic: str
    level: str
    selected_index: int
    correct_index: int
    explanation: str = ""


# ---------- Curated Rich Teaching Knowledge Base ----------
TOPIC_KB: Dict[str, Dict[str, Any]] = {
    "inheritance": {
        "title": "Inheritance in Java",
        "levels": {
            "beginner": {
                "summary": "Inheritance lets a new class (child / subclass) reuse fields and methods from an existing class (parent / superclass) using the `extends` keyword.",
                "analogy": "Think of a **Vehicle** blueprint (wheels, startEngine). A **Car** inherits everything from Vehicle and simply adds its own features like airConditioning.",
                "steps": [
                    "Create a parent class with shared properties and methods (e.g., `class Animal`).",
                    "Create a child class using `extends` (e.g., `class Dog extends Animal`).",
                    "The child automatically gets the parent's non-private methods and can add new ones.",
                ],
                "why": "Without inheritance you would copy-paste the same code into every related class, making bugs harder to fix.",
                "how": "At compile time and runtime, Java links the child class to its superclass so calls check the child first, then walk up to the parent.",
                "code": "class Animal {\n    void eat() {\n        System.out.println(\"Eating...\");\n    }\n}\nclass Dog extends Animal {\n    void bark() {\n        System.out.println(\"Barking...\");\n    }\n}",
                "checkpoint": {
                    "prompt": "Which keyword is used in Java so one class inherits from another class?",
                    "options": ["implements", "extends", "inherits", "abstract"],
                    "correct_index": 1,
                    "explanation": "Java uses `extends` for class-to-class inheritance. (`implements` is used for interfaces.)",
                },
            },
            "intermediate": {
                "summary": "Beyond code reuse, inheritance enables **method overriding** and **runtime polymorphism** — a parent reference can hold a child object and invoke the overridden method dynamically.",
                "analogy": "A universal remote button labeled `play()` works on both a TV and a Speaker, yet each device responds in its own specialized way.",
                "steps": [
                    "Annotate overridden methods with `@Override` so the compiler verifies the signature.",
                    "Use `super(...)` inside child constructors to initialize inherited fields first.",
                    "Hold child objects in parent references (`Animal a = new Dog();`) for flexible APIs.",
                ],
                "why": "Method overriding lets subclasses customize behavior without modifying tested parent code (Open/Closed Principle).",
                "how": "Java uses dynamic method dispatch via the object's actual runtime class, NOT the reference variable's declared type.",
                "code": "class Animal {\n    void sound() { System.out.println(\"Some sound\"); }\n}\nclass Dog extends Animal {\n    @Override\n    void sound() { System.out.println(\"Bark\"); }\n}\n// Runtime dispatch:\nAnimal a = new Dog();\na.sound(); // prints Bark",
                "checkpoint": {
                    "prompt": "If method overriding happens in Java, must the parent class be `abstract`?",
                    "options": [
                        "Yes, only abstract classes allow overriding",
                        "No, any non-final method in a concrete class can be overridden",
                        "Only when using static methods",
                        "Yes, unless the child is private",
                    ],
                    "correct_index": 1,
                    "explanation": "No! Regular (concrete) classes can have their non-final, non-private, non-static methods overridden. `abstract` is only needed when you want to declare a method without a body.",
                },
            },
            "advanced": {
                "summary": "At an advanced level, inheritance must be evaluated against the **Liskov Substitution Principle (LSP)**, single-inheritance constraints, constructor chaining order, and **composition over inheritance**.",
                "analogy": "A Square *sounds* like a Rectangle in math, but if code changes `width` independently of `height`, substituting a Square breaks assumptions — a classic LSP violation.",
                "steps": [
                    "Remember: Java forbids multiple class inheritance to avoid the Diamond Problem (use interfaces instead).",
                    "Avoid calling overridable methods inside a superclass constructor (subclass fields are not initialized yet!).",
                    "Prefer composition (`has-a`) when you only need to reuse behavior rather than model a strict `is-a` contract.",
                ],
                "why": "Deep inheritance hierarchies tightly couple subclasses to superclass internals (the Fragile Base Class problem).",
                "how": "The JVM resolves virtual calls (`invokevirtual`) via method dispatch tables (vtables), keeping polymorphism fast while checking access modifiers and overriding rules.",
                "code": "class Parent {\n    final void safeHook() { /* cannot be overridden */ }\n}\n// Prefer composition when appropriate:\nclass Car {\n    private final Engine engine = new Engine();\n}",
                "checkpoint": {
                    "prompt": "Why does Java disallow a class from extending two classes at once?",
                    "options": [
                        "To save RAM in arrays",
                        "To avoid ambiguity like the Diamond Problem",
                        "Because constructors cannot be public",
                        "Because interfaces cannot have methods",
                    ],
                    "correct_index": 1,
                    "explanation": "Multiple class inheritance introduces ambiguity if two parent classes define conflicting implementations of the same method (the Diamond Problem).",
                },
            },
        },
        "diagram": {
            "nodes": ["Object", "Animal (Parent)", "Dog (Child)", "Cat (Child)"],
            "caption": "Class hierarchy showing `Dog` and `Cat` extending `Animal`.",
        },
    },
    "deadlock": {
        "title": "Deadlocks in Operating Systems & Java",
        "levels": {
            "beginner": {
                "summary": "A deadlock happens when two or more threads/processes wait forever for resources held by each other — nobody can move forward.",
                "analogy": "Two cars meet on a narrow one-lane bridge from opposite sides. Neither wants to reverse, so both sit stuck indefinitely.",
                "steps": [
                    "Thread A locks Resource 1.",
                    "Thread B locks Resource 2.",
                    "Thread A tries to lock Resource 2 while Thread B tries to lock Resource 1 — frozen forever!",
                ],
                "why": "Understanding deadlocks protects apps, databases, and servers from silently freezing under load.",
                "how": "Deadlock requires all four Coffman conditions simultaneously: mutual exclusion, hold & wait, no preemption, and circular wait.",
                "code": "// Classic lock-ordering risk:\nsynchronized (lock1) {\n    synchronized (lock2) { /* Thread A */ }\n}\n// Thread B locks lock2 then lock1 -> DEADLOCK",
                "checkpoint": {
                    "prompt": "How many Coffman conditions must hold simultaneously for a deadlock to occur?",
                    "options": ["Only 1", "At least 2", "All 4", "3 out of 4"],
                    "correct_index": 2,
                    "explanation": "All 4 Coffman conditions must hold at the same time; breaking even one prevents deadlock.",
                },
            },
            "intermediate": {
                "summary": "You can **prevent** deadlock by breaking any one Coffman condition — most commonly **circular wait** via consistent global lock ordering.",
                "analogy": "If everyone agrees to always pick up the *lower-numbered* fork first, a circular chain of waiters can never form.",
                "steps": [
                    "Assign a strict order to locks (e.g., always lock `lock1` before `lock2`).",
                    "Use `tryLock(timeout)` with backoff instead of blocking forever.",
                    "Detect cycles in a Resource Allocation Graph (RAG) in OS schedulers.",
                ],
                "why": "Consistent lock ordering eliminates circular wait with near-zero runtime overhead.",
                "how": "If every thread requests resources in strictly increasing order, no cycle can exist in the wait-for graph.",
                "code": "// Fix: always acquire in same order\nObject first = id1 < id2 ? lock1 : lock2;\nObject second = id1 < id2 ? lock2 : lock1;\nsynchronized (first) {\n    synchronized (second) { /* safe! */ }\n}",
                "checkpoint": {
                    "prompt": "Acquiring locks in a fixed global order breaks which Coffman condition?",
                    "options": ["Mutual exclusion", "No preemption", "Circular wait", "Hold and wait"],
                    "correct_index": 2,
                    "explanation": "Strict lock ordering guarantees no cycle of threads waiting on each other can form, breaking circular wait.",
                },
            },
            "advanced": {
                "summary": "Advanced systems balance **prevention**, **avoidance** (Banker's Algorithm), **detection & recovery**, and **ostrich strategy** based on contention cost.",
                "analogy": "A bank only approves loans when it can verify a safe sequence exists so every customer can eventually complete repayment.",
                "steps": [
                    "Run Banker's Algorithm safety checks before granting scarce multi-instance resources.",
                    "Use lock-free atomic primitives (`CAS`, `AtomicInteger`) for hot paths.",
                    "Capture thread dumps (`jstack`) to inspect wait-for cycles in production.",
                ],
                "why": "Dynamic avoidance handles flexible workloads without forcing rigid lock hierarchies, though it incurs O(m·n²) checking overhead.",
                "how": "The OS simulates allocating the requested resources and checks if at least one safe execution sequence lets all processes finish.",
                "code": "// Lock-free alternative for counters:\nAtomicInteger count = new AtomicInteger(0);\ncount.incrementAndGet(); // No deadlock risk",
                "checkpoint": {
                    "prompt": "Which algorithm checks whether a resource allocation keeps the system in a safe state?",
                    "options": ["Dijkstra's Algorithm", "Banker's Algorithm", "Round Robin", "LRU"],
                    "correct_index": 1,
                    "explanation": "Banker's Algorithm is the classic deadlock avoidance algorithm that tests for a safe execution sequence.",
                },
            },
        },
        "diagram": {
            "nodes": ["Thread A", "Holds Lock 1 → Waits Lock 2", "Thread B", "Holds Lock 2 → Waits Lock 1"],
            "caption": "Circular wait cycle between Thread A and Thread B causing deadlock.",
        },
    },
}


# ---------- Misconception Database (#9) ----------
MISCONCEPTIONS = [
    {
        "triggers": ["override", "overriding", "abstract"],
        "myth": "Thinking you MUST use an `abstract` class to perform method overriding.",
        "correction": (
            "**No — you do NOT need an `abstract` class for method overriding!**\n\n"
            "Any concrete (normal) parent class allows subclasses to override its non-`final`, non-`private`, and non-`static` methods. "
            "Use `abstract` only when you want to declare a method *without* a body so every subclass is forced to implement it."
        ),
        "example": "class Bird { void move() { ... } }  // concrete class\nclass Penguin extends Bird { @Override void move() { /* overrides safely! */ } }",
    },
    {
        "triggers": ["static", "override"],
        "myth": "Assuming `static` methods can be overridden for runtime polymorphism.",
        "correction": (
            "**`static` methods cannot be overridden** — they are *hidden* (method hiding). "
            "Java binds `static` method calls at **compile time** using the reference type, not the runtime object type."
        ),
        "example": "Parent p = new Child(); p.staticFn(); // Calls Parent.staticFn(), NOT Child's!",
    },
    {
        "triggers": ["thread", "process", "same"],
        "myth": "Thinking a thread and a process are identical.",
        "correction": (
            "**A process is an independent program with its own memory space**, whereas **a thread is a lightweight execution path inside a process** that shares memory (heap) with sibling threads. "
            "Because threads share memory, context switching is faster — but you must guard shared data against race conditions."
        ),
        "example": "Your browser is a process; each background rendering/network worker inside it is a thread.",
    },
    {
        "triggers": ["tcp", "faster", "udp"],
        "myth": "Assuming TCP is always faster than UDP.",
        "correction": (
            "**TCP prioritizes reliability, NOT raw speed.** TCP uses handshakes, acknowledgments, ordering, and congestion control. "
            "For live gaming or video calls where occasional packet loss is fine, **UDP** has lower latency."
        ),
        "example": "File downloads & web pages → TCP. Live voice/video & FPS games → UDP.",
    },
    {
        "triggers": ["deadlock", "one condition", "1 condition"],
        "myth": "Thinking a single condition is enough to trigger a deadlock.",
        "correction": (
            "**Deadlock requires ALL FOUR Coffman conditions simultaneously** (Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait). "
            "Breaking even *one* condition prevents deadlock."
        ),
        "example": "Enforcing global lock ordering breaks Circular Wait and prevents deadlock.",
    },
]


def _pick_kb(topic: str) -> Optional[Dict[str, Any]]:
    low = topic.lower()
    if any(k in low for k in ["inherit", "extend", "override", "subclass", "oop", "polymorph"]):
        return TOPIC_KB["inheritance"]
    if any(k in low for k in ["deadlock", "lock", "mutex", "coffman", "banker"]):
        return TOPIC_KB["deadlock"]
    return None


def _call_gemini_teach(topic: str, level: str, mode: str, speed: str) -> Dict[str, Any]:
    api_key = (
        os.getenv("GEMINI_FLASH_API_KEY", "").strip()
        or os.getenv("GEMINI_ARAGON_API_KEY", "").strip()
        or os.getenv("GEMINI_API_KEY", "").strip()
    )
    if not api_key:
        raise ValueError("No Gemini API key configured.")

    prompt = f"""You are AI Professor inside StudyPilot AI. Teach the exact topic below accurately and clearly.
Topic: {topic}
Level: {level}
Explanation Mode: {mode}
Teaching Pace: {speed}

Return ONLY valid JSON with these exact keys (no markdown fences):
{{
  "title": "Clean topic title",
  "summary": "Clear, accurate 2-3 sentence explanation tailored to {level} level.",
  "analogy": "A relatable, genuinely accurate everyday real-life analogy specifically for {topic}.",
  "steps": ["Step 1 ...", "Step 2 ...", "Step 3 ...", "Step 4 ..."],
  "why": "Clear explanation of why {topic} matters.",
  "how": "Clear explanation of how {topic} works step by step.",
  "code": "A short, accurate, commented code/worked example for {topic} (use plain text example if non-coding).",
  "diagram": {{
    "nodes": ["Stage 1", "Stage 2", "Stage 3", "Stage 4"],
    "caption": "Short caption describing this flow diagram for {topic}."
  }},
  "checkpoint": {{
    "prompt": "One sharp multiple-choice question testing real understanding of {topic} at {level} level.",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correct_index": 0,
    "explanation": "Brief explanation of why that option is correct."
  }}
}}"""

    body = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.4,
            "maxOutputTokens": 1800,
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
            resp = httpx.post(url, params={"key": api_key}, json=body, timeout=18.0)
            resp.raise_for_status()
            cands = resp.json().get("candidates") or []
            if not cands:
                continue
            parts = cands[0].get("content", {}).get("parts") or []
            raw = "".join(p.get("text", "") for p in parts if p.get("text")).strip()
            raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.I).strip()
            parsed = json.loads(raw)
            if isinstance(parsed, dict) and parsed.get("summary") and parsed.get("checkpoint"):
                parsed["engine"] = f"Gemini ({model_name})"
                return parsed
        except Exception as exc:
            last_err = exc
            continue
    raise last_err or ValueError("Gemini teach unavailable.")


@router.post("/teach")
def teach_topic(payload: TeachRequest, _user: User = Depends(get_current_user)):
    topic = payload.topic.strip()
    level = payload.level.lower() if payload.level.lower() in {"beginner", "intermediate", "advanced"} else "beginner"
    mode_note = {
        "story": "Narrative mode: Read the real-world analogy first before the formal steps.",
        "visual": "Visual mode: Study the flow diagram below alongside each step.",
        "exam": "Exam-focused mode: Pay special attention to the Why/How box and checkpoint question.",
        "code": "Code-first mode: Trace the snippet line by line before memorizing terminology.",
    }.get(payload.mode.lower(), "Step-by-step mode: Follow each numbered micro-lesson in order.")

    # 1. Try live Gemini first for genuine, accurate teaching of ANY topic
    try:
        ai_lesson = _call_gemini_teach(topic, level, payload.mode, payload.speed)
        title = ai_lesson.get("title") or topic
        steps = ai_lesson.get("steps") or []
        return {
            "title": title,
            "level": level,
            "mode": payload.mode,
            "speed": payload.speed,
            "mode_note": mode_note,
            "engine": ai_lesson.get("engine", "Gemini"),
            "summary": ai_lesson.get("summary", ""),
            "analogy": ai_lesson.get("analogy", ""),
            "steps": steps,
            "why": ai_lesson.get("why", ""),
            "how": ai_lesson.get("how", ""),
            "code": ai_lesson.get("code", ""),
            "checkpoint": ai_lesson.get("checkpoint"),
            "diagram": ai_lesson.get("diagram") or {
                "nodes": ["Input", title, "Process", "Output"],
                "caption": f"Flow diagram for {title}.",
            },
            "lesson_notes": [
                f"Topic: {title} ({level.title()})",
                f"Core Idea: {ai_lesson.get('summary', '')}",
                f"Why it matters: {ai_lesson.get('why', '')}",
                f"How it works: {ai_lesson.get('how', '')}",
                *[f"Step: {s}" for s in steps],
            ],
        }
    except Exception:
        pass

    # 2. Fallback to curated KB if available, else clean generic guide
    kb = _pick_kb(topic)

    if kb:
        content = kb["levels"][level]
        diagram = kb["diagram"]
        title = kb["title"]
    else:
        title = topic
        content = {
            "summary": (
                f"**{topic}** ({level.title()} Level): Start with its core purpose — what problem does {topic} solve, "
                f"what inputs or preconditions does it need, and what guarantees does it produce?"
            ),
            "analogy": (
                f"Everyday analogy for {topic}: Picture an organized campus desk where requests follow clear rules so "
                f"work stays predictable, fair, and easy to inspect."
            ),
            "steps": (
                [
                    f"1. Define {topic} in one plain sentence.",
                    f"2. Identify the main parts/components inside {topic}.",
                    f"3. Walk through one small example from start to finish.",
                ]
                if level == "beginner"
                else [
                    f"1. Trace how {topic} behaves step by step on a realistic scenario.",
                    f"2. Check common edge cases and mistakes students make on exams.",
                    f"3. Compare {topic} with a closely related concept.",
                ]
            ),
            "why": f"{topic} matters because it creates a structured, reusable way to solve recurring academic and engineering problems.",
            "how": f"It works by combining clear definitions, well-defined rules, and predictable transitions from input to result.",
            "code": f"// Practice template for {topic}\n// 1. Setup inputs\n// 2. Apply core rule\n// 3. Verify output & edge cases",
            "checkpoint": {
                "prompt": f"Which habit builds the strongest understanding of {topic} at the {level} level?",
                "options": [
                    "Memorizing definitions without examples",
                    "Explaining it simply and solving one worked example",
                    "Skipping prerequisites to save time",
                    "Ignoring edge cases",
                ],
                "correct_index": 1,
                "explanation": "Explaining a concept in plain language and tracing a concrete example reveals real understanding and exposes gaps early.",
            },
        }
        diagram = {
            "nodes": ["Input / Problem", f"{topic} Core Rule", "Step-by-Step Process", "Verified Output"],
            "caption": f"Conceptual flow diagram for {topic}.",
        }

    # Adapt tone/detail slightly for teaching mode & speed
    mode_note = {
        "story": "Narrative mode: Read the real-world analogy first before the formal steps.",
        "visual": "Visual mode: Study the flow diagram below alongside each step.",
        "exam": "Exam-focused mode: Pay special attention to the Why/How box and checkpoint question.",
        "code": "Code-first mode: Trace the snippet line by line before memorizing terminology.",
    }.get(payload.mode.lower(), "Step-by-step mode: Follow each numbered micro-lesson in order.")

    return {
        "title": title,
        "level": level,
        "mode": payload.mode,
        "speed": payload.speed,
        "mode_note": mode_note,
        **content,
        "diagram": diagram,
        "lesson_notes": [
            f"Topic: {title} ({level.title()})",
            f"Core Idea: {content['summary'].replace('**', '')}",
            f"Why it matters: {content['why']}",
            f"How it works: {content['how']}",
            *[f"Step: {s}" for s in content["steps"]],
        ],
    }


def _sanitize_error(err: Exception) -> str:
    return re.sub(r"key=[^&\s'\"]+", "key=***", str(err))


def _call_gemini_professor(
    api_key: str,
    model_name: str,
    topic: str,
    question: str,
    history: List[Dict[str, str]],
) -> tuple[str, str]:
    system_instruction = (
        "You are AI Professor inside StudyPilot AI. Respond cleanly like ChatGPT:\n"
        "- Start with a crisp 1–2 sentence direct definition/answer.\n"
        "- Add 3–4 short bullet points (`- `) highlighting key terms wrapped in inline backticks (e.g., `extends`, `Animal`).\n"
        "- Include a clear, well-commented fenced code block (e.g., ```java ... ``` or ```python ... ```) whenever programming/technical concepts apply.\n"
        "- Finish with a short takeaway paragraph explaining the core intuition, plus one subtle note covering intermediate/advanced nuance (like overriding, edge cases, or trade-offs).\n"
        "- Keep formatting spotless and easy to scan."
        + (f"\nActive lesson context: {topic}." if topic else "")
    )
    contents = []
    for msg in history[-10:]:
        role = "user" if msg.get("role") == "user" else "model"
        contents.append({"role": role, "parts": [{"text": str(msg.get("content", ""))}]})
    contents.append({"role": "user", "parts": [{"text": question}]})

    body = {
        "system_instruction": {"parts": [{"text": system_instruction}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.55, "maxOutputTokens": 1400},
    }

    fallback_models = [model_name, "gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]
    tried = []
    last_err = None
    for candidate_model in fallback_models:
        if not candidate_model or candidate_model in tried:
            continue
        tried.append(candidate_model)
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{candidate_model}:generateContent"
        try:
            resp = httpx.post(url, params={"key": api_key}, json=body, timeout=12.0)
            resp.raise_for_status()
            data = resp.json()
            candidates = data.get("candidates") or []
            if not candidates:
                raise ValueError("Model returned no candidates.")
            parts = candidates[0].get("content", {}).get("parts") or []
            text = "\n".join(p.get("text", "") for p in parts if p.get("text")).strip()
            if text:
                return text, candidate_model
        except Exception as exc:
            last_err = exc
            continue
    raise last_err or ValueError("All Gemini models failed.")


@router.post("/doubt")
def clear_doubt(payload: DoubtRequest, _user: User = Depends(get_current_user)):
    q = payload.question.strip()
    low = q.lower()
    provider = (payload.provider or "auto").lower().strip()

    # Resolve API key & model from request (or backend .env if configured)
    key = (payload.api_key or "").strip()
    model = (payload.model_name or "").strip()
    if provider == "gemini_flash":
        key = key or os.getenv("GEMINI_FLASH_API_KEY", "").strip() or os.getenv("GEMINI_API_KEY", "").strip()
        model = model or os.getenv("GEMINI_FLASH_MODEL", "gemini-3.5-flash-lite").strip()
    elif provider == "gemini_aragon":
        key = key or os.getenv("GEMINI_ARAGON_API_KEY", "").strip() or os.getenv("GEMINI_API_KEY", "").strip()
        model = model or os.getenv("GEMINI_ARAGON_MODEL", "gemini-3-flash-preview").strip()
    elif provider == "auto" and not key:
        if os.getenv("GEMINI_FLASH_API_KEY"):
            provider = "gemini_flash"
            key = os.getenv("GEMINI_FLASH_API_KEY", "").strip()
            model = model or os.getenv("GEMINI_FLASH_MODEL", "gemini-3.5-flash-lite").strip()
        elif os.getenv("GEMINI_ARAGON_API_KEY"):
            provider = "gemini_aragon"
            key = os.getenv("GEMINI_ARAGON_API_KEY", "").strip()
            model = model or os.getenv("GEMINI_ARAGON_MODEL", "gemini-3-flash-preview").strip()

    # Try live Gemini call when a key is supplied and provider != local
    api_error = None
    if provider in {"gemini_flash", "gemini_aragon"} and key:
        try:
            reply_text, used_model = _call_gemini_professor(
                api_key=key,
                model_name=model or "gemini-3.5-flash-lite",
                topic=payload.topic,
                question=q,
                history=payload.history,
            )
            return {
                "misconception_detected": "misconception" in reply_text.lower()[:250],
                "myth": None,
                "answer": reply_text,
                "example": None,
                "follow_up": "Ask another follow-up doubt anytime!",
                "engine": f"{provider.replace('_', ' ').title()} ({used_model})",
                "live_llm": True,
            }
        except Exception as exc:
            api_error = _sanitize_error(exc)

    # Local structured Basic -> Intermediate -> Advanced fallback engine
    for m in MISCONCEPTIONS:
        if all(t in low for t in m["triggers"][:2]) or sum(1 for t in m["triggers"] if t in low) >= 2:
            ans = (
                f"MISCONCEPTION CHECK:\n{m['correction']}\n\n"
                f"BASIC LEVEL:\nThink of the core rule first without adding extra keywords or assumptions. {m['myth']} is a very common exam trap.\n\n"
                f"INTERMEDIATE LEVEL:\nHere is how it works in practice:\n{m['example']}\n\n"
                f"ADVANCED LEVEL:\nAlways double-check compiler/runtime rules, visibility modifiers, and edge cases rather than relying on shortcuts."
            )
            return {
                "misconception_detected": True,
                "myth": m["myth"],
                "answer": ans,
                "example": m["example"],
                "follow_up": "Want to try a quick checkpoint question to lock this in?",
                "engine": "Local Professor Engine" + (" (API fallback)" if api_error else ""),
                "api_error": api_error,
                "live_llm": False,
            }

    # Rich local ChatGPT-style fallback when offline / API temporarily busy
    kb = _pick_kb(q)
    if kb:
        b = kb["levels"]["beginner"]
        inter = kb["levels"]["intermediate"]
        adv = kb["levels"]["advanced"]
        ans = (
            f"{b['summary'].replace('**', '')}\n\n"
            f"- **Parent / Superclass:** holds shared properties and methods\n"
            f"- **Child / Subclass:** inherits features and adds specialized behavior\n"
            f"- **Key concept:** `{ 'extends' if 'java' in kb['title'].lower() else 'Coffman conditions' }`\n\n"
            f"```java\n{b['code']}\n```\n\n"
            f"**Intermediate:** {inter['summary'].replace('**', '')}\n\n"
            f"**Advanced:** {adv['summary'].replace('**', '')}"
        )
        return {
            "misconception_detected": False,
            "myth": None,
            "answer": ans,
            "example": None,
            "follow_up": "Ask a follow-up doubt anytime!",
            "engine": "Local Professor Engine" + (" (API fallback)" if api_error else ""),
            "api_error": api_error,
            "live_llm": False,
        }

    context_line = f" (Context: {payload.topic})" if payload.topic else ""
    hist_line = f" Building on your previous {len(payload.history)} message(s)." if payload.history else ""
    ans = (
        f"Here is a clear breakdown of \"{q}\"{context_line}.{hist_line}\n\n"
        f"- **Basic:** Start with the core problem it solves and explain it in one plain sentence.\n"
        f"- **Intermediate:** Trace the exact step-by-step mechanism and test one small example.\n"
        f"- **Advanced:** Check edge cases, performance trade-offs, and common exam traps.\n\n"
        f"Ask a follow-up like \"give me a code example\" or \"why does this happen?\" to go deeper."
    )
    return {
        "misconception_detected": False,
        "myth": None,
        "answer": ans,
        "example": None,
        "follow_up": "Ask a follow-up doubt anytime!",
        "engine": "Local Professor Engine" + (" (API fallback)" if api_error else ""),
        "api_error": api_error,
        "live_llm": False,
    }


@router.post("/debug")
def debug_code(payload: DebugRequest, _user: User = Depends(get_current_user)):
    code = payload.code
    lang = (payload.language or "java").lower().strip()
    err = (payload.error_message or "").strip()
    err_low = err.lower()

    # 1. Try live Gemini debugger first (from backend/.env)
    api_key = (
        os.getenv("GEMINI_FLASH_API_KEY", "").strip()
        or os.getenv("GEMINI_ARAGON_API_KEY", "").strip()
        or os.getenv("GEMINI_API_KEY", "").strip()
    )
    if api_key:
        prompt = (
            f"You are an expert {lang.upper()} debugging tutor. Carefully inspect the code below for ANY "
            f"syntax errors, typos (like `Systemout` instead of `System.out`), missing semicolons, unbalanced braces, "
            f"type mismatches, or logic bugs.\n\n"
            f"Code:\n```{lang}\n{code}\n```"
            + (f"\nError message: {err}" if err else "")
            + f"\n\nRespond cleanly with:\n- **Bug(s) Found:** exact line number and clear explanation\n- **How to Fix:** brief step\n- **Corrected Code:** a single fenced ```{lang} ... ``` block"
        )
        body = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.25, "maxOutputTokens": 1200},
        }
        models = [
            os.getenv("GEMINI_FLASH_MODEL", "gemini-3.5-flash-lite").strip(),
            "gemini-3.1-flash-lite",
        ]
        tried = []
        for model_name in models:
            if not model_name or model_name in tried:
                continue
            tried.append(model_name)
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
                resp = httpx.post(url, params={"key": api_key}, json=body, timeout=12.0)
                resp.raise_for_status()
                cands = resp.json().get("candidates") or []
                if cands:
                    parts = cands[0].get("content", {}).get("parts") or []
                    text = "\n".join(p.get("text", "") for p in parts if p.get("text")).strip()
                    if text:
                        return {
                            "language": lang,
                            "line_count": len([ln for ln in code.splitlines() if ln.strip()]),
                            "diagnosis": [],
                            "report": text,
                            "engine": f"Gemini ({model_name})",
                            "fix_tip": "Apply the corrected code above and test edge cases.",
                        }
            except Exception:
                continue

    # 2. Smart local static analyzer fallback
    hints: List[str] = []
    raw_lines = code.splitlines()

    if lang == "java":
        for idx, raw in enumerate(raw_lines, start=1):
            s = raw.strip()
            if re.search(r"\bSystemout\b|\bSystem\.outprintln\b|\bsystem\.out\b|\bSysout\b", s):
                hints.append(f"Line {idx}: Typo in print statement (`{s}`). Use `System.out.println(...)` with a dot between `System` and `out` and capital `S`.")
            if re.search(r"\bString\b", s) is None and re.search(r"\bstring\b", s):
                hints.append(f"Line {idx}: Java is case-sensitive — use `String` (capital S), not `string`.")
            if (
                s
                and not s.startswith("//")
                and not s.startswith("/*")
                and not s.startswith("*")
                and not s.startswith("@")
                and not s.endswith(("{", "}", ";", ":"))
                and not re.match(r"^(class|interface|if|else|for|while|try|catch|finally|public\s+class)\b", s)
            ):
                hints.append(f"Line {idx}: Possibly missing semicolon `;` at the end of `{s}`.")
        if re.search(r"abstract\s+class", code) and re.search(r"new\s+\w+\(", code):
            hints.append("You cannot directly instantiate an `abstract` class with `new`. Extend it with a concrete subclass first.")
        if re.search(r"\bvoid\s+\w+\s*\([^)]*\)\s*\{[^}]*\breturn\s+[^;]+;", code):
            hints.append("A `void` method cannot return a value. Change the return type or remove the returned value.")

    if lang == "python":
        for idx, raw in enumerate(raw_lines, start=1):
            s = raw.strip()
            if re.match(r"^(def|class|if|elif|else|for|while|try|except|finally)\b", s) and not s.endswith(":") and not s.startswith("#"):
                hints.append(f"Line {idx}: Missing colon `:` at the end of `{s}`.")
            if s.endswith(";") and not s.startswith("#"):
                hints.append(f"Line {idx}: Unnecessary semicolon `;` in Python on line {idx}.")

    # Universal structural checks
    if code.count("{") != code.count("}"):
        hints.append(f"Unbalanced curly braces: found {code.count('{')} `{{` and {code.count('}')} `}}`.")
    if code.count("(") != code.count(")"):
        hints.append(f"Unbalanced parentheses: found {code.count('(')} `(` and {code.count(')')} `)`.")
    if code.count("[") != code.count("]"):
        hints.append(f"Unbalanced square brackets: found {code.count('[')} `[` and {code.count(']')} `]`.")
    if re.search(r"if\s*\([^=]*[^=!<>]=[^=][^)]*\)", code):
        hints.append("Possible bug: single `=` inside an `if` condition assigns instead of comparing. Did you mean `==`?")
    if "nullpointerexception" in err_low or ("none" in err_low and "attributeerror" in err_low):
        hints.append("Null/None dereference detected. Check that variables are initialized before calling methods on them.")
    if "arrayindexoutofbound" in err_low or "indexerror" in err_low:
        hints.append("Index out of bounds. Remember valid indices run from `0` to `length - 1`.")
    if "syntaxerror" in err_low or "cannot find symbol" in err_low:
        hints.append("Compiler/syntax error detected — check spelling, capitalization, imports, dots, and semicolons.")

    if not hints:
        hints.append("No obvious common bug spotted! Try printing key variable values right before the failing line to trace the exact state.")

    return {
        "language": lang,
        "line_count": len([ln for ln in raw_lines if ln.strip()]),
        "diagnosis": hints,
        "report": "",
        "engine": "Local Static Analyzer",
        "fix_tip": "Fix one issue at a time, re-run with the smallest failing input, and verify boundary values (0, 1, empty, max).",
    }


@router.post("/checkpoint")
def grade_checkpoint(payload: CheckpointAnswerRequest, _user: User = Depends(get_current_user)):
    correct = int(payload.selected_index) == int(payload.correct_index)
    order = ["beginner", "intermediate", "advanced"]
    idx = order.index(payload.level) if payload.level in order else 0

    if correct:
        next_level = order[min(2, idx + 1)]
        next_speed = "fast" if idx >= 1 else "balanced"
        feedback = (
            f"Spot on! You demonstrated solid {payload.level} understanding. "
            + (f"Advancing you to **{next_level.title()}** level!" if next_level != payload.level else "You've mastered all 3 stages!")
        )
    else:
        next_level = order[max(0, idx - 1)]
        next_speed = "slow"
        feedback = (
            f"Good try — let's strengthen this idea before moving ahead. "
            f"Switching pace to **Slow & Gentle** at **{next_level.title()}** level so we lock in the foundation."
        )

    return {
        "is_correct": correct,
        "feedback": feedback,
        "explanation": payload.explanation,
        "recommended_level": next_level,
        "recommended_speed": next_speed,
    }
