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
