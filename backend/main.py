import os
import json
import requests as http_requests
from typing import Any
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import anthropic
from dotenv import load_dotenv

load_dotenv()

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
MODEL = "claude-sonnet-4-6"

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
    resp = client.messages.create(
        model=MODEL,
        max_tokens=max_tokens,
        system=system,
        messages=messages,
    )
    return resp.content[0].text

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
