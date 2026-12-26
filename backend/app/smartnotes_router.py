import html
import os
import re
from typing import Any, Dict, List, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .database import get_db
from .models import SmartNote, Subject, User
from .security import get_current_user

router = APIRouter(prefix="/api/v1/smartnotes", tags=["smartnotes"])


class SmartNoteGenerateRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=200)
    note_type: str = Field(default="short")  # short | complete | summary
    subject_id: Optional[int] = None
    source_text: str = Field(default="", max_length=6000)
    provider: str = Field(default="auto")  # auto | local


def _sanitize_error(err: Exception) -> str:
    return re.sub(r"key=[^&\s'\"]+", "key=***", str(err))


def _call_gemini_notes(topic: str, note_type: str, source_text: str) -> tuple[str, str]:
    api_key = (
        os.getenv("GEMINI_FLASH_API_KEY", "").strip()
        or os.getenv("GEMINI_ARAGON_API_KEY", "").strip()
        or os.getenv("GEMINI_API_KEY", "").strip()
    )
    if not api_key:
        raise ValueError("No Gemini API key configured.")

    style_prompts = {
        "short": (
            "Write clear, detailed yet scannable SHORT NOTES for exam revision. Include:\n"
            "### 1. Definition & Core Idea (2–3 crisp sentences)\n"
            "### 2. Key Concepts & Rules (6–8 detailed bullet points with inline backticks for keywords)\n"
            "### 3. Quick Example (a small worked or code example with comments)\n"
            "### 4. Step-by-Step Recap (numbered steps)\n"
            "### 5. Common Mistakes to Avoid (3 bullets)\n"
            "### 6. Quick Memory Cue"
        ),
        "complete": (
            "Write VERY DEEP, comprehensive, textbook-quality COMPLETE NOTES explaining the topic thoroughly "
            "from beginner to advanced, step by step. Do NOT skip foundational details. Use these exact sections:\n"
            "### 1. Introduction & Why This Topic Matters\n"
            "### 2. Prerequisites & Foundational Concepts\n"
            "### 3. Formal Definition & Terminology (wrap key terms in inline backticks)\n"
            "### 4. Detailed Step-by-Step Explanation (walk through every stage carefully)\n"
            "### 5. Real-World Analogy\n"
            "### 6. Complete Worked / Code Examples (include well-commented fenced code blocks if programming applies, plus trace the output step by step)\n"
            "### 7. Types, Variants & Internal Working\n"
            "### 8. Advantages, Limitations & Trade-Offs\n"
            "### 9. Common Exam Traps & Misconceptions\n"
            "### 10. Practice Questions (5 questions with concise answers)\n"
            "Be thorough, crystal clear, and structured."
        ),
        "summary": (
            "Write thorough, high-retention SUMMARY NOTES designed for fast mastery:\n"
            "### Core Takeaway (3–4 clear sentences)\n"
            "### Essential Step-by-Step Points (6–8 bullet points with inline backticks)\n"
            "### Key Example at a Glance\n"
            "### Must-Remember Exam Facts & Memory Tip"
        ),
    }

    prompt = (
        f"You are an expert university professor. Create {note_type.upper()} NOTES for the topic: {topic}.\n"
        f"{style_prompts.get(note_type, style_prompts['complete'])}"
    )
    if source_text.strip():
        prompt += f"\n\nBase and expand the notes thoroughly using this source material:\n{source_text.strip()[:5000]}"

    body = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.45, "maxOutputTokens": 3500},
    }

    models = [
        os.getenv("GEMINI_FLASH_MODEL", "gemini-3.5-flash-lite").strip(),
        "gemini-3.1-flash-lite",
        "gemini-3.5-flash-lite",
    ]
    tried = []
    last_err = None
    for model_name in models:
        if not model_name or model_name in tried:
            continue
        tried.append(model_name)
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
        try:
            resp = httpx.post(url, params={"key": api_key}, json=body, timeout=22.0)
            resp.raise_for_status()
            data = resp.json()
            candidates = data.get("candidates") or []
            if not candidates:
                raise ValueError("Model returned no candidates.")
            parts = candidates[0].get("content", {}).get("parts") or []
            text = "\n".join(p.get("text", "") for p in parts if p.get("text")).strip()
            if text:
                return text, f"Gemini ({model_name})"
        except Exception as exc:
            last_err = exc
            continue
    raise last_err or ValueError("Gemini API unavailable.")


def _local_notes_fallback(topic: str, note_type: str, source_text: str) -> str:
    sentences = [s.strip() for s in re.split(r"[.!?\n]+", source_text) if len(s.strip()) >= 8]

    if note_type == "complete":
        extra = "\n".join(f"- {s}" for s in sentences[:6]) if sentences else (
            f"- Understand what problem `{topic}` solves and where it applies.\n"
            f"- Map out each core component, input, rule, and output.\n"
            f"- Practice tracing one worked example step by step."
        )
        return (
            f"### Definition & Purpose\n"
            f"**{topic}** is a foundational concept that provides a structured way to model, analyze, or solve recurring problems in this subject.\n\n"
            f"### Core Concepts\n"
            f"{extra}\n\n"
            f"### Step-by-Step Mechanism\n"
            f"- Start with the required preconditions and inputs.\n"
            f"- Apply the primary rule or transformation for `{topic}`.\n"
            f"- Verify the resulting output and inspect boundary/edge cases.\n\n"
            f"### Advantages & Limitations\n"
            f"- **Advantages:** Predictable structure, reusable mental model, and high relevance in exams and real systems.\n"
            f"- **Limitations:** Requires watching out for assumptions, special cases, and performance trade-offs.\n\n"
            f"### Common Exam Traps\n"
            f"- Memorizing definitions without tracing a concrete example.\n"
            f"- Mixing up `{topic}` with closely related terms."
        )

    if note_type == "summary":
        bullets = "\n".join(f"- {s}" for s in sentences[:4]) if sentences else (
            f"- Core idea: why `{topic}` exists and what problem it solves.\n"
            f"- Key mechanism: how inputs become outputs.\n"
            f"- Exam focus: memorize one concrete example and one common pitfall."
        )
        return (
            f"**{topic}** boils down to understanding its core purpose, how its main rule works, and the edge cases where it behaves differently.\n\n"
            f"{bullets}\n\n"
            f"**Quick Memory Cue:** Explain `{topic}` in one plain sentence as if teaching a friend before looking back at your textbook."
        )

    # short notes
    bullets = "\n".join(f"- {s}" for s in sentences[:5]) if sentences else (
        f"- **Definition:** Core purpose of `{topic}` in one line.\n"
        f"- **Key Parts:** Inputs, main rule/process, and final output.\n"
        f"- **When to Use:** Identify the exact problem signal in exam questions.\n"
        f"- **Watch Out:** Double-check edge cases and exceptions.\n"
        f"- **Quick Check:** Work through 1 small example from memory."
    )
    return f"### Short Notes: {topic}\n{bullets}"


@router.get("")
def list_smart_notes(
    note_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(SmartNote).filter(SmartNote.user_id == current_user.id)
    if note_type and note_type in {"short", "complete", "summary"}:
        q = q.filter(SmartNote.note_type == note_type)
    rows = q.order_by(SmartNote.created_at.desc()).all()
    subj_map = {s.id: (s.subject_name, s.color) for s in db.query(Subject).filter(Subject.user_id == current_user.id).all()}

    return [
        {
            "id": r.id,
            "topic": r.topic,
            "note_type": r.note_type,
            "content": r.content,
            "engine": r.engine,
            "subject_id": r.subject_id,
            "subject_name": subj_map.get(r.subject_id, ("General", "#5145D8"))[0],
            "subject_color": subj_map.get(r.subject_id, ("General", "#5145D8"))[1],
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.post("/generate")
def generate_smart_note(
    payload: SmartNoteGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    topic = payload.topic.strip()
    note_type = payload.note_type.lower().strip()
    if note_type not in {"short", "complete", "summary"}:
        note_type = "short"

    if payload.subject_id is not None:
        subj = db.query(Subject).filter(Subject.id == payload.subject_id, Subject.user_id == current_user.id).first()
        if not subj:
            raise HTTPException(status_code=404, detail="Subject not found.")

    engine = "Local SmartNotes Engine"
    api_error = None
    content = ""

    if payload.provider != "local":
        try:
            content, engine = _call_gemini_notes(topic, note_type, payload.source_text)
        except Exception as exc:
            api_error = _sanitize_error(exc)
            engine = "Local SmartNotes Engine (API fallback)"

    if not content:
        content = _local_notes_fallback(topic, note_type, payload.source_text)

    note = SmartNote(
        user_id=current_user.id,
        subject_id=payload.subject_id,
        topic=topic,
        note_type=note_type,
        content=content,
        engine=engine,
    )
    db.add(note)
    db.commit()
    db.refresh(note)

    subj_name, subj_color = ("General", "#5145D8")
    if note.subject_id:
        s = db.query(Subject).filter(Subject.id == note.subject_id).first()
        if s:
            subj_name, subj_color = s.subject_name, s.color

    return {
        "id": note.id,
        "topic": note.topic,
        "note_type": note.note_type,
        "content": note.content,
        "engine": note.engine,
        "subject_id": note.subject_id,
        "subject_name": subj_name,
        "subject_color": subj_color,
        "api_error": api_error,
        "created_at": note.created_at.isoformat() if note.created_at else None,
    }


@router.delete("/{note_id}")
def delete_smart_note(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = db.query(SmartNote).filter(SmartNote.id == note_id, SmartNote.user_id == current_user.id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found.")
    db.delete(note)
    db.commit()
    return {"deleted": True}


def _markdown_to_pdf_html(topic: str, note_type: str, content: str, engine: str) -> str:
    def fmt_inline(text: str) -> str:
        esc = html.escape(text)
        esc = re.sub(r"`([^`]+)`", r"<code>\1</code>", esc)
        esc = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", esc)
        esc = re.sub(r"\*([^*]+)\*", r"<i>\1</i>", esc)
        return esc

    body_parts: List[str] = []
    # Split fenced code blocks
    segments = re.split(r"(```[\s\S]*?```)", content)
    for seg in segments:
        if seg.startswith("```") and seg.endswith("```"):
            inner = seg[3:-3]
            lines = inner.splitlines()
            if lines and re.match(r"^[a-zA-Z0-9_+-]+$", lines[0].strip()):
                lines = lines[1:]
            code_esc = html.escape("\n".join(lines))
            body_parts.append(f'<pre class="code">{code_esc}</pre>')
            continue

        in_list = False
        for raw in seg.splitlines():
            ln = raw.strip()
            if not ln:
                if in_list:
                    body_parts.append("</ul>")
                    in_list = False
                continue
            if re.match(r"^#{1,6}\s+", ln):
                if in_list:
                    body_parts.append("</ul>")
                    in_list = False
                title = re.sub(r"^#{1,6}\s+", "", ln)
                body_parts.append(f"<h3>{fmt_inline(title)}</h3>")
            elif re.match(r"^[-*•]\s+", ln):
                if not in_list:
                    body_parts.append("<ul>")
                    in_list = True
                item = re.sub(r"^[-*•]\s+", "", ln)
                body_parts.append(f"<li>{fmt_inline(item)}</li>")
            else:
                if in_list:
                    body_parts.append("</ul>")
                    in_list = False
                body_parts.append(f"<p>{fmt_inline(ln)}</p>")
        if in_list:
            body_parts.append("</ul>")

    note_label = f"{note_type.title()} Notes"
    return f"""
    <html>
    <head>
      <style>
        body {{ font-family: sans-serif; color: #172033; font-size: 10.5pt; line-height: 1.5; }}
        .brand {{ color: #5145D8; font-size: 9pt; font-weight: bold; letter-spacing: 0.6px; margin-bottom: 4px; }}
        h1 {{ font-size: 19pt; color: #172033; margin: 2px 0 4px 0; }}
        .meta {{ font-size: 8.5pt; color: #64748B; border-bottom: 1.5px solid #5145D8; padding-bottom: 8px; margin-bottom: 14px; }}
        h3 {{ font-size: 12pt; color: #5145D8; margin: 14px 0 5px 0; }}
        p {{ margin: 5px 0; }}
        ul {{ margin: 5px 0 8px 18px; padding: 0; }}
        li {{ margin: 4px 0; }}
        code {{ background-color: #EEF2FF; color: #3730A3; font-family: monospace; font-size: 9.5pt; padding: 1px 4px; }}
        pre.code {{ background-color: #1A1B24; color: #F1F5F9; font-family: monospace; font-size: 8.5pt; padding: 10px; margin: 10px 0; white-space: pre-wrap; }}
      </style>
    </head>
    <body>
      <div class="brand">STUDYPILOT AI &bull; SMARTNOTES</div>
      <h1>{html.escape(topic)}</h1>
      <div class="meta">{html.escape(note_label)} &bull; Generated by {html.escape(engine)}</div>
      {''.join(body_parts)}
    </body>
    </html>
    """


@router.get("/{note_id}/pdf")
def download_smart_note_pdf(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = db.query(SmartNote).filter(SmartNote.id == note_id, SmartNote.user_id == current_user.id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found.")

    import io
    import pymupdf

    html_doc = _markdown_to_pdf_html(note.topic, note.note_type, note.content, note.engine)
    mediabox = pymupdf.paper_rect("a4")
    where = mediabox + (42, 42, -42, -42)
    buf = io.BytesIO()
    writer = pymupdf.DocumentWriter(buf)
    story = pymupdf.Story(html=html_doc)
    more = 1
    while more:
        device = writer.begin_page(mediabox)
        more, _ = story.place(where)
        story.draw(device)
        writer.end_page()
    writer.close()

    safe_name = re.sub(r"[^a-z0-9]+", "-", note.topic.lower()).strip("-") or "smartnote"
    filename = f"{safe_name}-{note.note_type}-notes.pdf"
    return Response(
        content=buf.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/{note_id}/docx")
def download_smart_note_docx(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = db.query(SmartNote).filter(SmartNote.id == note_id, SmartNote.user_id == current_user.id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found.")

    import io
    from docx import Document
    from docx.shared import Pt, RGBColor

    doc = Document()

    brand = doc.add_paragraph()
    b_run = brand.add_run("STUDYPILOT AI  •  SMARTNOTES")
    b_run.bold = True
    b_run.font.size = Pt(9)
    b_run.font.color.rgb = RGBColor(0x51, 0x45, 0xD8)

    heading = doc.add_heading(note.topic, level=0)
    for run in heading.runs:
        run.font.color.rgb = RGBColor(0x17, 0x20, 0x33)

    meta = doc.add_paragraph()
    m_run = meta.add_run(f"{note.note_type.title()} Notes  •  Generated by {note.engine}")
    m_run.italic = True
    m_run.font.size = Pt(9.5)
    m_run.font.color.rgb = RGBColor(0x64, 0x74, 0x8B)

    def add_rich_runs(paragraph, text: str):
        parts = re.split(r"(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)", text)
        for p in parts:
            if not p:
                continue
            if p.startswith("`") and p.endswith("`"):
                r = paragraph.add_run(p[1:-1])
                r.font.name = "Consolas"
                r.font.size = Pt(9.5)
                r.font.color.rgb = RGBColor(0x37, 0x30, 0xA3)
            elif p.startswith("**") and p.endswith("**"):
                r = paragraph.add_run(p[2:-2])
                r.bold = True
            elif p.startswith("*") and p.endswith("*"):
                r = paragraph.add_run(p[1:-1])
                r.italic = True
            else:
                paragraph.add_run(p)

    segments = re.split(r"(```[\s\S]*?```)", note.content)
    for seg in segments:
        if seg.startswith("```") and seg.endswith("```"):
            inner = seg[3:-3]
            lines = inner.splitlines()
            if lines and re.match(r"^[a-zA-Z0-9_+-]+$", lines[0].strip()):
                lines = lines[1:]
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Pt(14)
            r = p.add_run("\n".join(lines))
            r.font.name = "Consolas"
            r.font.size = Pt(8.5)
            r.font.color.rgb = RGBColor(0x1E, 0x29, 0x3B)
            continue

        for raw in seg.splitlines():
            ln = raw.strip()
            if not ln:
                continue
            if re.match(r"^#{1,6}\s+", ln):
                title = re.sub(r"^#{1,6}\s+", "", ln)
                h = doc.add_heading(title, level=2)
                for run in h.runs:
                    run.font.color.rgb = RGBColor(0x51, 0x45, 0xD8)
            elif re.match(r"^[-*•]\s+", ln):
                item_text = re.sub(r"^[-*•]\s+", "", ln)
                p = doc.add_paragraph(style="List Bullet")
                add_rich_runs(p, item_text)
            elif re.match(r"^\d+[\.)]\s+", ln):
                p = doc.add_paragraph()
                add_rich_runs(p, ln)
            else:
                p = doc.add_paragraph()
                add_rich_runs(p, ln)

    buf = io.BytesIO()
    doc.save(buf)
    safe_name = re.sub(r"[^a-z0-9]+", "-", note.topic.lower()).strip("-") or "smartnote"
    filename = f"{safe_name}-{note.note_type}-notes.docx"
    return Response(
        content=buf.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
