import React, { useState, useEffect, useRef, useMemo } from 'react';
import './App.css';

const API = '';
const TOTAL_ROUNDS = 7;
const HISTORY_ROUNDS = 6;
const SHADOW_ROUND = 4;

// ── HELPERS ───────────────────────────────────────────────────────────────────
function parseStory(raw) {
  const s = raw.match(/STORY:\s*([\s\S]*?)(?=CHOICES:|$)/);
  const c = raw.match(/CHOICES:\s*([\s\S]*?)(?=ROUND:|$)/);
  const r = raw.match(/ROUND:\s*(\d+)/);
  const choices = [];
  if (c) c[1].trim().split('\n').forEach(line => {
    const m = line.match(/^([A-C])\)\s*(.+)/);
    if (m) choices.push({ label: m[1], text: m[2].trim() });
  });
  return { story: (s ? s[1].trim() : raw), choices, round: r ? parseInt(r[1]) : 1 };
}

// ── TYPEWRITER ────────────────────────────────────────────────────────────────
function Typewriter({ text, speed = 16, onDone, skip }) {
  const [shown, setShown] = useState('');
  const idx = useRef(0);
  useEffect(() => { setShown(''); idx.current = 0; }, [text]);
  useEffect(() => {
    if (skip) { setShown(text); idx.current = text.length; onDone && onDone(); return; }
    if (idx.current >= text.length) { onDone && onDone(); return; }
    const t = setTimeout(() => { setShown(text.slice(0, idx.current + 1)); idx.current++; }, speed);
    return () => clearTimeout(t);
  });
  return <span>{shown}{idx.current < text.length && <span className="cursor">▋</span>}</span>;
}

// ── CORNER BRACKETS ───────────────────────────────────────────────────────────
function Brackets({ color = 'rgba(0,212,255,0.5)', size = 14 }) {
  const st = { position: 'absolute', pointerEvents: 'none' };
  const b = (top, left, bottom, right) => ({
    ...st, top, left, bottom, right, width: size, height: size,
    borderTop: top === 0 ? `1px solid ${color}` : undefined,
    borderBottom: bottom === 0 ? `1px solid ${color}` : undefined,
    borderLeft: left === 0 ? `1px solid ${color}` : undefined,
    borderRight: right === 0 ? `1px solid ${color}` : undefined,
  });
  return <>
    <span style={b(0, 0, undefined, undefined)} />
    <span style={b(0, undefined, undefined, 0)} />
    <span style={b(undefined, 0, 0, undefined)} />
    <span style={b(undefined, undefined, 0, 0)} />
  </>;
}

// ── RETICLE SVG (title screen decoration) ────────────────────────────────────
function Reticle({ color = 'rgba(0,212,255,', size = 280 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 280 280" style={{
      position: 'absolute', top: '50%', left: '50%',
      transform: 'translate(-50%,-50%)',
      opacity: .07, pointerEvents: 'none', animation: 'reticleSpin 60s linear infinite'
    }}>
      <style>{`@keyframes reticleSpin{to{transform:translate(-50%,-50%) rotate(360deg)}}`}</style>
      <circle cx="140" cy="140" r="120" fill="none" stroke={color + '1)'} strokeWidth=".5" />
      <circle cx="140" cy="140" r="96" fill="none" stroke={color + '1)'} strokeWidth=".5" strokeDasharray="6 4" />
      <circle cx="140" cy="140" r="70" fill="none" stroke={color + '1)'} strokeWidth=".5" />
      <circle cx="140" cy="140" r="40" fill="none" stroke={color + '1)'} strokeWidth=".5" strokeDasharray="3 3" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map(a => {
        const r1 = 75, r2 = 120;
        const rad = a * Math.PI / 180;
        return <line key={a} x1={140 + r1 * Math.cos(rad)} y1={140 + r1 * Math.sin(rad)}
          x2={140 + r2 * Math.cos(rad)} y2={140 + r2 * Math.sin(rad)}
          stroke={color + '.6)'} strokeWidth=".5" />;
      })}
      <line x1="0" y1="140" x2="60" y2="140" stroke={color + '1)'} strokeWidth=".5" />
      <line x1="220" y1="140" x2="280" y2="140" stroke={color + '1)'} strokeWidth=".5" />
      <line x1="140" y1="0" x2="140" y2="60" stroke={color + '1)'} strokeWidth=".5" />
      <line x1="140" y1="220" x2="140" y2="280" stroke={color + '1)'} strokeWidth=".5" />
    </svg>
  );
}

// ── RADIAL SCORE ARC ──────────────────────────────────────────────────────────
function RadialArc({ score, color, label, type }) {
  const r = 42, circ = 2 * Math.PI * r;
  const [cur, setCur] = useState(0);
  useEffect(() => { const t = setTimeout(() => setCur(score), 120); return () => clearTimeout(t); }, [score]);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
      <div style={{ position: 'relative', width: 108, height: 108 }}>
        <svg width="108" height="108" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="54" cy="54" r={r} fill="none" stroke="var(--bg4)" strokeWidth="3" />
          <circle cx="54" cy="54" r={r} fill="none" stroke={color} strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${(cur / 100) * circ} ${circ}`}
            style={{ transition: 'stroke-dasharray 1.2s cubic-bezier(.4,0,.2,1)', filter: `drop-shadow(0 0 6px ${color})` }} />
          <circle cx="54" cy="54" r={r - 8} fill="none" stroke="rgba(255,255,255,.025)" strokeWidth=".5" />
        </svg>
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: '1px'
        }}>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.9rem', color: 'var(--text)', lineHeight: 1 }}>{cur}</span>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.48rem', color: 'var(--dim)', letterSpacing: '.05em' }}>/ 100</span>
        </div>
      </div>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontFamily: 'var(--disp)', fontSize: '1.15rem', fontWeight: 700, color: 'var(--text)' }}>{type}</div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '.55rem', color: 'var(--dim)', letterSpacing: '.12em', marginTop: '2px' }}>{label}</div>
      </div>
    </div>
  );
}

// ── FLOATING PARTICLES ────────────────────────────────────────────────────────
function Particles({ count = 25, color }) {
  const pts = useMemo(() => Array.from({ length: count }, () => ({
    left: Math.random() * 100,
    delay: Math.random() * 6,
    dur: 4 + Math.random() * 6,
    size: .8 + Math.random() * 2.5,
  })), [count]);
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0 }}>
      {pts.map((p, i) => (
        <div key={i} className="particle" style={{
          left: `${p.left}%`, bottom: '-8px',
          width: p.size, height: p.size,
          background: color || 'rgba(124,58,237,0.6)',
          boxShadow: `0 0 ${p.size * 2}px ${color || 'rgba(124,58,237,0.4)'}`,
          animationDuration: `${p.dur}s`,
          animationDelay: `${p.delay}s`,
        }} />
      ))}
    </div>
  );
}

// ── CHOICE TRAIL ─────────────────────────────────────────────────────────────
function ChoiceTrail({ choices, mode }) {
  if (!choices.length) return null;
  const isH = mode === 'history';
  return (
    <div className="choice-trail">
      {choices.map((c, i) => (
        <React.Fragment key={i}>
          <span className={`trail-badge ${isH ? 'trail-badge-hist' : 'trail-badge-life'}`}>{c.label}</span>
          {i < choices.length - 1 && <span className="trail-sep">›</span>}
        </React.Fragment>
      ))}
      <span className="trail-sep">›</span>
    </div>
  );
}

// ── LOADING ───────────────────────────────────────────────────────────────────
function Loading({ msg, sub }) {
  const [tick, setTick] = useState(0);
  const chars = ['◈', '◉', '◎', '○', '◌'];
  useEffect(() => { const t = setInterval(() => setTick(x => x + 1), 300); return () => clearInterval(t); }, []);
  const segs = 8;
  return (
    <div className="screen loading-screen">
      <div className="loader-wrap">
        <div className="loader-outer" />
        <div className="loader-mid" />
        <div className="loader-inner" />
        <div className="loader-dot">{chars[tick % chars.length]}</div>
      </div>
      <p className="loading-text">{msg}</p>
      {sub && <p className="loading-sub">{sub}</p>}
      <div className="loading-segs">
        {Array.from({ length: segs }, (_, i) => (
          <div key={i} className={`seg ${i < (tick % segs) ? 'seg-active' : ''}`} />
        ))}
      </div>
      <p className="loading-chars">
        {Array.from({ length: 32 }, (_, i) => {
          const c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789◈◉○';
          return c[Math.floor(Math.sin(tick * .7 + i * 1.3) * c.length / 2 + c.length / 2)];
        }).join('')}
      </p>
    </div>
  );
}

// ── MODE SELECT ───────────────────────────────────────────────────────────────
function ModeSelect({ onLife, onHistory }) {
  return (
    <div className="screen mode-screen" style={{ position: 'relative' }}>
      <Reticle />
      <div className="intro-eyebrow">SYSTEM ONLINE</div>
      <div className="glitch-wrap">
        <div className="glitch-title" data-text="LIFE.EXE">LIFE.EXE</div>
      </div>
      <p className="intro-sub">A simulation of the choices you never knew you were making.</p>

      <div className="metrics-strip">
        {[['7', 'DECISION ROUNDS'], ['∞', 'OUTCOMES'], ['100%', 'BEHAVIORAL TRACKING'], ['AI', 'POWERED']].map(([v, l]) => (
          <div key={l} className="metric">
            <span className="metric-val">{v}</span>
            <span className="metric-lbl">{l}</span>
          </div>
        ))}
      </div>

      <div className="mode-cards">
        <button className="mode-card mode-life bracketed" onClick={onLife}>
          <div className="mode-card-top-line" />
          <Brackets color="rgba(0,212,255,0.35)" size={12} />
          <div className="mode-icon-wrap">◈</div>
          <div className="mode-card-title">LIFE MODE</div>
          <div className="mode-card-desc">Your future. 7 rounds of financial, social, and career decisions. Discover who you really are — through how you hesitate, not just what you choose.</div>
          <div className="mode-card-footer">
            <span className="mode-tag">Psychological insights</span>
            <span className="mode-arrow">→</span>
          </div>
        </button>
        <button className="mode-card mode-history bracketed" onClick={onHistory}>
          <div className="mode-card-top-line" />
          <Brackets color="rgba(224,123,48,0.35)" size={12} />
          <div className="mode-icon-wrap">⟳</div>
          <div className="mode-card-title">HISTORY MODE</div>
          <div className="mode-card-desc">Live through any real historical event. Be the character. Make decisions under real pressure. Learn what actually happened and why.</div>
          <div className="mode-card-footer">
            <span className="mode-tag">Wikipedia-powered</span>
            <span className="mode-arrow">→</span>
          </div>
        </button>
      </div>
      <div className="intro-warn"><span>⚠</span> This game watches how you decide, not just what you decide.</div>
    </div>
  );
}

// ── HISTORY INPUT ─────────────────────────────────────────────────────────────
function HistoryInput({ onStart }) {
  const [val, setVal] = useState('');
  const suggestions = ['French Revolution', '2008 Financial Crisis', 'Apollo 13', 'Fall of Rome', 'Cuban Missile Crisis', 'Arab Spring', 'World War I', 'Black Monday 1987'];
  return (
    <div className="screen history-input-screen">
      <span className="mode-badge">HISTORY MODE</span>
      <h2>Which event do you want to live through?</h2>
      <p>Type any historical event, crisis, or moment in time.</p>
      <div className="input-row">
        <input className="h-input" type="text"
          placeholder="e.g. French Revolution, 2008 financial crisis…"
          value={val} onChange={e => setVal(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && val.trim() && onStart(val.trim())} autoFocus />
        <button className="btn-primary btn-hist" onClick={() => val.trim() && onStart(val.trim())}>ENTER →</button>
      </div>
      <div className="suggestions">
        <p className="sug-label">SUGGESTIONS</p>
        <div className="sug-list">
          {suggestions.map(s => <button key={s} className="sug-chip" onClick={() => onStart(s)}>{s}</button>)}
        </div>
      </div>
    </div>
  );
}

// ── GAME SCREEN ───────────────────────────────────────────────────────────────
function GameScreen({ data, onChoice, round, total, mode, wikiTitle, wikiUrl, pastChoices }) {
  const [chosen, setChosen] = useState(null);
  const [done, setDone] = useState(false);
  const [skip, setSkip] = useState(false);
  const [hover, setHover] = useState({});
  const [changes, setChanges] = useState(0);
  const t0 = useRef(Date.now());
  const hoverT = useRef({});

  useEffect(() => { setChosen(null); setDone(false); setSkip(false); setHover({}); setChanges(0); t0.current = Date.now(); }, [data]);

  useEffect(() => {
    const h = e => {
      if (!done) return;
      const k = e.key.toUpperCase();
      if (['A', 'B', 'C'].includes(k)) { const c = data.choices.find(x => x.label === k); if (c) pick(c); }
      if (e.key === 'Enter' && chosen) confirm();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const pick = c => { if (chosen && chosen.label !== c.label) setChanges(x => x + 1); setChosen(c); };
  const confirm = () => { if (!chosen) return; onChoice(chosen, Date.now() - t0.current, Object.keys(hover).length, changes); };
  const isH = mode === 'history';
  const pct = ((round - 1) / total) * 100;

  return (
    <div className="screen game-screen" style={{ padding: 0, justifyContent: 'flex-start' }}>
      <div className="game-hud">
        <div className="hud-left">
          <span className="hud-logo">LIFE.EXE</span>
          <span className={`hud-mode ${isH ? 'hud-hist' : 'hud-life'}`}>{isH ? 'HISTORY' : 'LIFE'}</span>
          <div className="hud-monitor">
            <div className="hud-monitor-dot" />TRACKING
          </div>
          <ChoiceTrail choices={pastChoices} mode={mode} />
        </div>
        <div className="hud-right">
          {isH && wikiTitle && <a className="wiki-link" href={wikiUrl} target="_blank" rel="noreferrer">📖 {wikiTitle}</a>}
          <span className="round-counter">ROUND <span>{round}</span> / {total}</span>
        </div>
      </div>
      <div className="progress-track">
        <div className={`progress-fill ${isH ? 'progress-hist' : 'progress-life'}`} style={{ width: `${pct}%` }} />
        <div className={`progress-pip ${isH ? 'progress-pip-hist' : 'progress-pip-life'}`} style={{ left: `${pct}%` }} />
      </div>
      <div className="game-body">
        <div className={`story-box bracketed ${isH ? 'story-hist' : 'story-life'}`}
          onClick={() => !done && setSkip(true)}>
          <Brackets color={isH ? 'rgba(224,123,48,0.2)' : 'rgba(124,58,237,0.2)'} size={10} />
          {done ? <span>{data.story}</span> : <Typewriter text={data.story} speed={14} skip={skip} onDone={() => setDone(true)} />}
          {!done && <div className="story-skip">CLICK TO SKIP</div>}
        </div>
        {done && (
          <div className="choices-section">
            <div className="choices-header">
              <span className="choices-label">CHOOSE YOUR PATH</span>
              <span className="kb-hint">PRESS A / B / C  —  ENTER TO CONFIRM</span>
            </div>
            <div className="choices-list">
              {data.choices.map((c, i) => (
                <button key={c.label}
                  className={`choice-btn ${isH ? 'choice-hist' : 'choice-life'} ${chosen?.label === c.label ? 'selected' : ''}`}
                  style={{ animationDelay: `${i * .08}s` }}
                  onClick={() => pick(c)}
                  onMouseEnter={() => { hoverT.current[c.label] = Date.now(); }}
                  onMouseLeave={() => { if (hoverT.current[c.label]) { const d = Date.now() - hoverT.current[c.label]; setHover(p => ({ ...p, [c.label]: (p[c.label] || 0) + d })); } }}>
                  <span className="choice-key">{c.label}</span>
                  <span className="choice-text">{c.text}</span>
                </button>
              ))}
            </div>
            {chosen && (
              <div className="confirm-row">
                <span className="confirm-hint">PRESS ENTER OR</span>
                <button className={`btn-primary ${isH ? 'btn-hist' : ''}`} onClick={confirm}>LOCK IN CHOICE →</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── SHADOW SCREEN ──────────────────────────────────────────────────────────────
function ShadowScreen({ content, onContinue }) {
  const [done, setDone] = useState(false);
  const [skip, setSkip] = useState(false);
  return (
    <div className="screen shadow-screen">
      <Particles count={30} color="rgba(124,58,237,0.5)" />
      <div className="shadow-header">
        <div className="shadow-sigil">◈</div>
        <h2>YOUR SHADOW SELF</h2>
        <p>The version of you who chose differently.</p>
      </div>
      <div className="shadow-content bracketed" onClick={() => !done && setSkip(true)}>
        <Brackets color="rgba(124,58,237,0.3)" size={12} />
        {done ? <span>{content}</span> : <Typewriter text={content} speed={13} skip={skip} onDone={() => setDone(true)} />}
      </div>
      {done && <button className="btn-primary" style={{ marginTop: '1rem', position: 'relative', zIndex: 1 }} onClick={onContinue}>CONTINUE YOUR PATH →</button>}
    </div>
  );
}

// ── LIFE DEBRIEF ──────────────────────────────────────────────────────────────
function LifeDebrief({ data, onRestart }) {
  const [s, setS] = useState(0);
  const secs = ['identity', 'personality', 'biases', 'insights', 'pattern', 'final'];
  const sev = { low: '#4ade80', medium: '#facc15', high: '#f87171' };
  const pip = i => i === s ? 'nav-pip-life' : i < s ? 'nav-pip-done' : 'nav-pip-default';
  return (
    <div className="screen debrief-screen">
      <div className="debrief-header">
        <span className="debrief-tag debrief-tag-life">SIMULATION COMPLETE</span>
        <div className="debrief-name debrief-name-life">{data.title}</div>
        <p className="debrief-tagline">"{data.tagline}"</p>
      </div>
      <div className="debrief-nav">
        {secs.map((sec, i) => <div key={sec} className={`nav-pip ${pip(i)}`} onClick={() => setS(i)} />)}
      </div>
      <div style={{ width: '100%' }}>
        {s === 0 && (
          <div className="debrief-card bracketed">
            <Brackets color="rgba(0,212,255,0.2)" size={12} />
            <span className="card-heading card-heading-life">YOUR IDENTITY</span>
            <div className="radial-row">
              <RadialArc score={data.financial_personality.score} color="#60a5fa" label="FINANCIAL" type={data.financial_personality.type} />
              <RadialArc score={data.social_personality.score} color="#a78bfa" label="SOCIAL" type={data.social_personality.type} />
            </div>
            <button className="btn-ghost" onClick={() => setS(1)}>NEXT →</button>
          </div>
        )}
        {s === 1 && (
          <div className="debrief-card bracketed">
            <Brackets color="rgba(0,212,255,0.2)" size={12} />
            <span className="card-heading card-heading-life">PERSONALITY BREAKDOWN</span>
            <div className="pers-block"><h4>💰 Financially</h4><p>{data.financial_personality.description}</p></div>
            <div className="pers-block"><h4>🧠 Socially</h4><p>{data.social_personality.description}</p></div>
            <button className="btn-ghost" onClick={() => setS(2)}>NEXT →</button>
          </div>
        )}
        {s === 2 && (
          <div className="debrief-card bracketed">
            <Brackets color="rgba(0,212,255,0.2)" size={12} />
            <span className="card-heading card-heading-life">BIASES DETECTED</span>
            {data.biases_detected.map((b, i) => (
              <div key={i} className="bias-item">
                <div className="bias-row">
                  <span className="bias-name">{b.name}</span>
                  <span className="bias-sev" style={{ color: sev[b.severity] || '#fff' }}>{b.severity?.toUpperCase()}</span>
                </div>
                <p className="bias-desc">{b.description}</p>
              </div>
            ))}
            <button className="btn-ghost" onClick={() => setS(3)}>NEXT →</button>
          </div>
        )}
        {s === 3 && (
          <div className="debrief-card bracketed">
            <Brackets color="rgba(0,212,255,0.2)" size={12} />
            <span className="card-heading card-heading-life">HOW YOU ACTUALLY DECIDE</span>
            <p style={{ fontSize: '.85rem', fontStyle: 'italic', color: 'var(--dim)', marginTop: '-.5rem' }}>Based on your hesitations, not just your choices.</p>
            {data.emotional_insights.map((e, i) => (
              <div key={i} className="insight-item">
                <div className="insight-q">"{e.insight}"</div>
                <p className="insight-a">{e.meaning}</p>
              </div>
            ))}
            <button className="btn-ghost" onClick={() => setS(4)}>NEXT →</button>
          </div>
        )}
        {s === 4 && (
          <div className="debrief-card bracketed">
            <Brackets color="rgba(0,212,255,0.2)" size={12} />
            <span className="card-heading card-heading-life">THE PATTERN YOU NEVER SAW</span>
            <div className="pattern-box"><span className="pattern-icon">◈</span><p>{data.hidden_pattern}</p></div>
            <p style={{ fontFamily: 'var(--mono)', fontSize: '.65rem', letterSpacing: '.15em', color: 'var(--danger)', marginBottom: '1rem' }}>WATCH OUT FOR:</p>
            {data.watch_out_for.map((w, i) => (
              <div key={i} className="warning-row"><span className="warning-n">{String(i + 1).padStart(2, '0')}</span><span>{w}</span></div>
            ))}
            <button className="btn-ghost" onClick={() => setS(5)}>NEXT →</button>
          </div>
        )}
        {s === 5 && (
          <div className="debrief-card bracketed">
            <Brackets color="rgba(0,212,255,0.2)" size={12} />
            <span className="card-heading card-heading-life">FINAL TRANSMISSION</span>
            <div className="debrief-final-section">
              <div className="final-box final-box-life"><p>{data.final_message}</p></div>
              <button className="btn-primary" onClick={onRestart}>RUN SIMULATION AGAIN</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── HISTORY DEBRIEF ───────────────────────────────────────────────────────────
function HistoryDebrief({ data, onRestart }) {
  const [s, setS] = useState(0);
  const secs = ['archetype', 'history', 'path', 'insights', 'lessons', 'final'];
  const pip = i => i === s ? 'nav-pip-hist' : i < s ? 'nav-pip-done' : 'nav-pip-default';
  return (
    <div className="screen debrief-screen">
      <div className="debrief-header">
        <span className="debrief-tag debrief-tag-hist">HISTORY REPORT</span>
        <div className="debrief-name debrief-name-hist">{data.title}</div>
        <p className="debrief-tagline">"{data.tagline}"</p>
      </div>
      <div className="debrief-nav">
        {secs.map((sec, i) => <div key={sec} className={`nav-pip ${pip(i)}`} onClick={() => setS(i)} />)}
      </div>
      <div style={{ width: '100%' }}>
        {s === 0 && (
          <div className="debrief-card debrief-card-hist bracketed">
            <Brackets color="rgba(224,123,48,0.25)" size={12} />
            <span className="card-heading card-heading-hist">YOUR HISTORICAL ARCHETYPE</span>
            <div className="archetype-box">
              <span className="archetype-type">{data.historical_personality.type}</span>
              <p>{data.historical_personality.description}</p>
            </div>
            <button className="btn-ghost btn-ghost-hist" onClick={() => setS(1)}>NEXT →</button>
          </div>
        )}
        {s === 1 && (
          <div className="debrief-card debrief-card-hist bracketed">
            <Brackets color="rgba(224,123,48,0.25)" size={12} />
            <span className="card-heading card-heading-hist">WHAT ACTUALLY HAPPENED</span>
            <p style={{ color: 'var(--text)', lineHeight: 1.8 }}>{data.what_actually_happened.summary}</p>
            <div className="turning-box">
              <span className="turning-lbl">THE TURNING POINT</span>
              <p>{data.what_actually_happened.turning_point}</p>
            </div>
            <p style={{ fontFamily: 'var(--mono)', fontSize: '.65rem', letterSpacing: '.15em', color: 'var(--hist)' }}>KEY FIGURES</p>
            {(data.what_actually_happened.key_figures || []).map((f, i) => (
              <div key={i} className="figure-row">
                <div className="figure-name">{f.name}</div>
                <div className="figure-role">{f.role}</div>
                <p className="figure-fate">{f.what_happened}</p>
              </div>
            ))}
            <button className="btn-ghost btn-ghost-hist" onClick={() => setS(2)}>NEXT →</button>
          </div>
        )}
        {s === 2 && (
          <div className="debrief-card debrief-card-hist bracketed">
            <Brackets color="rgba(224,123,48,0.25)" size={12} />
            <span className="card-heading card-heading-hist">YOUR PATH VS HISTORY</span>
            <div className="path-box">{data.your_path_vs_history}</div>
            <button className="btn-ghost btn-ghost-hist" onClick={() => setS(3)}>NEXT →</button>
          </div>
        )}
        {s === 3 && (
          <div className="debrief-card debrief-card-hist bracketed">
            <Brackets color="rgba(224,123,48,0.25)" size={12} />
            <span className="card-heading card-heading-hist">HOW YOU DECIDED UNDER PRESSURE</span>
            {(data.decision_insights || []).map((e, i) => (
              <div key={i} className="insight-item insight-item-hist">
                <div className="insight-q insight-q-hist">"{e.insight}"</div>
                <p className="insight-a">{e.meaning}</p>
              </div>
            ))}
            <button className="btn-ghost btn-ghost-hist" onClick={() => setS(4)}>NEXT →</button>
          </div>
        )}
        {s === 4 && (
          <div className="debrief-card debrief-card-hist bracketed">
            <Brackets color="rgba(224,123,48,0.25)" size={12} />
            <span className="card-heading card-heading-hist">LESSONS THAT STILL APPLY TODAY</span>
            {(data.lessons || []).map((l, i) => (
              <div key={i} className="lesson-row">
                <span className="lesson-n">{String(i + 1).padStart(2, '0')}</span>
                <span>{l}</span>
              </div>
            ))}
            <button className="btn-ghost btn-ghost-hist" onClick={() => setS(5)}>NEXT →</button>
          </div>
        )}
        {s === 5 && (
          <div className="debrief-card debrief-card-hist bracketed">
            <Brackets color="rgba(224,123,48,0.25)" size={12} />
            <span className="card-heading card-heading-hist">WHAT HISTORY WOULD SAY</span>
            <div className="debrief-final-section">
              <div className="final-box final-box-hist"><p>{data.final_message}</p></div>
              <button className="btn-primary btn-hist" onClick={onRestart}>PLAY ANOTHER EVENT</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── MAIN APP ──────────────────────────────────────────────────────────────────
export default function App() {
  const [phase, setPhase] = useState('mode');
  const [mode, setMode] = useState(null);
  const [gameData, setGameData] = useState(null);
  const [currentRound, setCurrentRound] = useState(1);
  const [storyHistory, setStoryHistory] = useState([]);
  const [choicesLog, setChoicesLog] = useState([]);
  const [timingLog, setTimingLog] = useState([]);
  const [shadowContent, setShadowContent] = useState('');
  const [debriefData, setDebriefData] = useState(null);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [loadingSub, setLoadingSub] = useState('');
  const [wikiData, setWikiData] = useState(null);
  const [eventName, setEventName] = useState('');

  const totalRounds = mode === 'history' ? HISTORY_ROUNDS : TOTAL_ROUNDS;

  const restart = () => {
    setPhase('mode'); setMode(null); setGameData(null);
    setCurrentRound(1); setStoryHistory([]); setChoicesLog([]);
    setTimingLog([]); setShadowContent(''); setDebriefData(null);
    setWikiData(null); setEventName('');
  };

  const load = (msg, sub = '') => { setPhase('loading'); setLoadingMsg(msg); setLoadingSub(sub); };

  // Life Mode start
  const startLife = async () => {
    setMode('life');
    load('Booting your simulation…', 'Generating your world');
    try {
      const res = await fetch(`${API}/api/start`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      const data = await res.json();
      setGameData(parseStory(data.content));
      setStoryHistory([{ role: 'assistant', content: data.content }]);
      setCurrentRound(1);
      setPhase('game');
    } catch { alert('Backend not running. Start uvicorn first.'); setPhase('mode'); }
  };

  // History Mode start
  const startHistory = async (event) => {
    setMode('history'); setEventName(event);
    load(`Loading ${event}…`, 'Consulting the historical record');
    try {
      const res = await fetch(`${API}/api/history/start`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event }) });
      const data = await res.json();
      setWikiData({ title: data.wiki_title, summary: data.wiki_summary, url: data.wiki_url });
      setGameData(parseStory(data.content));
      setStoryHistory([{ role: 'assistant', content: data.content }]);
      setCurrentRound(1);
      setPhase('game');
    } catch { alert('Backend not running.'); setPhase('mode'); }
  };

  const handleChoice = async (choice, timeTaken, hoverSwitches, answerChanges) => {
    const newChoices = [...choicesLog, { choice: choice.text, label: choice.label, time_ms: timeTaken, hover_switches: hoverSwitches }];
    const newTiming = [...timingLog, { time_ms: timeTaken, answer_changes: answerChanges }];
    setChoicesLog(newChoices);
    setTimingLog(newTiming);
    const newHistory = [...storyHistory, { role: 'user', content: `${choice.label}: ${choice.text}` }];

    // Shadow reveal (life mode only, round 4)
    if (mode === 'life' && currentRound === SHADOW_ROUND) {
      load('Revealing your shadow self…', 'Looking at the road not taken');
      try {
        const res = await fetch(`${API}/api/shadow`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ choices_summary: newChoices, story_so_far: newHistory }) });
        const data = await res.json();
        setShadowContent(data.content);
        setStoryHistory(newHistory);
        setCurrentRound(r => r + 1);
        setPhase('shadow');
      } catch { continueRound(choice, newHistory, newChoices); }
      return;
    }

    // Final round → debrief
    if (currentRound === totalRounds) {
      load('Analyzing your decisions…', 'Computing your psychological profile');
      try {
        const endpoint = mode === 'history' ? '/api/history/debrief' : '/api/debrief';
        const body = mode === 'history'
          ? { event_name: wikiData?.title ?? eventName, wiki_summary: wikiData?.summary ?? '', choices_summary: newChoices, timing_data: newTiming }
          : { choices_summary: newChoices, timing_data: newTiming, story_so_far: newHistory };
        const res = await fetch(`${API}${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json();
        setDebriefData(data);
        setPhase('debrief');
      } catch (e) { alert('Failed to generate debrief: ' + e.message); }
      return;
    }

    continueRound(choice, newHistory, newChoices, timeTaken, hoverSwitches, answerChanges);
  };

  const continueRound = async (choice, history, choices, timeTaken = 0, hoverSwitches = 0, answerChanges = 0) => {
    load('Writing your next chapter…');
    try {
      const endpoint = mode === 'history' ? '/api/history/choice' : '/api/choice';
      const body = mode === 'history'
        ? { choice: choice.text, choice_label: choice.label, round_number: currentRound, story_so_far: history, wiki_context: wikiData?.summary || '', time_taken_ms: timeTaken, hover_switches: hoverSwitches, answer_changes: answerChanges }
        : { choice: choice.text, choice_label: choice.label, round_number: currentRound, story_so_far: history, time_taken_ms: timeTaken, hover_switches: hoverSwitches, answer_changes: answerChanges };
      const res = await fetch(`${API}${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      setGameData(parseStory(data.content));
      setStoryHistory([...history, { role: 'assistant', content: data.content }]);
      setCurrentRound(r => r + 1);
      setPhase('game');
    } catch { alert('Failed to continue.'); setPhase('mode'); }
  };

  const afterShadow = async () => {
    load('Continuing your story…');
    try {
      const lastChoice = choicesLog[choicesLog.length - 1];
      const res = await fetch(`${API}/api/choice`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ choice: lastChoice?.choice || '', choice_label: lastChoice?.label || 'A', round_number: currentRound - 1, story_so_far: storyHistory, time_taken_ms: 0, hover_switches: 0, answer_changes: 0 })
      });
      const data = await res.json();
      setGameData(parseStory(data.content));
      setStoryHistory(h => [...h, { role: 'assistant', content: data.content }]);
      setPhase('game');
    } catch { alert('Failed to continue.'); }
  };

  return (
    <div className="app">
      {phase === 'mode' && <ModeSelect onLife={startLife} onHistory={() => setPhase('history-input')} />}
      {phase === 'history-input' && <HistoryInput onStart={startHistory} />}
      {phase === 'loading' && <Loading msg={loadingMsg} sub={loadingSub} />}
      {phase === 'game' && gameData && (
        <GameScreen
          data={gameData} onChoice={handleChoice}
          round={currentRound} total={totalRounds}
          mode={mode} wikiTitle={wikiData?.title} wikiUrl={wikiData?.url}
          pastChoices={choicesLog}
        />
      )}
      {phase === 'shadow' && <ShadowScreen content={shadowContent} onContinue={afterShadow} />}
      {phase === 'debrief' && debriefData && mode === 'life' && <LifeDebrief data={debriefData} onRestart={restart} />}
      {phase === 'debrief' && debriefData && mode === 'history' && <HistoryDebrief data={debriefData} onRestart={restart} />}
    </div>
  );
}
