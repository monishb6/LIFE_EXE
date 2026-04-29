# LIFE.EXE Backend Implementation & Playwright Testing

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the FastAPI backend (7 endpoints, Claude-powered), fix 3 bugs in App.js, and add a Playwright test suite with mocked API responses.

**Architecture:** Single stateless `backend/main.py` with all endpoints inline — no sessions, no database. Frontend sends full context on every call. Playwright tests mock all `/api/**` routes so no live backend is needed.

**Tech Stack:** Python/FastAPI/Anthropic SDK/python-dotenv/requests | React (CRA) | Playwright (`@playwright/test`)

---

## File Map

| Action | Path | Responsibility |
|---|---|---|
| Create | `backend/main.py` | All 7 FastAPI endpoints + Claude prompts |
| Create | `backend/requirements.txt` | Python deps |
| Create | `backend/.env.example` | API key template |
| Modify | `frontend/src/App.js` | 3 bug fixes |
| Create | `package.json` (root) | Playwright devDependency |
| Create | `playwright.config.js` (root) | Playwright config pointing at localhost:3000 |
| Create | `frontend/tests/helpers.js` | Mock response factories shared across tests |
| Create | `frontend/tests/life_mode.spec.js` | Life Mode flow tests |
| Create | `frontend/tests/history_mode.spec.js` | History Mode flow tests |
| Create | `frontend/tests/interactions.spec.js` | Keyboard, skip, restart tests |

---

## Task 1: Backend scaffold

**Files:**
- Create: `backend/requirements.txt`
- Create: `backend/.env.example`
- Create: `backend/main.py` (scaffold — health check only)

- [ ] **Step 1: Create `backend/requirements.txt`**

```
fastapi
uvicorn[standard]
anthropic
python-dotenv
requests
```

- [ ] **Step 2: Create `backend/.env.example`**

```
ANTHROPIC_API_KEY=sk-ant-...
```

- [ ] **Step 3: Create `backend/main.py` with scaffold**

```python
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

@app.get("/health")
def health():
    return {"status": "ok"}
```

- [ ] **Step 4: Install dependencies and verify server starts**

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
# Add your ANTHROPIC_API_KEY to .env
uvicorn main:app --reload --port 8000
```

Expected: `Application startup complete.`

- [ ] **Step 5: Verify health check**

```bash
curl http://localhost:8000/health
```

Expected: `{"status":"ok"}`

- [ ] **Step 6: Commit**

```bash
git add backend/
git commit -m "feat: add backend scaffold with health check"
```

---

## Task 2: Shared prompt constants + helper

**Files:**
- Modify: `backend/main.py` — add system prompts and `claude()` helper

- [ ] **Step 1: Add Pydantic models and helper to `main.py` after the imports block**

Add this after the `MODEL = ...` line:

```python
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
    url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{http_requests.utils.quote(title)}"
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
```

- [ ] **Step 2: Verify server still starts**

```bash
uvicorn main:app --reload --port 8000
```

Expected: `Application startup complete.` with no import errors.

- [ ] **Step 3: Commit**

```bash
git add backend/main.py
git commit -m "feat: add prompts, request models, and helpers"
```

---

## Task 3: Life Mode endpoints `/api/start` and `/api/choice`

**Files:**
- Modify: `backend/main.py` — add two endpoints

- [ ] **Step 1: Add `/api/start` and `/api/choice` after the health check endpoint**

```python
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
```

- [ ] **Step 2: Test `/api/start` manually**

```bash
curl -s -X POST http://localhost:8000/api/start \
  -H "Content-Type: application/json" \
  -d '{}' | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['content'][:200])"
```

Expected: Text beginning with `STORY:` followed by narrative content.

- [ ] **Step 3: Test `/api/choice` manually**

```bash
curl -s -X POST http://localhost:8000/api/choice \
  -H "Content-Type: application/json" \
  -d '{
    "choice": "Take the safe path",
    "choice_label": "A",
    "round_number": 1,
    "story_so_far": [{"role": "assistant", "content": "STORY: You are at a crossroads.\nCHOICES:\nA) Take the safe path\nB) Risk it all\nC) Ask for advice\nROUND: 1"}]
  }' | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['content'][:200])"
```

Expected: Text beginning with `STORY:` and containing `ROUND: 2`.

- [ ] **Step 4: Commit**

```bash
git add backend/main.py
git commit -m "feat: add /api/start and /api/choice endpoints"
```

---

## Task 4: Life Mode `/api/shadow`

**Files:**
- Modify: `backend/main.py`

- [ ] **Step 1: Add `/api/shadow` endpoint**

```python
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
```

- [ ] **Step 2: Test `/api/shadow` manually**

```bash
curl -s -X POST http://localhost:8000/api/shadow \
  -H "Content-Type: application/json" \
  -d '{
    "choices_summary": [
      {"label": "A", "choice": "Take the safe path", "time_ms": 4200, "hover_switches": 2},
      {"label": "B", "choice": "Invest in the startup", "time_ms": 8100, "hover_switches": 5},
      {"label": "A", "choice": "Stay loyal to your employer", "time_ms": 3000, "hover_switches": 1},
      {"label": "C", "choice": "Ask a mentor for advice", "time_ms": 6500, "hover_switches": 3}
    ],
    "story_so_far": []
  }' | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['content'][:300])"
```

Expected: 3 paragraphs of plain prose, no headers or bullets, no `STORY:` prefix.

- [ ] **Step 3: Commit**

```bash
git add backend/main.py
git commit -m "feat: add /api/shadow endpoint"
```

---

## Task 5: Life Mode `/api/debrief`

**Files:**
- Modify: `backend/main.py`

- [ ] **Step 1: Add `/api/debrief` endpoint**

```python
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
    # Strip any accidental markdown fences
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[1].rsplit("```", 1)[0].strip()
    return json.loads(raw)
```

- [ ] **Step 2: Test `/api/debrief` manually**

```bash
curl -s -X POST http://localhost:8000/api/debrief \
  -H "Content-Type: application/json" \
  -d '{
    "choices_summary": [
      {"label": "A", "choice": "Safe investment", "time_ms": 3000, "hover_switches": 1},
      {"label": "B", "choice": "Risky startup bet", "time_ms": 9000, "hover_switches": 6},
      {"label": "A", "choice": "Stay at current job", "time_ms": 2500, "hover_switches": 0},
      {"label": "C", "choice": "Seek mentor advice", "time_ms": 7000, "hover_switches": 4},
      {"label": "B", "choice": "Move to new city", "time_ms": 11000, "hover_switches": 7},
      {"label": "A", "choice": "Repair the friendship", "time_ms": 4000, "hover_switches": 2},
      {"label": "B", "choice": "Take the promotion", "time_ms": 5500, "hover_switches": 3}
    ],
    "timing_data": [
      {"time_ms": 3000, "answer_changes": 0},
      {"time_ms": 9000, "answer_changes": 2},
      {"time_ms": 2500, "answer_changes": 0},
      {"time_ms": 7000, "answer_changes": 1},
      {"time_ms": 11000, "answer_changes": 3},
      {"time_ms": 4000, "answer_changes": 0},
      {"time_ms": 5500, "answer_changes": 1}
    ],
    "story_so_far": []
  }' | python3 -m json.tool | head -30
```

Expected: Valid JSON with keys `title`, `tagline`, `financial_personality`, `social_personality`, `biases_detected`, `emotional_insights`, `hidden_pattern`, `watch_out_for`, `final_message`.

- [ ] **Step 3: Commit**

```bash
git add backend/main.py
git commit -m "feat: add /api/debrief endpoint"
```

---

## Task 6: History Mode `/api/history/start`

**Files:**
- Modify: `backend/main.py`

- [ ] **Step 1: Add `/api/history/start` endpoint**

```python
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
```

- [ ] **Step 2: Test `/api/history/start` manually**

```bash
curl -s -X POST http://localhost:8000/api/history/start \
  -H "Content-Type: application/json" \
  -d '{"event": "Cuban Missile Crisis"}' \
  | python3 -c "import sys,json; d=json.load(sys.stdin); print('wiki_title:', d['wiki_title']); print('content[:200]:', d['content'][:200])"
```

Expected: `wiki_title: Cuban Missile Crisis` (or similar), content beginning with `STORY:`.

- [ ] **Step 3: Commit**

```bash
git add backend/main.py
git commit -m "feat: add /api/history/start with Wikipedia fetch"
```

---

## Task 7: History Mode `/api/history/choice` and `/api/history/debrief`

**Files:**
- Modify: `backend/main.py`

- [ ] **Step 1: Add `/api/history/choice` endpoint**

```python
@app.post("/api/history/choice")
async def history_choice(req: HistoryChoiceRequest):
    messages = [{"role": m.role, "content": m.content} for m in req.story_so_far]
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
```

- [ ] **Step 2: Add `/api/history/debrief` endpoint**

```python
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
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[1].rsplit("```", 1)[0].strip()
    return json.loads(raw)
```

- [ ] **Step 3: Test `/api/history/choice` manually**

```bash
curl -s -X POST http://localhost:8000/api/history/choice \
  -H "Content-Type: application/json" \
  -d '{
    "choice": "Order the naval blockade",
    "choice_label": "B",
    "round_number": 1,
    "story_so_far": [{"role": "assistant", "content": "STORY: It is October 1962. You are in the Oval Office.\nCHOICES:\nA) Do nothing\nB) Order naval blockade\nC) Launch air strikes\nROUND: 1"}],
    "wiki_context": "The Cuban Missile Crisis was a 13-day confrontation between the US and USSR."
  }' | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['content'][:200])"
```

Expected: Content with `STORY:` and `ROUND: 2`.

- [ ] **Step 4: Commit**

```bash
git add backend/main.py
git commit -m "feat: add /api/history/choice and /api/history/debrief endpoints"
```

---

## Task 8: App.js bug fixes

**Files:**
- Modify: `frontend/src/App.js`

**Bug 1:** `continueRound` hardcodes `time_taken_ms: 0, hover_switches: 0, answer_changes: 0` — the real values are available but not threaded through.

**Bug 2:** `afterShadow` uses `currentRound - 1` but `currentRound` has already been incremented to 5 at that point (incremented inside the shadow branch before `setPhase('shadow')`), so `currentRound - 1` = 4 which is correct — but the function sends `choice: lastChoice?.choice` which is correct. The real issue: `afterShadow` calls `/api/choice` but passes `round_number: currentRound - 1`. At shadow time `currentRound` is 5 (post-increment), so `round_number: 4` is sent — which is correct, we want the continuation round to be round 5 narration generated from round 4's choice. **No change needed here.**

**Bug 3:** `wikiData` can be `null` when constructing the debrief body — `wikiData.title` and `wikiData.summary` would throw. The frontend already uses optional chaining for `wikiData?.summary` in one place but not for `wikiData.title`.

**Bug 4:** `continueRound` doesn't receive `timeTaken`, `hoverSwitches`, `answerChanges` as parameters and always sends `0`.

- [ ] **Step 1: Fix `continueRound` signature and body**

In `App.js`, find the `continueRound` function definition (line ~655) and update it:

Before:
```js
const continueRound = async (choice, history, choices) => {
```

After:
```js
const continueRound = async (choice, history, choices, timeTaken = 0, hoverSwitches = 0, answerChanges = 0) => {
```

- [ ] **Step 2: Fix `continueRound` body — pass real timing values**

Find in `continueRound` the body object construction (lines ~659-662):

Before:
```js
        ? { choice: choice.text, choice_label: choice.label, round_number: currentRound, story_so_far: history, wiki_context: wikiData?.summary || '', time_taken_ms: 0, hover_switches: 0, answer_changes: 0 }
        : { choice: choice.text, choice_label: choice.label, round_number: currentRound, story_so_far: history, time_taken_ms: 0, hover_switches: 0, answer_changes: 0 };
```

After:
```js
        ? { choice: choice.text, choice_label: choice.label, round_number: currentRound, story_so_far: history, wiki_context: wikiData?.summary || '', time_taken_ms: timeTaken, hover_switches: hoverSwitches, answer_changes: answerChanges }
        : { choice: choice.text, choice_label: choice.label, round_number: currentRound, story_so_far: history, time_taken_ms: timeTaken, hover_switches: hoverSwitches, answer_changes: answerChanges };
```

- [ ] **Step 3: Fix `handleChoice` call to `continueRound` — pass timing values**

Find in `handleChoice` the final call to `continueRound` (line ~652):

Before:
```js
    continueRound(choice, newHistory, newChoices);
```

After:
```js
    continueRound(choice, newHistory, newChoices, timeTaken, hoverSwitches, answerChanges);
```

- [ ] **Step 4: Fix `wikiData` null-deref in debrief body**

Find in `handleChoice` the history debrief body (line ~642):

Before:
```js
          ? { event_name: wikiData.title, wiki_summary: wikiData.summary, choices_summary: newChoices, timing_data: newTiming }
```

After:
```js
          ? { event_name: wikiData?.title ?? eventName, wiki_summary: wikiData?.summary ?? '', choices_summary: newChoices, timing_data: newTiming }
```

- [ ] **Step 5: Verify frontend compiles**

```bash
cd frontend
npm start
```

Expected: Compiles with no errors. App loads at `http://localhost:3000`.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/App.js
git commit -m "fix: thread timing data through continueRound, guard wikiData null access"
```

---

## Task 9: Playwright setup

**Files:**
- Create: `package.json` (root)
- Create: `playwright.config.js` (root)
- Create: `frontend/tests/helpers.js`

- [ ] **Step 1: Create root `package.json`**

```json
{
  "name": "lifeexe",
  "version": "1.0.0",
  "private": true,
  "devDependencies": {
    "@playwright/test": "^1.44.0"
  },
  "scripts": {
    "test": "playwright test",
    "test:ui": "playwright test --ui"
  }
}
```

- [ ] **Step 2: Install Playwright**

```bash
cd /path/to/LIFE_EXE  # repo root
npm install
npx playwright install chromium
```

Expected: `chromium` browser downloaded. `node_modules/@playwright` present at root.

- [ ] **Step 3: Create `playwright.config.js`**

```js
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './frontend/tests',
  timeout: 30000,
  retries: 0,
  use: {
    baseURL: 'http://localhost:3000',
    headless: true,
    viewport: { width: 1280, height: 720 },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'cd frontend && npm start',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 60000,
  },
});
```

- [ ] **Step 4: Create `frontend/tests/helpers.js`**

```js
const MOCK_STORY = (round) =>
  `STORY: You stand at a crossroads in round ${round}. The weight of your previous decisions presses down.\nCHOICES:\nA) Take the safe path\nB) Risk everything for potential gain\nC) Seek counsel before deciding\nROUND: ${round}`;

const MOCK_SHADOW =
  'In the dimension where you chose differently, you became someone you almost recognize. ' +
  'They took every risk you declined, built the empire you imagined, and lost the things you kept. ' +
  'You share a face but not a soul.';

const MOCK_LIFE_DEBRIEF = {
  title: 'The Calculated Risk-Taker',
  tagline: 'You optimize for outcomes, not experiences.',
  financial_personality: { type: 'Strategic Investor', score: 72, description: 'You treat money as a tool.' },
  social_personality: { type: 'Selective Connector', score: 58, description: 'You build deep ties with few.' },
  biases_detected: [{ name: 'Optimism Bias', severity: 'medium', description: 'You underestimate downside risk.' }],
  emotional_insights: [{ insight: 'You hesitated longest on social choices', meaning: 'Relationships cost you more than you admit.' }],
  hidden_pattern: 'You make financial decisions emotionally and social decisions analytically.',
  watch_out_for: ['Overconfidence in novel situations', 'Undervaluing stability'],
  final_message: 'The simulation is complete. You now know something about yourself you did not before.',
};

const MOCK_HISTORY_START = {
  content: 'STORY: It is October 1962. You are seated in the Oval Office, staring at reconnaissance photographs.\nCHOICES:\nA) Demand immediate withdrawal\nB) Order a naval blockade\nC) Propose back-channel negotiations\nROUND: 1',
  wiki_title: 'Cuban Missile Crisis',
  wiki_summary: 'The Cuban Missile Crisis was a 13-day confrontation between the United States and Soviet Union.',
  wiki_url: 'https://en.wikipedia.org/wiki/Cuban_Missile_Crisis',
};

const MOCK_HISTORY_DEBRIEF = {
  title: 'The Reluctant Statesman',
  tagline: 'You chose caution when history demanded courage.',
  historical_personality: { type: 'Pragmatic Negotiator', description: 'You sought de-escalation at every turn.' },
  what_actually_happened: {
    summary: 'The crisis ended after 13 days with Soviet missiles removed from Cuba.',
    turning_point: 'Khrushchev agreed to dismantle the missiles in exchange for a US non-invasion pledge.',
    key_figures: [{ name: 'JFK', role: 'US President', what_happened: 'Navigated the crisis without war.' }],
  },
  your_path_vs_history: 'You favored negotiation where Kennedy chose public confrontation first.',
  decision_insights: [{ insight: 'You chose back-channels early', meaning: 'You prioritize relationship preservation over dominance.' }],
  lessons: ['Public resolve and private diplomacy can coexist.', 'Information asymmetry shapes every negotiation.'],
  final_message: 'History remembers the outcome, not the fear. You chose wisely.',
};

/**
 * Install API mocks for life mode on a Playwright page.
 * roundResponses: array of content strings for rounds 1..N
 */
async function mockLifeMode(page, roundResponses, shadowContent = MOCK_SHADOW, debriefData = MOCK_LIFE_DEBRIEF) {
  let choiceCallCount = 0;

  await page.route('**/api/start', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: roundResponses[0] }) })
  );

  await page.route('**/api/choice', (route) => {
    const content = roundResponses[choiceCallCount + 1] || roundResponses[roundResponses.length - 1];
    choiceCallCount++;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content }) });
  });

  await page.route('**/api/shadow', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: shadowContent }) })
  );

  await page.route('**/api/debrief', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(debriefData) })
  );
}

async function mockHistoryMode(page, roundResponses, debriefData = MOCK_HISTORY_DEBRIEF) {
  let choiceCallCount = 0;

  await page.route('**/api/history/start', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...MOCK_HISTORY_START, content: roundResponses[0] }) })
  );

  await page.route('**/api/history/choice', (route) => {
    const content = roundResponses[choiceCallCount + 1] || roundResponses[roundResponses.length - 1];
    choiceCallCount++;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content }) });
  });

  await page.route('**/api/history/debrief', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(debriefData) })
  );
}

/** Skip the typewriter on any story box by clicking it */
async function skipTypewriter(page) {
  await page.locator('.story-box').click();
  await page.waitForSelector('.choices-section', { timeout: 5000 });
}

module.exports = { MOCK_STORY, MOCK_SHADOW, MOCK_LIFE_DEBRIEF, MOCK_HISTORY_START, MOCK_HISTORY_DEBRIEF, mockLifeMode, mockHistoryMode, skipTypewriter };
```

- [ ] **Step 5: Verify Playwright finds tests (empty run)**

```bash
npx playwright test --list
```

Expected: `No tests found` (or lists nothing — test files don't exist yet). No crash.

- [ ] **Step 6: Commit**

```bash
git add package.json playwright.config.js frontend/tests/helpers.js
git commit -m "feat: add Playwright config and test helpers"
```

---

## Task 10: Life Mode Playwright tests

**Files:**
- Create: `frontend/tests/life_mode.spec.js`

- [ ] **Step 1: Create `frontend/tests/life_mode.spec.js`**

```js
const { test, expect } = require('@playwright/test');
const { MOCK_STORY, mockLifeMode, skipTypewriter } = require('./helpers');

// 7 rounds of mock story content
const ROUNDS = Array.from({ length: 7 }, (_, i) => MOCK_STORY(i + 1));

test.describe('Life Mode', () => {
  test('mode select screen shows both mode buttons', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.glitch-title')).toContainText('LIFE.EXE');
    await expect(page.locator('.mode-life')).toBeVisible();
    await expect(page.locator('.mode-history')).toBeVisible();
  });

  test('clicking LIFE MODE starts the game and shows round 1', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.loading-screen')).toBeVisible();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.round-counter')).toContainText('ROUND');
    await expect(page.locator('.round-counter')).toContainText('1');
  });

  test('shadow screen appears at round 4 and continues to round 5', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    // Play rounds 1–3
    for (let r = 1; r <= 3; r++) {
      await skipTypewriter(page);
      await page.locator('.choice-btn').first().click();
      await page.locator('.btn-primary').click();
      await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    }

    // Round 4 — shadow triggers
    await skipTypewriter(page);
    await page.locator('.choice-btn').first().click();
    await page.locator('.btn-primary').click();

    await expect(page.locator('.shadow-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.shadow-content')).toBeVisible();

    // Skip shadow typewriter and continue
    await page.locator('.shadow-content').click();
    await page.locator('.shadow-screen .btn-primary').click();

    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.round-counter')).toContainText('5');
  });

  test('completing all 7 rounds shows the life debrief', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    for (let r = 1; r <= 7; r++) {
      await skipTypewriter(page);
      await page.locator('.choice-btn').first().click();
      await page.locator('.btn-primary').click();

      if (r === 4) {
        await expect(page.locator('.shadow-screen')).toBeVisible({ timeout: 10000 });
        await page.locator('.shadow-content').click();
        await page.locator('.shadow-screen .btn-primary').click();
      }

      if (r < 7) {
        await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
      }
    }

    await expect(page.locator('.debrief-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.debrief-tag-life')).toContainText('SIMULATION COMPLETE');
  });

  test('life debrief navigates through all 6 sections', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    for (let r = 1; r <= 7; r++) {
      await skipTypewriter(page);
      await page.locator('.choice-btn').first().click();
      await page.locator('.btn-primary').click();
      if (r === 4) {
        await expect(page.locator('.shadow-screen')).toBeVisible({ timeout: 10000 });
        await page.locator('.shadow-content').click();
        await page.locator('.shadow-screen .btn-primary').click();
      }
      if (r < 7) await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    }

    await expect(page.locator('.debrief-screen')).toBeVisible({ timeout: 10000 });

    // Navigate all 6 sections via NEXT buttons
    for (let i = 0; i < 5; i++) {
      await page.locator('.btn-ghost').click();
    }

    // Final section has "RUN SIMULATION AGAIN"
    await expect(page.locator('.btn-primary')).toContainText('RUN SIMULATION AGAIN');
  });
});
```

- [ ] **Step 2: Run life mode tests**

```bash
npx playwright test frontend/tests/life_mode.spec.js --reporter=list
```

Expected: All 5 tests pass. If any fail, check the mock routes — ensure `**/api/start` pattern matches the proxied URL.

- [ ] **Step 3: Commit**

```bash
git add frontend/tests/life_mode.spec.js
git commit -m "test: add life mode Playwright tests"
```

---

## Task 11: History Mode Playwright tests

**Files:**
- Create: `frontend/tests/history_mode.spec.js`

- [ ] **Step 1: Create `frontend/tests/history_mode.spec.js`**

```js
const { test, expect } = require('@playwright/test');
const { MOCK_STORY, mockHistoryMode, skipTypewriter } = require('./helpers');

const ROUNDS = Array.from({ length: 6 }, (_, i) => MOCK_STORY(i + 1));

test.describe('History Mode', () => {
  test('history input screen renders with suggestions', async ({ page }) => {
    await page.goto('/');
    await page.locator('.mode-history').click();
    await expect(page.locator('.history-input-screen')).toBeVisible();
    await expect(page.locator('.h-input')).toBeVisible();
    await expect(page.locator('.sug-chip').first()).toBeVisible();
  });

  test('typing an event and pressing Enter starts history mode', async ({ page }) => {
    await mockHistoryMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-history').click();
    await page.locator('.h-input').fill('Cuban Missile Crisis');
    await page.keyboard.press('Enter');
    await expect(page.locator('.loading-screen')).toBeVisible();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.hud-hist')).toBeVisible();
  });

  test('clicking a suggestion chip starts history mode', async ({ page }) => {
    await mockHistoryMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-history').click();
    await page.locator('.sug-chip').first().click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
  });

  test('wiki link appears in HUD when wiki_title is returned', async ({ page }) => {
    await mockHistoryMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-history').click();
    await page.locator('.h-input').fill('Cuban Missile Crisis');
    await page.keyboard.press('Enter');
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.wiki-link')).toBeVisible();
    await expect(page.locator('.wiki-link')).toContainText('Cuban Missile Crisis');
  });

  test('completing all 6 rounds shows history debrief', async ({ page }) => {
    await mockHistoryMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-history').click();
    await page.locator('.h-input').fill('Cuban Missile Crisis');
    await page.keyboard.press('Enter');
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    for (let r = 1; r <= 6; r++) {
      await skipTypewriter(page);
      await page.locator('.choice-btn').first().click();
      await page.locator('.btn-primary').click();
      if (r < 6) await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    }

    await expect(page.locator('.debrief-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.debrief-tag-hist')).toContainText('HISTORY REPORT');
  });

  test('history debrief navigates through all 6 sections', async ({ page }) => {
    await mockHistoryMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-history').click();
    await page.locator('.h-input').fill('Cuban Missile Crisis');
    await page.keyboard.press('Enter');
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    for (let r = 1; r <= 6; r++) {
      await skipTypewriter(page);
      await page.locator('.choice-btn').first().click();
      await page.locator('.btn-primary').click();
      if (r < 6) await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    }

    await expect(page.locator('.debrief-screen')).toBeVisible({ timeout: 10000 });

    for (let i = 0; i < 5; i++) {
      await page.locator('.btn-ghost-hist').click();
    }

    await expect(page.locator('.btn-hist.btn-primary')).toContainText('PLAY ANOTHER EVENT');
  });
});
```

- [ ] **Step 2: Run history mode tests**

```bash
npx playwright test frontend/tests/history_mode.spec.js --reporter=list
```

Expected: All 6 tests pass.

- [ ] **Step 3: Commit**

```bash
git add frontend/tests/history_mode.spec.js
git commit -m "test: add history mode Playwright tests"
```

---

## Task 12: Interaction Playwright tests

**Files:**
- Create: `frontend/tests/interactions.spec.js`

- [ ] **Step 1: Create `frontend/tests/interactions.spec.js`**

```js
const { test, expect } = require('@playwright/test');
const { MOCK_STORY, mockLifeMode, skipTypewriter } = require('./helpers');

const ROUNDS = Array.from({ length: 7 }, (_, i) => MOCK_STORY(i + 1));

test.describe('Interactions', () => {
  test('keyboard A/B/C selects a choice', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await skipTypewriter(page);

    // Press B to select the second choice
    await page.keyboard.press('b');
    await expect(page.locator('.choice-btn.selected')).toContainText('B');
  });

  test('pressing Enter after selecting confirms choice', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await skipTypewriter(page);

    await page.keyboard.press('a');
    // Wait for confirm row to appear
    await expect(page.locator('.confirm-row')).toBeVisible();
    await page.keyboard.press('Enter');

    // Should transition (loading then next round)
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.round-counter')).toContainText('2');
  });

  test('clicking story box while typewriter runs skips to full text', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    // Click immediately — typewriter should still be running
    await page.locator('.story-box').click();
    // After skip, choices section should appear
    await expect(page.locator('.choices-section')).toBeVisible({ timeout: 5000 });
  });

  test('confirm button only appears after a choice is selected', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await skipTypewriter(page);

    // No choice selected — confirm row should not be visible
    await expect(page.locator('.confirm-row')).not.toBeVisible();

    // Select a choice
    await page.locator('.choice-btn').first().click();
    await expect(page.locator('.confirm-row')).toBeVisible();
  });

  test('choice trail breadcrumbs accumulate across rounds', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    // No trail on round 1
    await expect(page.locator('.choice-trail')).not.toBeVisible();

    // Play round 1
    await skipTypewriter(page);
    await page.locator('.choice-btn').first().click();
    await page.locator('.btn-primary').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    // Trail should now show one badge
    await expect(page.locator('.trail-badge')).toHaveCount(1);
  });

  test('restart from debrief returns to mode select', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    for (let r = 1; r <= 7; r++) {
      await skipTypewriter(page);
      await page.locator('.choice-btn').first().click();
      await page.locator('.btn-primary').click();
      if (r === 4) {
        await expect(page.locator('.shadow-screen')).toBeVisible({ timeout: 10000 });
        await page.locator('.shadow-content').click();
        await page.locator('.shadow-screen .btn-primary').click();
      }
      if (r < 7) await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    }

    await expect(page.locator('.debrief-screen')).toBeVisible({ timeout: 10000 });

    // Navigate to final section
    for (let i = 0; i < 5; i++) {
      await page.locator('.btn-ghost').click();
    }

    await page.locator('text=RUN SIMULATION AGAIN').click();
    await expect(page.locator('.mode-screen')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('.glitch-title')).toContainText('LIFE.EXE');
  });
});
```

- [ ] **Step 2: Run interactions tests**

```bash
npx playwright test frontend/tests/interactions.spec.js --reporter=list
```

Expected: All 6 tests pass.

- [ ] **Step 3: Run the full suite**

```bash
npx playwright test --reporter=list
```

Expected: All 17 tests pass across 3 files.

- [ ] **Step 4: Commit**

```bash
git add frontend/tests/interactions.spec.js
git commit -m "test: add interaction Playwright tests — keyboard, skip, trail, restart"
```

---

## Self-Review Checklist

- [x] **Spec coverage:** All 7 endpoints covered (Tasks 3–7). All 3 App.js bugs covered (Task 8). Playwright setup (Task 9). 3 test files (Tasks 10–12).
- [x] **Placeholder scan:** No TBDs. All code blocks are complete.
- [x] **Type consistency:** `ChoiceRequest`, `HistoryChoiceRequest`, `ShadowRequest`, `DebriefRequest`, `HistoryDebriefRequest`, `HistoryStartRequest` — all used consistently. `MOCK_STORY` used in all test files. `skipTypewriter` used consistently.
- [x] **Mock route patterns:** Using `**/api/**` glob patterns in `page.route` — these match both `http://localhost:3000/api/...` and proxied paths.
