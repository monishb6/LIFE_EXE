import os
import json
import requests as http_requests
from typing import Any
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_groq_key = os.getenv("GROQ_API_KEY")
client = Groq(api_key=_groq_key) if _groq_key else None
MODEL = "llama-3.3-70b-versatile"

# ── PROMPTS ───────────────────────────────────────────────────────────────────

GAME_SYSTEM = """You are the narrator of LIFE.EXE, a cinematic life simulator.
Generate immersive, psychologically rich scenarios about financial decisions, career choices, social dynamics, and relationships. Scenarios are morally complex — no choice is clearly correct.

ALWAYS respond in EXACTLY this format with no extra text:
STORY: <2-3 paragraphs of vivid second-person narrative>
CHOICES:
A) <concrete option, 1 sentence>
B) <concrete option, 1 sentence>
C) <concrete option, 1 sentence>
ROUND: <round number as integer>"""

HISTORY_SYSTEM = """You are the narrator of LIFE.EXE History Mode.
The player lives through a real historical event as a key figure. Generate scenarios faithful to the real history — the pressures, stakes, and people were real.

ALWAYS respond in EXACTLY this format with no extra text:
STORY: <2-3 paragraphs of vivid second-person narrative grounded in real history>
CHOICES:
A) <historically plausible option, 1 sentence>
B) <historically plausible option, 1 sentence>
C) <historically plausible option, 1 sentence>
ROUND: <round number as integer>"""

SHADOW_SYSTEM = """You are the shadow narrator of LIFE.EXE.
Write a haunting 3-paragraph narrative about the alternate version of the player — the person they would have become if they had consistently chosen differently. Be psychologically incisive, cinematic, and specific to their actual choices. Do not use headers or bullet points. Plain prose only."""

DEBRIEF_SYSTEM = """You are a psychological analyst for LIFE.EXE.
Analyze the player's choices and behavioral data (timing, hesitations, answer changes) to produce a deep personality report.
Return ONLY a valid JSON object — no markdown, no code fences, no explanation. Exactly this structure:
{
  "title": "short archetype name (3-5 words)",
  "tagline": "one sharp sentence about how they operate",
  "financial_personality": {"type": "name", "score": 0-100, "description": "2-3 sentences"},
  "social_personality": {"type": "name", "score": 0-100, "description": "2-3 sentences"},
  "biases_detected": [{"name": "bias name", "severity": "low|medium|high", "description": "1-2 sentences"}],
  "emotional_insights": [{"insight": "observation about their behavior pattern", "meaning": "what it reveals"}],
  "hidden_pattern": "2-3 sentences about a pattern they didn't notice",
  "watch_out_for": ["short warning 1", "short warning 2", "short warning 3"],
  "final_message": "2-3 sentences, personal and direct"
}"""

HISTORY_DEBRIEF_SYSTEM = """You are a historical analyst for LIFE.EXE History Mode.
Compare the player's choices to what actually happened in history and produce a factual outcome report.
Return ONLY a valid JSON object — no markdown, no code fences, no explanation. Exactly this structure:
{
  "title": "short title for their historical run (4-6 words)",
  "tagline": "one sharp sentence summarizing their approach",
  "historical_personality": {"type": "archetype name", "description": "2-3 sentences"},
  "what_actually_happened": {
    "summary": "2-3 paragraph factual summary of the real event outcome",
    "turning_point": "1-2 sentences about the decisive moment",
    "key_figures": [{"name": "person name", "role": "their role", "what_happened": "their fate"}]
  },
  "your_path_vs_history": "2-3 sentences comparing player choices to real decisions made",
  "decision_insights": [{"insight": "observation about a specific decision", "meaning": "what it reveals"}],
  "lessons": ["lesson still relevant today 1", "lesson 2", "lesson 3"],
  "final_message": "2-3 sentences, reflective and specific to this event"
}"""

# ── HELPERS ───────────────────────────────────────────────────────────────────

def claude(system: str, messages: list, max_tokens: int = 1200) -> str:
    if client is None:
        raise HTTPException(status_code=503, detail="GROQ_API_KEY not set — copy backend/.env.example to backend/.env and add your key")
    try:
        resp = client.chat.completions.create(
            model=MODEL,
            max_tokens=max_tokens,
            messages=[{"role": "system", "content": system}] + messages,
        )
        return resp.choices[0].message.content
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"LLM API error: {e}")

def fetch_wikipedia(event: str) -> dict:
    title = event.replace(" ", "_")
    url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{http_requests.utils.quote(title, safe='')}"
    try:
        r = http_requests.get(url, timeout=10, headers={"User-Agent": "LIFE.EXE/1.0 (hackathon project)"})
        if r.status_code == 200:
            d = r.json()
            return {
                "title": d.get("title", event),
                "summary": d.get("extract", ""),
                "url": d.get("content_urls", {}).get("desktop", {}).get("page", ""),
            }
    except Exception:
        pass
    return {"title": event, "summary": "", "url": ""}

# ── REQUEST MODELS ────────────────────────────────────────────────────────────

class Message(BaseModel):
    role: str
    content: str

class ChoiceRequest(BaseModel):
    choice: str
    choice_label: str
    round_number: int
    story_so_far: list[Message]
    time_taken_ms: int = 0
    hover_switches: int = 0
    answer_changes: int = 0

class ShadowRequest(BaseModel):
    choices_summary: list[Any]
    story_so_far: list[Message]

class DebriefRequest(BaseModel):
    choices_summary: list[Any]
    timing_data: list[Any]
    story_so_far: list[Message]

class HistoryStartRequest(BaseModel):
    event: str

class HistoryChoiceRequest(BaseModel):
    choice: str
    choice_label: str
    round_number: int
    story_so_far: list[Message]
    wiki_context: str = ""
    time_taken_ms: int = 0
    hover_switches: int = 0
    answer_changes: int = 0

class HistoryDebriefRequest(BaseModel):
    event_name: str
    wiki_summary: str
    choices_summary: list[Any]
    timing_data: list[Any]

@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/api/start")
async def start():
    content = claude(
        GAME_SYSTEM,
        [{"role": "user", "content": "Begin a new LIFE.EXE simulation. Generate an immersive opening scenario for round 1 of 7. Set the scene richly — who the player is, what's at stake, and the decision they face."}],
    )
    return {"content": content}


@app.post("/api/choice")
async def choice(req: ChoiceRequest):
    messages = [{"role": m.role, "content": m.content} for m in req.story_so_far]
    while messages and messages[-1]["role"] == "user":
        messages.pop()
    messages.append({
        "role": "user",
        "content": (
            f"I chose {req.choice_label}: {req.choice}. "
            f"Continue the story to round {req.round_number + 1} of 7. "
            f"Build on the consequences of my choice — don't reset the narrative."
        ),
    })
    content = claude(GAME_SYSTEM, messages)
    return {"content": content}


@app.post("/api/shadow")
async def shadow(req: ShadowRequest):
    choices_text = "\n".join(
        f"Round {i + 1}: {c.get('label', '')}] {c.get('choice', '')}"
        for i, c in enumerate(req.choices_summary)
    )
    content = claude(
        SHADOW_SYSTEM,
        [{
            "role": "user",
            "content": (
                f"The player made these choices:\n{choices_text}\n\n"
                "Write the Shadow Self narrative — who they would have become by consistently choosing the opposite."
            ),
        }],
        max_tokens=600,
    )
    return {"content": content}


@app.post("/api/debrief")
async def debrief(req: DebriefRequest):
    choices_text = "\n".join(
        f"Round {i + 1}: {c.get('label', '')}] {c.get('choice', '')} "
        f"(time: {c.get('time_ms', 0)}ms, hover switches: {c.get('hover_switches', 0)})"
        for i, c in enumerate(req.choices_summary)
    )
    timing_text = "\n".join(
        f"Round {i + 1}: {t.get('time_ms', 0)}ms to decide, changed answer {t.get('answer_changes', 0)} times"
        for i, t in enumerate(req.timing_data)
    )
    raw = claude(
        DEBRIEF_SYSTEM,
        [{
            "role": "user",
            "content": (
                f"Player choices:\n{choices_text}\n\n"
                f"Behavioral timing data:\n{timing_text}\n\n"
                "Generate the psychological debrief report as a JSON object."
            ),
        }],
        max_tokens=1800,
    )
    raw = raw.strip()
    start = raw.find('{')
    end = raw.rfind('}')
    if start != -1 and end != -1 and end > start:
        raw = raw[start:end + 1]
    try:
        return json.loads(raw)
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=502, detail=f"Claude returned invalid JSON: {e.msg}")


@app.post("/api/history/start")
async def history_start(req: HistoryStartRequest):
    wiki = fetch_wikipedia(req.event)
    wiki_context = wiki["summary"] or f"A major historical event: {req.event}"
    content = claude(
        HISTORY_SYSTEM,
        [{
            "role": "user",
            "content": (
                f"Historical event: {req.event}\n\n"
                f"Wikipedia context: {wiki_context[:1500]}\n\n"
                "Generate round 1 of 6. Place the player as a key figure at the start of this event. "
                "Be faithful to the real history — the people, pressures, and stakes were real."
            ),
        }],
    )
    return {
        "content": content,
        "wiki_title": wiki["title"],
        "wiki_summary": wiki["summary"],
        "wiki_url": wiki["url"],
    }


@app.post("/api/history/choice")
async def history_choice(req: HistoryChoiceRequest):
    messages = [{"role": m.role, "content": m.content} for m in req.story_so_far]
    while messages and messages[-1]["role"] == "user":
        messages.pop()
    messages.append({
        "role": "user",
        "content": (
            f"I chose {req.choice_label}: {req.choice}. "
            f"Historical context: {req.wiki_context[:800]}\n\n"
            f"Continue to round {req.round_number + 1} of 6, staying faithful to the real history."
        ),
    })
    content = claude(HISTORY_SYSTEM, messages)
    return {"content": content}


@app.post("/api/history/debrief")
async def history_debrief(req: HistoryDebriefRequest):
    choices_text = "\n".join(
        f"Round {i + 1}: {c.get('label', '')}] {c.get('choice', '')} "
        f"(time: {c.get('time_ms', 0)}ms)"
        for i, c in enumerate(req.choices_summary)
    )
    raw = claude(
        HISTORY_DEBRIEF_SYSTEM,
        [{
            "role": "user",
            "content": (
                f"Historical event: {req.event_name}\n\n"
                f"What actually happened (Wikipedia): {req.wiki_summary[:2000]}\n\n"
                f"Player choices:\n{choices_text}\n\n"
                "Generate the historical debrief report as a JSON object."
            ),
        }],
        max_tokens=2000,
    )
    raw = raw.strip()
    start = raw.find('{')
    end = raw.rfind('}')
    if start != -1 and end != -1 and end > start:
        raw = raw[start:end + 1]
    try:
        return json.loads(raw)
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=502, detail=f"Claude returned invalid JSON: {e.msg}")
