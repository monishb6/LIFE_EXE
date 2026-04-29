# LIFE.EXE — Backend Implementation & Playwright Testing Design

**Date:** 2026-04-28  
**Scope:** FastAPI backend (single `main.py`), App.js bug fixes, Playwright test suite

---

## 1. Architecture

Single-file stateless FastAPI backend. The frontend sends full context on every call — no server-side session store needed. All Claude calls are inline in `main.py`. Wikipedia is fetched via the public REST API (no auth).

```
backend/
  main.py           ← all 7 endpoints + Claude prompts
  requirements.txt
  .env.example
  .env              ← gitignored, holds ANTHROPIC_API_KEY

frontend/
  src/App.js        ← bug fixes applied
  tests/
    life_mode.spec.js
    history_mode.spec.js
    interactions.spec.js
playwright.config.js
```

---

## 2. Backend Endpoints

All endpoints return JSON. Game endpoints return `{ content: "..." }` where content follows the `STORY/CHOICES/ROUND` format. Debrief endpoints return structured JSON.

### Life Mode

**`POST /api/start`**  
Input: `{}` (empty body)  
Claude task: Generate a vivid round-1 financial/career/social scenario for an anonymous protagonist.  
Output: `{ content: "STORY: ...\nCHOICES:\nA) ...\nB) ...\nC) ...\nROUND: 1" }`

**`POST /api/choice`**  
Input: `{ choice, choice_label, round_number, story_so_far: [{role, content}], time_taken_ms, hover_switches, answer_changes }`  
Claude task: Continue the narrative given the player's choice. Generate next scenario.  
Output: `{ content: "STORY: ...\nCHOICES:\n...\nROUND: {n}" }`

**`POST /api/shadow`**  
Input: `{ choices_summary: [{choice, label, time_ms, hover_switches}], story_so_far: [{role, content}] }`  
Claude task: Write the Shadow Self — a 2–3 paragraph narrative of the alternate path.  
Output: `{ content: "..." }` (plain narrative, no STORY/CHOICES format)

**`POST /api/debrief`**  
Input: `{ choices_summary, timing_data: [{time_ms, answer_changes}], story_so_far }`  
Claude task: Generate psychological profile as structured JSON.  
Output: see Life Debrief JSON schema below.

### History Mode

**`POST /api/history/start`**  
Input: `{ event: "French Revolution" }`  
Steps: (1) Fetch Wikipedia summary for event. (2) Call Claude to generate round-1 scenario placing the player as a key figure.  
Output: `{ content: "STORY: ...\nROUND: 1", wiki_title, wiki_summary, wiki_url }`

**`POST /api/history/choice`**  
Input: `{ choice, choice_label, round_number, story_so_far, wiki_context, time_taken_ms, hover_switches, answer_changes }`  
Claude task: Continue the historical narrative, staying faithful to real events.  
Output: `{ content: "STORY: ...\nROUND: {n}" }`

**`POST /api/history/debrief`**  
Input: `{ event_name, wiki_summary, choices_summary, timing_data }`  
Claude task: Generate historical outcome report as structured JSON.  
Output: see History Debrief JSON schema below.

---

## 3. JSON Schemas

### Life Debrief
```json
{
  "title": "string",
  "tagline": "string",
  "financial_personality": { "type": "string", "score": 0-100, "description": "string" },
  "social_personality": { "type": "string", "score": 0-100, "description": "string" },
  "biases_detected": [{ "name": "string", "severity": "low|medium|high", "description": "string" }],
  "emotional_insights": [{ "insight": "string", "meaning": "string" }],
  "hidden_pattern": "string",
  "watch_out_for": ["string"],
  "final_message": "string"
}
```

### History Debrief
```json
{
  "title": "string",
  "tagline": "string",
  "historical_personality": { "type": "string", "description": "string" },
  "what_actually_happened": {
    "summary": "string",
    "turning_point": "string",
    "key_figures": [{ "name": "string", "role": "string", "what_happened": "string" }]
  },
  "your_path_vs_history": "string",
  "decision_insights": [{ "insight": "string", "meaning": "string" }],
  "lessons": ["string"],
  "final_message": "string"
}
```

---

## 4. Claude Prompts Strategy

- **Model:** `claude-sonnet-4-6`
- **System prompt** (shared): Sets the LIFE.EXE narrator persona — cinematic, dark, psychologically acute. Enforces strict output format.
- **Game prompts**: Include full `story_so_far` as prior conversation turns so Claude has context.
- **Debrief prompts**: Instruct Claude to return only valid JSON (no markdown fences). Use `response_format` or explicit instruction.
- **Shadow prompt**: Emphasize the alternate-path framing — what the player *didn't* choose and who they would have become.

---

## 5. App.js Bug Fixes

| Bug | Location | Fix |
|---|---|---|
| `time_taken_ms` hardcoded `0` in `continueRound` | App.js:660-661 | `continueRound` receives and forwards `timeTaken`, `hoverSwitches`, `answerChanges` |
| `afterShadow` sends wrong round number | App.js:677 | `currentRound` is already incremented to 5 when `afterShadow` fires; send `round_number: currentRound - 1` (= 4, the choice round) |
| `wikiData` null-deref risk | App.js:643 | Guard with `wikiData?.summary ?? ''` (already partially done, audit all accesses) |
| `Typewriter` missing dep array | App.js:32 | Accept as-is (intentional animation loop) — document why |

---

## 6. Playwright Test Suite

**Config:** `playwright.config.js` at repo root. Tests run against `http://localhost:3000`. Backend calls are mocked via `page.route('/api/**', ...)` so no live server is needed.

### Test files

**`life_mode.spec.js`**
- Mode select screen renders with both buttons
- Clicking LIFE MODE triggers `/api/start` mock, transitions to game screen
- Playing through all 7 rounds (mocked responses) reaches debrief
- Shadow screen appears at round 4 and "CONTINUE" proceeds to round 5
- Life debrief renders all 6 nav sections

**`history_mode.spec.js`**
- History input screen renders with suggestions
- Typing an event and pressing Enter triggers `/api/history/start`
- Wiki link appears in HUD when `wiki_title` is present
- Playing 6 rounds reaches history debrief
- History debrief renders all 6 sections

**`interactions.spec.js`**
- Keyboard shortcuts: pressing A/B/C selects choice, Enter confirms
- Click-to-skip: clicking story box while typewriter is running skips to full text
- Confirm button only appears after a choice is selected
- Restart button from debrief returns to mode select
- Choice trail breadcrumbs accumulate correctly across rounds

---

## 7. Dependencies

### Backend (`requirements.txt`)
```
fastapi
uvicorn[standard]
anthropic
python-dotenv
requests
```

### Playwright
```bash
npm install --save-dev @playwright/test
npx playwright install chromium
```

---

## 8. What's Out of Scope

- Authentication / user accounts
- Persisting game history to a database
- Rate limiting
- Deployment (Vercel, Railway, etc.)
