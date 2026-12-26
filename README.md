# StudyPilot AI

**Your intelligent academic planning companion** — *Plan smarter. Study consistently. Understand your progress.*

StudyPilot AI converts a student's subjects, topics, exam/assignment deadlines, difficulty ratings, and daily available study hours into a realistic, **adaptive study timetable**. When a session is missed or a deadline changes, the Adaptive Study Planner recalculates priorities and redistributes remaining work **without exceeding the student's daily study limit**.

## Tech Stack

- **Frontend:** React + Vite + Tailwind CSS + Lucide Icons + Recharts
- **Backend:** Python + FastAPI + SQLAlchemy + JWT + bcrypt
- **Database:** SQLite (`backend/studypilot.db`, auto-created and seeded with fictional demo data)
- **Planning Engine:** Explainable weighted priority scoring:

$$
P = 0.40U + 0.25D + 0.20I + 0.15R
$$

Where each factor is normalized to `0–100`:
- `U` (Urgency, 40%): based on days remaining until the deadline
- `D` (Difficulty, 25%): High = 90, Medium = 60, Low = 30
- `I` (Importance, 20%): student importance rating (1–5 mapped to 20–100)
- `R` (Revision Need, 15%): increases when confidence is low, revision is flagged, or a session is missed

> These weights are initial design choices that can be tested and tuned — not a trained ML model.

## Running Locally

### 1. Backend (FastAPI)

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Interactive Swagger API docs: `http://localhost:8000/docs`

### 2. Frontend (React + Vite)

In a second terminal:

```powershell
cd frontend
npm.cmd run dev
```

Open `http://localhost:5173`.

## Demo Account (Fictional)

Click **Try Demo Student** on the login page, or sign in with:
- **Email:** `demo@studypilot.ai`
- **Password:** `StudyPilot123!`

Includes sample **Java**, **Mathematics**, and **Computer Networks** subjects, deadlines, completed sessions, and an initial 7-day adaptive timetable.

## Core API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Register a student |
| `POST` | `/api/auth/login` | Sign in and receive JWT |
| `GET` | `/api/subjects` | List subjects and topics |
| `POST` | `/api/subjects` | Add a subject |
| `POST` | `/api/topics` | Add a topic |
| `GET` | `/api/tasks` | List tasks sorted by priority |
| `POST` | `/api/tasks` | Create a task (auto-scored) |
| `POST` | `/api/planner/generate` | Generate adaptive timetable |
| `POST` | `/api/planner/reschedule` | Adaptively adjust after a missed session |
| `PATCH` | `/api/sessions/{id}/complete` | Complete/reopen session with confidence feedback |
| `GET` | `/api/analytics/weekly` | Weekly progress report & revision suggestions |
| `POST` | `/api/assistant/chat` | Local rule-based study guidance assistant |
