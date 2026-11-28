/**
 * Login.jsx — HX//ACCESS_TERMINAL
 * Hacker-grade login screen for the Trading Journal.
 *
 * AUTH LOGIC IS UNCHANGED:
 *   VITE_APP_EMAIL / VITE_APP_PASSWORD → compare → login(email, password) → navigate(from)
 *
 * WHAT'S NEW
 *   ▸ BIOS-style boot sequence (once per tab session, any key skips it)
 *   ▸ Matrix rain + CRT layer (scanlines, vignette, flicker, chromatic glitch on errors)
 *   ▸ Decrypt-style scramble headline, typed prompts, cursor-following spotlight, 3D tilt card
 *   ▸ Live "SOC" panels: threat radar, event feed, hex stream  (simulated telemetry, clearly labelled)
 *   ▸ Animated candle-chart equity widget (demo data) with live price jitter
 *   ▸ Real browser fingerprint (hash of UA / screen / timezone / cores) shown as the session id
 *   ▸ Password entropy meter (bits), Caps-Lock detector, masked echo bar
 *   ▸ Multi-stage "authenticating…" sequence + ACCESS GRANTED / ACCESS DENIED overlays
 *   ▸ Failed-attempt counter with escalating lockout timer (persisted in localStorage)
 *   ▸ 5 colour themes (matrix · cyber · amber · blood · violet), saved between visits
 *   ▸ Hidden command console (Ctrl+K) — help, theme, matrix, crt, sound, neofetch, scan, ping …
 *   ▸ WebAudio sound effects (off by default), Konami-code easter egg, keyboard-shortcut help (?)
 *   ▸ Respects prefers-reduced-motion, fully responsive, nothing leaks outside .trj-root
 *
 * NOTE: the password check is client-side because the env vars are bundled into the build.
 *       The lockout timer is cosmetic too. Real enforcement must live on the server.
 */
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/* ═══════════════════════════ CONSTANTS ═══════════════════════════ */
const ALLOWED_EMAIL  = import.meta.env.VITE_APP_EMAIL;
const FIXED_PASSWORD = import.meta.env.VITE_APP_PASSWORD;

const STYLE_ID = '__trj_hx_v2__';
const REDUCED =
  typeof window !== 'undefined' &&
  !!window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const MIN_AUTH_MS   = 2100;   // the "authenticating" theatre never flashes by
const GRANTED_MS    = 1900;   // how long ACCESS GRANTED is shown before redirect
const DENIED_MS     = 1400;
const LOCK_AFTER    = 3;      // failures before a lockout kicks in
const LOCK_BASE_SEC = 15;     // doubles on every further group of failures
const LOCK_MAX_SEC  = 120;

const THEMES = {
  matrix: { name: 'MATRIX', hex: '#00ff8c', rgb: '0,255,140',   alt: '#00e5ff', altRgb: '0,229,255'   },
  cyber:  { name: 'CYBER',  hex: '#00e5ff', rgb: '0,229,255',   alt: '#ff2bd6', altRgb: '255,43,214'  },
  amber:  { name: 'AMBER',  hex: '#ffb000', rgb: '255,176,0',   alt: '#ff5a1f', altRgb: '255,90,31'   },
  blood:  { name: 'BLOOD',  hex: '#ff2d55', rgb: '255,45,85',   alt: '#ffb000', altRgb: '255,176,0'   },
  violet: { name: 'VIOLET', hex: '#a78bfa', rgb: '167,139,250', alt: '#22d3ee', altRgb: '34,211,238'  },
};
const THEME_KEYS = Object.keys(THEMES);

const AUTH_STAGES = [
  'opening secure channel',
  'negotiating TLS 1.3 handshake',
  'hashing credentials · sha-256',
  'verifying against vault',
  'issuing session token',
];

const BOOT_LINES = [
  ['BIOS',   'HX-BIOS v4.2.0 · memory check 65536K',          'OK'],
  ['KERNEL', 'loading journal-kernel 6.1.0-hx',               'OK'],
  ['CRYPTO', 'seeding entropy pool from crypto.getRandomValues', 'OK'],
  ['NET',    'bringing up eth0 · tls handshake primed',       'OK'],
  ['VAULT',  'mounting trades.db (read-only until auth)',     'LOCKED'],
  ['GUARD',  'arming intrusion detection · 214 signatures',   'OK'],
  ['UI',     'compiling terminal renderer',                   'OK'],
];

const ASCII_LOGO = [
  ' _   ___  __  _  _ ___ ___ _  _ _____ ',
  '| | | \\ \\/ / / \\| | __/ _ \\ \\| |_   _|',
  '| |_| |>  < / _ \\ | _| (_) | .` | | |  ',
  '|____//_/\\_\\_/ \\_\\_|___\\___/|_|\\_| |_|  ',
];

const TICKERS = [
  { sym: 'NQ1!', price: '21,430', chg: '+0.84%', up: true  },
  { sym: 'ES1!', price: '5,812',  chg: '+0.51%', up: true  },
  { sym: 'NVDA', price: '875.20', chg: '-1.22%', up: false },
  { sym: 'SPY',  price: '512.33', chg: '+0.62%', up: true  },
  { sym: 'QQQ',  price: '441.78', chg: '-0.33%', up: false },
  { sym: 'DXY',  price: '104.22', chg: '+0.18%', up: true  },
  { sym: 'VIX',  price: '17.40',  chg: '+2.14%', up: false },
  { sym: 'GC1!', price: '2,346',  chg: '+0.44%', up: true  },
  { sym: 'TSLA', price: '248.91', chg: '-1.87%', up: false },
  { sym: 'BTC',  price: '68,240', chg: '+3.12%', up: true  },
  { sym: 'ETH',  price: '3,820',  chg: '+2.44%', up: true  },
  { sym: 'CL1!', price: '82.14',  chg: '-0.62%', up: false },
];

const CANDLES = [
  { h: 62,  o: 42,  c: 58,  l: 26,  bull: true  },
  { h: 70,  o: 56,  c: 44,  l: 32,  bull: false },
  { h: 82,  o: 42,  c: 74,  l: 28,  bull: true  },
  { h: 78,  o: 72,  c: 54,  l: 40,  bull: false },
  { h: 96,  o: 52,  c: 88,  l: 36,  bull: true  },
  { h: 90,  o: 86,  c: 64,  l: 48,  bull: false },
  { h: 108, o: 62,  c: 100, l: 42,  bull: true  },
  { h: 104, o: 98,  c: 76,  l: 56,  bull: false },
  { h: 120, o: 72,  c: 112, l: 50,  bull: true  },
  { h: 116, o: 110, c: 84,  l: 62,  bull: false },
  { h: 130, o: 80,  c: 122, l: 56,  bull: true  },
  { h: 126, o: 120, c: 94,  l: 70,  bull: false },
  { h: 140, o: 90,  c: 132, l: 62,  bull: true  },
  { h: 136, o: 130, c: 104, l: 76,  bull: false },
  { h: 150, o: 98,  c: 142, l: 68,  bull: true  },
  { h: 146, o: 140, c: 112, l: 82,  bull: false },
  { h: 158, o: 108, c: 150, l: 74,  bull: true  },
  { h: 154, o: 148, c: 120, l: 88,  bull: false },
];

const EVENT_POOL = [
  () => ['ok',   'firewall rule-set synchronized', false],
  () => ['warn', `blocked inbound probe  ${rndIp()}:${pick([22, 23, 80, 443, 3306, 8080])}`, true],
  () => ['info', 'tls session resumed · TLS_AES_256_GCM', false],
  () => ['warn', `rate-limit tripped for ${rndIp()}`, true],
  () => ['ok',   'integrity check passed · 0 mutations', false],
  () => ['info', `heartbeat · latency ${rnd(8, 42)}ms`, false],
  () => ['err',  `credential-stuffing signature dropped (${rndIp()})`, true],
  () => ['ok',   'journal.db checksum verified', false],
  () => ['info', `key rotation scheduled · T-${rnd(2, 59)}m`, false],
  () => ['warn', `geo-block applied · ${pick(['RU', 'CN', 'KP', 'IR', 'BR'])} → DENY`, true],
  () => ['info', `session sweep · ${rnd(0, 2)} stale tokens revoked`, false],
  () => ['err',  `sqli pattern rejected from ${rndIp()}`, true],
];

const SHORTCUTS = [
  ['Ctrl + K',      'open command console'],
  ['?',             'toggle this help'],
  ['Alt + T',       'cycle colour theme'],
  ['Alt + M',       'toggle matrix rain'],
  ['Alt + C',       'toggle CRT effects'],
  ['Alt + S',       'toggle sound'],
  ['Enter',         'authenticate'],
  ['Esc',           'close any overlay'],
  ['↑ ↑ ↓ ↓ ← → ← → B A', '…you know what this does'],
];

const CONSOLE_COMMANDS = [
  'help', 'clear', 'theme', 'matrix', 'crt', 'sound', 'whoami', 'date', 'uname',
  'neofetch', 'fingerprint', 'scan', 'ping', 'focus', 'ls', 'cat', 'sudo', 'hack', 'konami', 'exit',
];

/* ═══════════════════════════ UTILITIES ═══════════════════════════ */
const pad  = (n) => String(n).padStart(2, '0');
const rnd  = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = (arr) => arr[rnd(0, arr.length - 1)];
const hex  = (n, l = 2) => n.toString(16).toUpperCase().padStart(l, '0');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rndIp = () => `${rnd(11, 223)}.${rnd(0, 255)}.${rnd(0, 255)}.${rnd(1, 254)}`;
const nowStamp = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

/* tiny deterministic RNG so chart / radar never reshuffle between renders */
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const readLS = (k, d) => {
  try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; }
};
const writeLS = (k, v) => {
  try { localStorage.setItem(k, String(v)); } catch { /* storage unavailable */ }
};
const readSS = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const writeSS = (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } };

/* FNV-1a 32-bit — good enough for a cosmetic session id */
function hash32(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/* real, local-only browser fingerprint — nothing leaves the page */
function getFingerprint() {
  try {
    const n = navigator;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const screenStr = `${window.screen.width}x${window.screen.height}@${window.devicePixelRatio || 1}`;
    const raw = [n.userAgent, n.language, screenStr, window.screen.colorDepth, tz, n.hardwareConcurrency, n.platform].join('|');
    const id = (hash32(raw) + hash32([...raw].reverse().join(''))).toUpperCase();
    return {
      id: `${id.slice(0, 4)}-${id.slice(4, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}`,
      tz,
      lang: n.language || 'en',
      screen: screenStr,
      cores: n.hardwareConcurrency || '?',
      platform: n.platform || 'unknown',
      browser: /Edg\//.test(n.userAgent) ? 'Edge' : /Chrome\//.test(n.userAgent) ? 'Chrome' : /Firefox\//.test(n.userAgent) ? 'Firefox' : /Safari\//.test(n.userAgent) ? 'Safari' : 'Unknown',
    };
  } catch {
    return { id: '0000-0000-0000-0000', tz: 'UTC', lang: 'en', screen: '?', cores: '?', platform: '?', browser: '?' };
  }
}

/* entropy estimate: length × log2(character pool), penalised for repetition */
function analyzePassword(pw) {
  if (!pw) return { bits: 0, level: 0, label: '', pool: 0 };
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/\d/.test(pw)) pool += 10;
  if (/[^A-Za-z0-9]/.test(pw)) pool += 32;
  let bits = pw.length * Math.log2(pool || 1);
  if (new Set(pw).size < pw.length / 2) bits *= 0.6;
  bits = Math.round(bits);
  const level = bits < 28 ? 1 : bits < 50 ? 2 : bits < 72 ? 3 : 4;
  return { bits, level, pool, label: ['', 'WEAK', 'FAIR', 'STRONG', 'FORTRESS'][level] };
}

/* ═══════════════════════════ SOUND ENGINE ═══════════════════════════ */
const Sfx = (() => {
  let ctx = null;
  let enabled = false;
  const ensure = () => {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  const tone = (freq, dur = 0.08, type = 'square', vol = 0.03, when = 0) => {
    if (!enabled) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  };
  return {
    set(on) { enabled = !!on; if (enabled) ensure(); },
    key()   { tone(rnd(900, 1400), 0.03, 'square', 0.015); },
    tick()  { tone(520, 0.04, 'square', 0.02); },
    blip()  { tone(1200, 0.05, 'sine', 0.02); },
    boot()  { [330, 440, 660].forEach((f, i) => tone(f, 0.09, 'square', 0.025, i * 0.07)); },
    ok()    { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'triangle', 0.04, i * 0.09)); },
    deny()  { tone(160, 0.25, 'sawtooth', 0.05); tone(110, 0.35, 'sawtooth', 0.05, 0.12); },
  };
})();

/* ═══════════════════════════ HOOKS ═══════════════════════════ */
const GLYPHS = '!<>-_/[]{}=+*^?#ABCDEF0123456789';

/* decrypt-style text reveal */
function useScramble(text, { delay = 0, speed = 34, enabled = true } = {}) {
  const [out, setOut] = useState(enabled && !REDUCED ? '' : text);
  useEffect(() => {
    if (!enabled || REDUCED) { setOut(text); return undefined; }
    let frame = 0;
    let timer;
    const start = setTimeout(() => {
      timer = setInterval(() => {
        frame += 1;
        const reveal = Math.floor(frame / 2);
        let s = '';
        for (let i = 0; i < text.length; i += 1) {
          const ch = text[i];
          s += ch === ' ' || i < reveal ? ch : GLYPHS[rnd(0, GLYPHS.length - 1)];
        }
        setOut(s);
        if (reveal >= text.length) { clearInterval(timer); setOut(text); }
      }, speed);
    }, delay);
    return () => { clearTimeout(start); clearInterval(timer); };
  }, [text, delay, speed, enabled]);
  return out;
}

/* typewriter */
function useTyped(text, { speed = 24, delay = 0, enabled = true } = {}) {
  const [n, setN] = useState(enabled && !REDUCED ? 0 : text.length);
  useEffect(() => {
    if (!enabled || REDUCED) { setN(text.length); return undefined; }
    setN(0);
    let timer;
    const start = setTimeout(() => {
      timer = setInterval(() => {
        setN((x) => {
          if (x >= text.length) { clearInterval(timer); return x; }
          return x + 1;
        });
      }, speed);
    }, delay);
    return () => { clearTimeout(start); clearInterval(timer); };
  }, [text, speed, delay, enabled]);
  return text.slice(0, n);
}

/* ticking clock */
function useClock(ms = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/* rolling event feed (simulated telemetry + real UI events pushed by the page) */
function useLogFeed() {
  const idRef = useRef(100);
  const [blocked, setBlocked] = useState(0);
  const [logs, setLogs] = useState(() => [
    { id: 1, t: nowStamp(), type: 'ok',   text: 'terminal online · awaiting credentials' },
    { id: 2, t: nowStamp(), type: 'info', text: 'tls session established' },
    { id: 3, t: nowStamp(), type: 'ok',   text: 'integrity check passed · 0 mutations' },
  ]);

  const push = useCallback((type, text) => {
    idRef.current += 1;
    const entry = { id: idRef.current, t: nowStamp(), type, text };
    setLogs((p) => [...p.slice(-24), entry]);
  }, []);

  useEffect(() => {
    let alive = true;
    let timer;
    const loop = () => {
      timer = setTimeout(() => {
        if (!alive) return;
        const [type, text, isBlock] = pick(EVENT_POOL)();
        push(type, text);
        if (isBlock) setBlocked((b) => b + 1);
        loop();
      }, rnd(1600, 3400));
    };
    loop();
    return () => { alive = false; clearTimeout(timer); };
  }, [push]);

  return { logs, push, blocked };
}

/* 3-D tilt on the auth card */
function useTilt(ref, max = 3.5) {
  useEffect(() => {
    const el = ref.current;
    if (!el || REDUCED) return undefined;
    let raf = 0;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.transform = `perspective(1100px) rotateY(${px * max}deg) rotateX(${-py * max}deg)`;
      });
    };
    const leave = () => {
      cancelAnimationFrame(raf);
      el.style.transform = 'perspective(1100px) rotateY(0deg) rotateX(0deg)';
    };
    el.addEventListener('mousemove', move);
    el.addEventListener('mouseleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('mousemove', move);
      el.removeEventListener('mouseleave', leave);
    };
  }, [ref, max]);
}

/* ═══════════════════════════ STYLES ═══════════════════════════
   Everything is scoped under .trj-root. Theme colours come from three CSS variables
   (--acc, --acc-rgb, --alt) that the component sets inline, so switching theme is instant. */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;500;700;800&family=Orbitron:wght@600;800;900&display=swap');

.trj-root {
  --acc: #00ff8c;
  --acc-rgb: 0,255,140;
  --alt: #00e5ff;
  --alt-rgb: 0,229,255;
  --red: #ff3b5c;
  --amber: #ffb000;
  --void: #020605;
  --panel: rgba(4,12,10,.72);
  --line: rgba(var(--acc-rgb), .14);
  --line-hi: rgba(var(--acc-rgb), .42);
  --txt: #d5ffec;
  --dim: #5d8b7a;
  --dim2: #2f5547;
  --mono: 'JetBrains Mono','Fira Code','SF Mono',Consolas,monospace;
  --disp: 'Orbitron','JetBrains Mono',sans-serif;
  --mx: 50%;
  --my: 40%;

  position: relative;
  min-height: 100vh;
  background: var(--void);
  color: var(--txt);
  font-family: var(--mono);
  overflow-x: hidden;
  overflow-x: clip;
  box-sizing: border-box;
}
.trj-root *, .trj-root *::before, .trj-root *::after { box-sizing: border-box; margin: 0; padding: 0; }
.trj-root button { font-family: inherit; }
.trj-root ::selection { background: rgba(var(--acc-rgb), .35); color: #fff; }
.trj-root :focus-visible { outline: 1px dashed var(--acc); outline-offset: 3px; }

/* ═════════ BACKGROUND STACK ═════════ */
.trj-bg { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
.trj-rain { position: absolute; inset: 0; width: 100%; height: 100%; opacity: .2; transition: opacity .6s; }
.trj-rain.off { opacity: 0; }
.trj-grid {
  position: absolute; inset: 0;
  background-image:
    linear-gradient(rgba(var(--acc-rgb), .045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(var(--acc-rgb), .045) 1px, transparent 1px);
  background-size: 44px 44px;
  mask-image: radial-gradient(ellipse 85% 80% at 50% 45%, #000 25%, transparent 100%);
  -webkit-mask-image: radial-gradient(ellipse 85% 80% at 50% 45%, #000 25%, transparent 100%);
}
.trj-aurora { position: absolute; border-radius: 50%; filter: blur(110px); }
.trj-aurora.a1 {
  width: 900px; height: 900px; top: -380px; left: -240px;
  background: radial-gradient(circle, rgba(var(--acc-rgb), .12), transparent 62%);
  animation: trj-float-a 20s ease-in-out infinite;
}
.trj-aurora.a2 {
  width: 760px; height: 760px; bottom: -300px; right: -180px;
  background: radial-gradient(circle, rgba(var(--alt-rgb), .09), transparent 62%);
  animation: trj-float-b 26s ease-in-out infinite;
}
.trj-spot {
  position: absolute; inset: 0;
  background: radial-gradient(520px circle at var(--mx) var(--my), rgba(var(--acc-rgb), .09), transparent 60%);
  transition: background .15s;
}
.trj-sweep {
  position: absolute; left: 0; right: 0; top: -160px; height: 160px;
  background: linear-gradient(to bottom, transparent, rgba(var(--acc-rgb), .06), transparent);
  animation: trj-sweep 9s linear infinite;
}
.trj-seam {
  position: absolute; top: 0; bottom: 0; right: 520px; width: 1px;
  background: linear-gradient(to bottom, transparent, rgba(var(--acc-rgb), .22), transparent);
}

/* ═════════ CRT LAYER ═════════ */
.trj-crt { position: fixed; inset: 0; z-index: 900; pointer-events: none; opacity: 0; transition: opacity .4s; }
.trj-root.crt-on .trj-crt { opacity: 1; }
.trj-crt-scan {
  position: absolute; inset: 0;
  background: repeating-linear-gradient(to bottom, rgba(0,0,0,0) 0, rgba(0,0,0,0) 2px, rgba(0,0,0,.14) 3px);
}
.trj-crt-vig {
  position: absolute; inset: 0;
  background: radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.55) 100%);
}
.trj-crt-flicker {
  position: absolute; inset: 0; background: rgba(var(--acc-rgb), .015);
  animation: trj-flicker 5s steps(1) infinite;
}
.trj-root.glitching .trj-layout { animation: trj-screen-glitch .55s steps(2) both; }
.trj-root.glitching .trj-crt-flicker { background: rgba(255,59,92,.08); }

/* ═════════ TOP BAR ═════════ */
.trj-topbar {
  position: fixed; top: 0; left: 0; right: 0; z-index: 300; height: 38px;
  display: flex; align-items: stretch;
  background: rgba(2,6,5,.94);
  border-bottom: 1px solid var(--line);
  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
}
.trj-status { display: flex; align-items: center; gap: 12px; padding: 0 18px; border-right: 1px solid var(--line); flex-shrink: 0; }
.trj-dot {
  width: 7px; height: 7px; border-radius: 50%;
  background: var(--acc); box-shadow: 0 0 10px var(--acc);
  animation: trj-pulse 2s ease-in-out infinite;
}
.trj-status-label { font-size: 10px; font-weight: 800; letter-spacing: .22em; color: var(--acc); }
.trj-status-time { font-size: 10px; color: var(--dim); letter-spacing: .08em; font-variant-numeric: tabular-nums; }
.trj-ticker { flex: 1; overflow: hidden; position: relative; display: flex; align-items: center; min-width: 0; }
.trj-ticker::before, .trj-ticker::after { content: ''; position: absolute; top: 0; bottom: 0; width: 60px; z-index: 2; pointer-events: none; }
.trj-ticker::before { left: 0; background: linear-gradient(to right, #020605, transparent); }
.trj-ticker::after { right: 0; background: linear-gradient(to left, #020605, transparent); }
.trj-ticker-track { display: flex; white-space: nowrap; animation: trj-ticker 46s linear infinite; will-change: transform; }
.trj-ticker:hover .trj-ticker-track { animation-play-state: paused; }
.trj-tick { display: inline-flex; align-items: center; gap: 8px; padding: 0 20px; font-size: 10px; }
.trj-tick b { color: var(--dim); letter-spacing: .12em; font-weight: 700; }
.trj-tick i { font-style: normal; color: rgba(213,255,236,.5); }
.trj-tick.up em { color: var(--acc); }
.trj-tick.dn em { color: var(--red); }
.trj-tick em { font-style: normal; font-weight: 800; }
.trj-tick u { text-decoration: none; color: var(--dim2); }

.trj-controls { display: flex; align-items: center; gap: 4px; padding: 0 10px; border-left: 1px solid var(--line); flex-shrink: 0; }
.trj-ctl {
  width: 28px; height: 26px; display: grid; place-items: center;
  background: transparent; border: 1px solid transparent; border-radius: 3px;
  color: var(--dim); cursor: pointer; transition: all .15s;
}
.trj-ctl:hover { color: var(--acc); border-color: var(--line); background: rgba(var(--acc-rgb), .06); }
.trj-ctl.on { color: var(--acc); border-color: var(--line-hi); background: rgba(var(--acc-rgb), .1); }
.trj-ctl svg { width: 14px; height: 14px; }
.trj-theme-dot { width: 12px; height: 12px; border-radius: 50%; background: var(--acc); box-shadow: 0 0 10px var(--acc); }

/* ═════════ LAYOUT ═════════ */
.trj-layout { position: relative; z-index: 10; display: flex; align-items: flex-start; padding-top: 38px; min-height: 100vh; }
.trj-left { flex: 1; min-width: 0; max-width: calc(100% - 520px); padding: 44px 52px 60px 60px; }
.trj-right {
  position: sticky; top: 38px; align-self: flex-start;
  width: 520px; flex-shrink: 0; height: calc(100vh - 38px);
  display: flex; align-items: flex-start; justify-content: center;
  padding: 28px 44px; overflow-y: auto; box-sizing: border-box;
  scrollbar-width: thin; scrollbar-color: rgba(var(--acc-rgb), .3) transparent;
  /* background lives on the panel itself so it stays put while the content scrolls */
  background: linear-gradient(160deg, rgba(var(--acc-rgb), .04), rgba(3,9,8,.6) 45%, rgba(3,9,8,.78));
  border-left: 1px solid var(--line);
  backdrop-filter: blur(26px); -webkit-backdrop-filter: blur(26px);
}

/* ═════════ BRAND + HERO ═════════ */
.trj-brand { display: flex; align-items: center; gap: 14px; margin-bottom: 44px; }
.trj-brand-mark {
  width: 42px; height: 42px; border-radius: 6px; display: grid; place-items: center;
  border: 1px solid var(--line-hi);
  background: linear-gradient(135deg, rgba(var(--acc-rgb), .14), rgba(var(--acc-rgb), .02));
  box-shadow: 0 0 22px rgba(var(--acc-rgb), .15);
}
.trj-brand-name { font-family: var(--disp); font-size: 14px; font-weight: 800; letter-spacing: .24em; color: #eafff5; }
.trj-brand-sub { display: block; margin-top: 3px; font-size: 9px; letter-spacing: .2em; color: var(--dim); }

.trj-eyebrow { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; font-size: 11px; color: var(--dim); }
.trj-eyebrow i { width: 34px; height: 1px; background: linear-gradient(to right, transparent, var(--acc)); }
.trj-eyebrow span b { color: var(--acc); font-weight: 700; }

.trj-h1 {
  font-family: var(--disp); font-weight: 900; line-height: .95;
  font-size: clamp(42px, 5.6vw, 88px); letter-spacing: -.01em; margin-bottom: 24px;
}
.trj-h1 span { display: block; }
.trj-h1-solid { color: #f0fff8; text-shadow: 0 0 30px rgba(var(--acc-rgb), .25); }
.trj-h1-ghost { color: transparent; -webkit-text-stroke: 1px rgba(var(--acc-rgb), .35); }
.trj-h1-acc {
  position: relative; color: var(--acc);
  text-shadow: 0 0 28px rgba(var(--acc-rgb), .7), 0 0 60px rgba(var(--acc-rgb), .3);
}
.trj-h1-acc::before, .trj-h1-acc::after {
  content: attr(data-text); position: absolute; left: 0; top: 0; opacity: 0; pointer-events: none;
}
.trj-h1-acc::before { color: var(--alt); animation: trj-g1 6s infinite steps(1); }
.trj-h1-acc::after  { color: var(--red); animation: trj-g2 6s infinite steps(1); }

.trj-desc { max-width: 430px; font-size: 12.5px; line-height: 1.9; color: var(--dim); margin-bottom: 34px; min-height: 48px; }
.trj-desc b { color: var(--txt); font-weight: 500; }
.trj-caret {
  display: inline-block; width: .55em; height: 1em; margin-left: 3px; vertical-align: -.15em;
  background: var(--acc); box-shadow: 0 0 8px var(--acc); animation: trj-blink 1s steps(1) infinite;
}

/* ═════════ PANELS ═════════ */
.trj-panel {
  position: relative; background: var(--panel); border: 1px solid var(--line);
  border-radius: 4px; padding: 14px 16px; min-width: 0;
  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
  transition: border-color .25s, box-shadow .25s;
}
.trj-panel:hover { border-color: var(--line-hi); box-shadow: 0 0 30px rgba(var(--acc-rgb), .08); }
.trj-panel::before {
  content: ''; position: absolute; top: 0; left: 0; right: 0; height: 1px;
  background: linear-gradient(to right, transparent, rgba(var(--acc-rgb), .5), transparent);
}
.trj-corner { position: absolute; width: 9px; height: 9px; border: 0 solid var(--acc); pointer-events: none; }
.trj-corner.tl { top: -1px; left: -1px; border-top-width: 2px; border-left-width: 2px; }
.trj-corner.tr { top: -1px; right: -1px; border-top-width: 2px; border-right-width: 2px; }
.trj-corner.bl { bottom: -1px; left: -1px; border-bottom-width: 2px; border-left-width: 2px; }
.trj-corner.br { bottom: -1px; right: -1px; border-bottom-width: 2px; border-right-width: 2px; }
.trj-ph { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
.trj-pt { font-size: 10px; font-weight: 700; letter-spacing: .14em; color: var(--acc); }
.trj-pt b { color: var(--dim2); margin-right: 6px; }
.trj-tag {
  font-size: 8.5px; letter-spacing: .1em; color: var(--dim); white-space: nowrap;
  border: 1px solid var(--line); border-radius: 2px; padding: 1px 6px;
}
.trj-tag.live { color: var(--acc); border-color: var(--line-hi); }

.trj-widgets { display: grid; gap: 14px; max-width: 700px; }
.trj-row2 { display: grid; grid-template-columns: 250px 1fr; gap: 14px; }

/* ═════════ EQUITY WIDGET ═════════ */
.trj-eq-hd { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; margin-bottom: 8px; }
.trj-eq-label { font-size: 9px; letter-spacing: .18em; color: var(--dim); margin-bottom: 4px; }
.trj-eq-price { font-family: var(--disp); font-size: 26px; font-weight: 800; color: #f0fff8; letter-spacing: .02em; font-variant-numeric: tabular-nums; }
.trj-eq-price.up { animation: trj-up .5s ease; }
.trj-eq-price.dn { animation: trj-dn .5s ease; }
.trj-badge {
  font-size: 10px; font-weight: 800; color: var(--acc); padding: 3px 9px; border-radius: 3px;
  background: rgba(var(--acc-rgb), .1); border: 1px solid var(--line-hi);
}
.trj-tabs { display: flex; gap: 2px; margin-top: 6px; justify-content: flex-end; }
.trj-tabs span { font-size: 8.5px; letter-spacing: .08em; padding: 2px 7px; border-radius: 2px; color: var(--dim); }
.trj-tabs span.on { color: var(--acc); background: rgba(var(--acc-rgb), .1); }
.trj-chart { width: 100%; height: 124px; display: block; overflow: visible; }
.trj-chart .line { stroke-dasharray: 1000; stroke-dashoffset: 1000; animation: trj-draw 1.6s .2s ease forwards; }
.trj-chart .candle { transform-box: fill-box; transform-origin: bottom; animation: trj-candle .45s ease both; }
.trj-vol { display: flex; align-items: flex-end; gap: 3px; height: 30px; padding: 0 6px 4px; }
.trj-vol i { flex: 1; border-radius: 2px 2px 0 0; transform-origin: bottom; animation: trj-candle .5s ease both; }
.trj-stats { display: grid; grid-template-columns: repeat(4, 1fr); margin-top: 8px; border-top: 1px solid var(--line); padding-top: 12px; }
.trj-stat { padding: 0 12px; border-right: 1px solid var(--line); min-width: 0; }
.trj-stat:first-child { padding-left: 0; }
.trj-stat:last-child { border-right: 0; }
.trj-stat small { display: block; font-size: 8px; letter-spacing: .16em; color: var(--dim); margin-bottom: 5px; }
.trj-stat strong { font-family: var(--disp); font-size: 15px; font-weight: 800; color: var(--txt); }
.trj-stat strong.g { color: var(--acc); }
.trj-stat strong.r { color: var(--red); }

.trj-metrics { display: flex; margin-top: 4px; }
.trj-metric { padding-right: 26px; margin-right: 26px; border-right: 1px solid var(--line); }
.trj-metric:last-child { border: 0; margin: 0; padding: 0; }
.trj-metric b { display: block; font-family: var(--disp); font-size: 24px; font-weight: 800; color: #eafff5; line-height: 1; }
.trj-metric small { display: block; margin-top: 6px; font-size: 9px; letter-spacing: .14em; color: var(--dim); }

/* ═════════ RADAR ═════════ */
.trj-radar-wrap { display: grid; place-items: center; }
.trj-radar { position: relative; width: 200px; height: 200px; border-radius: 50%; overflow: hidden; }
.trj-radar svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.trj-radar-sweep {
  position: absolute; inset: 0; border-radius: 50%;
  background: conic-gradient(from 0deg, rgba(var(--acc-rgb), 0) 0deg, rgba(var(--acc-rgb), .38) 62deg, rgba(var(--acc-rgb), 0) 64deg);
  animation: trj-spin 4.5s linear infinite;
}
.trj-blip { animation: trj-blip 4.5s ease-in-out infinite; }
.trj-radar-foot { display: flex; justify-content: space-between; width: 100%; margin-top: 10px; font-size: 9.5px; color: var(--dim); }
.trj-radar-foot b { color: var(--txt); font-variant-numeric: tabular-nums; }
.trj-radar-foot b.r { color: var(--red); }

/* ═════════ LOG FEED + HEX ═════════ */
.trj-log { height: 218px; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; gap: 3px; mask-image: linear-gradient(to bottom, transparent, #000 28%); -webkit-mask-image: linear-gradient(to bottom, transparent, #000 28%); }
.trj-logln { display: flex; gap: 8px; font-size: 10.5px; line-height: 1.5; animation: trj-in .3s ease both; white-space: nowrap; overflow: hidden; }
.trj-logln time { color: var(--dim2); flex-shrink: 0; }
.trj-logln em { font-style: normal; font-weight: 800; flex-shrink: 0; }
.trj-logln span { overflow: hidden; text-overflow: ellipsis; color: var(--dim); }
.trj-logln.ok em { color: var(--acc); }
.trj-logln.info em { color: var(--alt); }
.trj-logln.warn em { color: var(--amber); }
.trj-logln.err em { color: var(--red); }
.trj-logln.warn span, .trj-logln.err span { color: rgba(213,255,236,.62); }

.trj-hex { font-size: 10.5px; line-height: 1.7; color: var(--dim); overflow: hidden; white-space: nowrap; }
.trj-hex-row { display: flex; gap: 14px; animation: trj-in .35s ease both; }
.trj-hex-row b { color: var(--dim2); font-weight: 500; }
.trj-hex-row i { font-style: normal; color: rgba(var(--acc-rgb), .75); }
.trj-hex-row span { color: rgba(213,255,236,.45); }

/* ═════════ AUTH CARD ═════════ */
.trj-card { position: relative; z-index: 1; width: 100%; max-width: 392px; margin: auto 0; flex-shrink: 0; transition: transform .25s ease-out; will-change: transform; animation: trj-rise .7s .1s cubic-bezier(.16,1,.3,1) both; }
.trj-m-brand { display: none; align-items: center; gap: 12px; margin-bottom: 22px; }
.trj-term-hd { display: flex; align-items: center; gap: 7px; margin-bottom: 22px; }
.trj-term-btn { width: 10px; height: 10px; border-radius: 50%; }
.trj-term-btn.r { background: #ff5f57; box-shadow: 0 0 8px rgba(255,95,87,.5); }
.trj-term-btn.y { background: #febc2e; box-shadow: 0 0 8px rgba(254,188,46,.5); }
.trj-term-btn.g { background: #2acb43; box-shadow: 0 0 8px rgba(42,203,67,.5); }
.trj-term-title { margin-left: 6px; font-size: 9.5px; letter-spacing: .16em; color: var(--dim); }
.trj-term-sec { margin-left: auto; display: flex; align-items: center; gap: 6px; font-size: 9px; color: var(--acc); letter-spacing: .1em; }

.trj-user {
  display: flex; align-items: center; gap: 14px; padding: 15px 16px; position: relative; overflow: hidden;
  border: 1px solid var(--line); border-radius: 6px; background: rgba(var(--acc-rgb), .03);
}
.trj-user::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 1px; background: linear-gradient(to right, transparent, rgba(var(--acc-rgb), .45), transparent); }
.trj-avatar {
  position: relative; width: 50px; height: 50px; flex-shrink: 0; display: grid; place-items: center;
  font-family: var(--disp); font-size: 22px; font-weight: 800; color: var(--acc);
  border: 1px solid var(--line-hi); border-radius: 8px;
  background: linear-gradient(135deg, rgba(var(--acc-rgb), .16), rgba(var(--alt-rgb), .06));
}
.trj-avatar::after {
  content: ''; position: absolute; right: -3px; bottom: -3px; width: 11px; height: 11px; border-radius: 50%;
  background: var(--acc); border: 2px solid var(--void); animation: trj-pulse 2.4s ease-in-out infinite;
}
.trj-welcome { font-size: 15px; font-weight: 700; color: #eafff5; margin-bottom: 6px; }
.trj-pill {
  display: inline-flex; align-items: center; gap: 6px; max-width: 100%;
  font-size: 9.5px; color: var(--acc); padding: 3px 10px; border-radius: 20px;
  background: rgba(var(--acc-rgb), .07); border: 1px solid var(--line);
}
.trj-pill span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.trj-chips { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 8px; }
.trj-chip {
  min-width: 0; padding: 6px 8px; border-radius: 4px; text-align: center;
  background: rgba(255,255,255,.02); border: 1px solid rgba(255,255,255,.04);
}
.trj-chip small { display: block; font-size: 7.5px; letter-spacing: .16em; color: var(--dim2); margin-bottom: 3px; }
.trj-chip b { display: block; font-size: 9px; font-weight: 700; color: var(--dim); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.trj-chip.wide { grid-column: span 3; }
.trj-chip.wide b { color: var(--acc); letter-spacing: .08em; }

.trj-rule { height: 1px; margin: 20px 0; background: linear-gradient(to right, transparent, var(--line-hi), transparent); }
.trj-prompt { font-size: 11px; color: var(--dim); margin-bottom: 14px; min-height: 17px; }
.trj-prompt b { color: var(--acc); font-weight: 700; }
.trj-prompt i { font-style: normal; color: var(--alt); }

/* ═════════ FIELDS ═════════ */
.trj-field { margin-bottom: 14px; }
.trj-label { display: flex; align-items: center; justify-content: space-between; margin-bottom: 7px; font-size: 9px; letter-spacing: .18em; color: var(--dim); }
.trj-label span { color: rgba(var(--acc-rgb), .6); letter-spacing: .08em; font-size: 8.5px; }
.trj-shell { position: relative; display: flex; align-items: center; }
.trj-ico { position: absolute; left: 14px; width: 14px; height: 14px; color: var(--dim2); pointer-events: none; transition: color .2s; }
.trj-shell:focus-within .trj-ico { color: var(--acc); }
.trj-input {
  width: 100%; height: 50px; padding: 0 48px 0 42px; outline: none;
  background: rgba(2,8,6,.7); color: var(--txt); font-family: var(--mono); font-size: 13px; letter-spacing: .02em;
  border: 1px solid rgba(255,255,255,.07); border-radius: 4px; transition: all .2s;
}
.trj-input::placeholder { color: var(--dim2); font-size: 11.5px; letter-spacing: .04em; }
.trj-input:hover:not([readonly]):not(:disabled) { border-color: rgba(var(--acc-rgb), .25); }
.trj-input:focus { border-color: var(--acc); background: rgba(var(--acc-rgb), .035); box-shadow: 0 0 0 3px rgba(var(--acc-rgb), .1), 0 0 24px rgba(var(--acc-rgb), .08); }
.trj-input[readonly] { color: var(--dim); border-color: var(--line); cursor: default; }
.trj-input:disabled { opacity: .4; cursor: not-allowed; }
.trj-input.bad { border-color: rgba(255,59,92,.6); box-shadow: 0 0 0 3px rgba(255,59,92,.08); }
.trj-eye {
  position: absolute; right: 8px; width: 32px; height: 32px; display: grid; place-items: center;
  background: transparent; border: 0; border-radius: 3px; color: var(--dim2); cursor: pointer; transition: all .15s;
}
.trj-eye:hover { color: var(--acc); background: rgba(var(--acc-rgb), .08); }
.trj-eye svg { width: 14px; height: 14px; }

.trj-echo { display: flex; gap: 2px; margin-top: 8px; height: 6px; }
.trj-echo i { flex: 1; border-radius: 1px; background: rgba(255,255,255,.05); transition: background .2s, box-shadow .2s; }
.trj-echo i.on { background: var(--acc); box-shadow: 0 0 6px rgba(var(--acc-rgb), .6); }
.trj-meter { display: flex; align-items: center; gap: 10px; margin-top: 9px; font-size: 9px; }
.trj-meter-bars { display: flex; gap: 3px; flex: 1; }
.trj-meter-bars i { flex: 1; height: 3px; border-radius: 2px; background: rgba(255,255,255,.06); transition: background .3s; }
.trj-meter.l1 .trj-meter-bars i.on { background: var(--red); }
.trj-meter.l2 .trj-meter-bars i.on { background: var(--amber); }
.trj-meter.l3 .trj-meter-bars i.on { background: var(--acc); }
.trj-meter.l4 .trj-meter-bars i.on { background: var(--alt); box-shadow: 0 0 8px var(--alt); }
.trj-meter b { letter-spacing: .12em; white-space: nowrap; }
.trj-meter.l1 b { color: var(--red); } .trj-meter.l2 b { color: var(--amber); }
.trj-meter.l3 b { color: var(--acc); } .trj-meter.l4 b { color: var(--alt); }
.trj-meter small { color: var(--dim2); white-space: nowrap; }

.trj-caps {
  display: flex; align-items: center; gap: 8px; margin-top: 8px; padding: 7px 10px;
  font-size: 9.5px; color: var(--amber); border-radius: 3px;
  background: rgba(255,176,0,.07); border: 1px solid rgba(255,176,0,.25); animation: trj-in .25s ease both;
}
.trj-caps svg { width: 12px; height: 12px; flex-shrink: 0; }

.trj-attempts { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; font-size: 9.5px; color: var(--dim); }
.trj-pips { display: flex; gap: 5px; }
.trj-pips i { width: 16px; height: 5px; border-radius: 2px; background: rgba(255,255,255,.07); transition: all .25s; }
.trj-pips i.used { background: var(--red); box-shadow: 0 0 8px rgba(255,59,92,.7); }

.trj-lock {
  margin-bottom: 14px; padding: 12px 14px; border-radius: 4px; text-align: center;
  background: rgba(255,59,92,.07); border: 1px solid rgba(255,59,92,.35); animation: trj-lockpulse 1.4s ease-in-out infinite;
}
.trj-lock small { display: block; font-size: 9px; letter-spacing: .2em; color: var(--red); margin-bottom: 4px; }
.trj-lock b { font-family: var(--disp); font-size: 26px; color: #ffd6dd; font-variant-numeric: tabular-nums; }

.trj-error {
  display: flex; align-items: flex-start; gap: 10px; margin-bottom: 14px; padding: 11px 13px; border-radius: 4px;
  font-size: 10.5px; line-height: 1.55; color: #ff8fa3;
  background: rgba(255,59,92,.07); border: 1px solid rgba(255,59,92,.28); animation: trj-shake .4s ease;
}
.trj-error svg { width: 13px; height: 13px; flex-shrink: 0; margin-top: 2px; }
.trj-note {
  display: flex; gap: 9px; margin-bottom: 14px; padding: 10px 12px; border-radius: 4px;
  font-size: 9.5px; line-height: 1.7; color: var(--dim);
  background: rgba(var(--acc-rgb), .025); border: 1px solid var(--line);
}
.trj-note svg { width: 11px; height: 11px; flex-shrink: 0; margin-top: 3px; color: var(--acc); opacity: .6; }

/* ═════════ BUTTON ═════════ */
.trj-btn {
  position: relative; width: 100%; height: 52px; overflow: hidden; cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: 10px;
  font-size: 12.5px; font-weight: 800; letter-spacing: .2em; color: #021008;
  background: linear-gradient(135deg, var(--acc), rgba(var(--acc-rgb), .72));
  border: 0; border-radius: 4px; transition: all .2s;
  clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px));
}
.trj-btn::after {
  content: ''; position: absolute; top: 0; bottom: 0; width: 60px; left: -80px;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.45), transparent);
  transform: skewX(-20deg); animation: trj-shine 3.8s ease-in-out infinite;
}
.trj-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.12); box-shadow: 0 10px 36px rgba(var(--acc-rgb), .35); }
.trj-btn:active:not(:disabled) { transform: scale(.985); }
.trj-btn:disabled { cursor: not-allowed; filter: grayscale(.7) brightness(.55); }
.trj-btn.locked { background: linear-gradient(135deg, var(--red), #8a1830); color: #ffe5ea; }
.trj-btn svg { width: 16px; height: 16px; }

/* auth sequence */
.trj-seq { margin-top: 14px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 4px; background: rgba(2,8,6,.7); animation: trj-in .25s ease both; }
.trj-seq-row { display: flex; align-items: center; gap: 9px; font-size: 10.5px; line-height: 1.9; color: var(--dim2); }
.trj-seq-row.done { color: var(--dim); }
.trj-seq-row.now { color: var(--txt); }
.trj-seq-row em { font-style: normal; width: 36px; flex-shrink: 0; font-weight: 800; }
.trj-seq-row.done em { color: var(--acc); }
.trj-seq-row.now em { color: var(--alt); }
.trj-bar { height: 4px; margin-top: 10px; border-radius: 2px; background: rgba(255,255,255,.06); overflow: hidden; }
.trj-bar i { display: block; height: 100%; background: linear-gradient(90deg, var(--acc), var(--alt)); box-shadow: 0 0 12px var(--acc); transition: width .4s ease; }

.trj-foot { margin-top: 20px; display: flex; flex-direction: column; align-items: center; gap: 9px; }
.trj-foot-row { display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; font-size: 9px; color: var(--dim2); }
.trj-foot-row kbd {
  font-family: var(--mono); font-size: 9px; padding: 1px 6px; color: var(--dim);
  border: 1px solid var(--line); border-bottom-width: 2px; border-radius: 3px; background: rgba(var(--acc-rgb), .04);
}
.trj-foot small { font-size: 8.5px; color: rgba(255,255,255,.12); letter-spacing: .06em; text-align: center; }
.trj-foot small em { font-style: normal; color: rgba(var(--acc-rgb), .45); }

/* ═════════ OVERLAYS ═════════ */
.trj-boot {
  position: fixed; inset: 0; z-index: 2000; display: grid; place-items: center; cursor: pointer;
  background: #010403; transition: opacity .4s;
}
.trj-boot.out { opacity: 0; pointer-events: none; }
.trj-boot-box { width: min(640px, 92%); }
.trj-boot-logo { color: var(--acc); font-size: clamp(8px, 2.2vw, 13px); line-height: 1.15; margin-bottom: 18px; text-shadow: 0 0 14px rgba(var(--acc-rgb), .7); white-space: pre; overflow: hidden; }
.trj-boot-ln { display: flex; gap: 8px; margin: 5px 0; font-size: 12px; align-items: baseline; color: #8fffc8; animation: trj-in .2s ease both; }
.trj-boot-ln u { text-decoration: none; color: var(--dim); width: 58px; flex-shrink: 0; }
.trj-boot-ln i { flex: 1; border-bottom: 1px dotted rgba(var(--acc-rgb), .25); transform: translateY(-3px); }
.trj-boot-ln b { color: var(--acc); }
.trj-boot-ln b.warn { color: var(--amber); }
.trj-boot-bar { height: 3px; margin-top: 18px; background: rgba(255,255,255,.07); }
.trj-boot-bar i { display: block; height: 100%; background: var(--acc); box-shadow: 0 0 12px var(--acc); transition: width .2s linear; }
.trj-boot-hint { margin-top: 16px; font-size: 9px; letter-spacing: .14em; color: var(--dim2); }

.trj-modal {
  position: fixed; inset: 0; z-index: 1500; display: grid; place-items: center; padding: 20px;
  background: rgba(1,4,3,.88); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); animation: trj-fade .18s ease both;
}
.trj-modal .trj-panel { width: min(620px, 100%); max-height: 86vh; overflow: auto; border-color: var(--line-hi); }
.trj-help-grid { display: grid; gap: 7px; }
.trj-help-row { display: flex; align-items: baseline; gap: 10px; font-size: 11px; }
.trj-help-row kbd {
  font-family: var(--mono); font-size: 10px; padding: 1px 7px; color: var(--txt); white-space: nowrap;
  border: 1px solid var(--line-hi); border-bottom-width: 2px; border-radius: 3px; background: rgba(var(--acc-rgb), .06);
}
.trj-help-row i { flex: 1; border-bottom: 1px dotted var(--line); transform: translateY(-3px); }
.trj-help-row span { color: var(--dim); text-align: right; }

.trj-xbtn { background: none; border: 0; color: var(--dim); cursor: pointer; display: grid; place-items: center; padding: 2px; }
.trj-xbtn:hover { color: var(--red); }
.trj-xbtn svg { width: 14px; height: 14px; }

.trj-console { height: 330px; overflow-y: auto; font-size: 11.5px; line-height: 1.6; padding-right: 4px; }
.trj-cl { white-space: pre-wrap; word-break: break-word; color: var(--dim); }
.trj-cl.cmd { color: var(--alt); } .trj-cl.ok { color: var(--acc); }
.trj-cl.err { color: var(--red); } .trj-cl.warn { color: var(--amber); }
.trj-cl.out { color: var(--txt); }
.trj-cprompt { display: flex; align-items: center; gap: 8px; margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--line); font-size: 12px; }
.trj-cprompt span { color: var(--acc); white-space: nowrap; }
.trj-cprompt input { flex: 1; min-width: 0; background: transparent; border: 0; outline: none; color: #eafff5; font-family: var(--mono); font-size: 12px; caret-color: var(--acc); }

.trj-verdict {
  position: fixed; inset: 0; z-index: 1800; display: grid; place-items: center; text-align: center; padding: 20px;
  animation: trj-fade .2s ease both;
}
.trj-verdict.granted { background: radial-gradient(circle at center, rgba(var(--acc-rgb), .18), rgba(1,4,3,.96) 62%); }
.trj-verdict.denied  { background: radial-gradient(circle at center, rgba(255,59,92,.22), rgba(8,1,2,.96) 62%); }
.trj-verdict h2 { font-family: var(--disp); font-weight: 900; font-size: clamp(30px, 7vw, 74px); letter-spacing: .06em; line-height: 1.05; }
.trj-verdict.granted h2 { color: var(--acc); text-shadow: 0 0 34px var(--acc), 0 0 80px rgba(var(--acc-rgb), .5); }
.trj-verdict.denied h2  { color: var(--red); text-shadow: 0 0 34px var(--red), 0 0 80px rgba(255,59,92,.5); animation: trj-shake .5s ease; }
.trj-verdict p { margin-top: 18px; font-size: 12px; letter-spacing: .18em; color: var(--dim); }
.trj-verdict-bar { width: min(380px, 80vw); height: 3px; margin: 22px auto 0; background: rgba(255,255,255,.08); overflow: hidden; }
.trj-verdict-bar i { display: block; height: 100%; background: var(--acc); box-shadow: 0 0 14px var(--acc); animation: trj-fill var(--ms, 1.9s) linear both; }
.trj-ring {
  position: absolute; width: 120px; height: 120px; border-radius: 50%; border: 2px solid var(--acc);
  animation: trj-ring 1.4s ease-out infinite; opacity: 0;
}
.trj-ring:nth-child(2) { animation-delay: .45s; }
.trj-ring:nth-child(3) { animation-delay: .9s; }

.trj-toasts { position: fixed; right: 16px; bottom: 16px; z-index: 1900; display: flex; flex-direction: column; gap: 8px; pointer-events: none; }
.trj-toast {
  min-width: 220px; max-width: 340px; padding: 9px 13px; font-size: 10.5px; border-radius: 3px;
  background: rgba(2,8,6,.96); border: 1px solid var(--line-hi); color: var(--acc); animation: trj-toast .28s cubic-bezier(.16,1,.3,1) both;
}
.trj-toast.err { color: var(--red); border-color: rgba(255,59,92,.5); }
.trj-toast.warn { color: var(--amber); border-color: rgba(255,176,0,.45); }
.trj-god {
  position: fixed; top: 46px; left: 50%; transform: translateX(-50%); z-index: 400;
  padding: 4px 14px; font-size: 9.5px; font-weight: 800; letter-spacing: .3em; color: var(--red);
  border: 1px solid rgba(255,59,92,.5); background: rgba(255,59,92,.08); animation: trj-pulse 1.4s ease-in-out infinite;
}

/* ═════════ KEYFRAMES ═════════ */
@keyframes trj-float-a { 0%,100% { transform: translate(0,0) scale(1); } 33% { transform: translate(60px,-70px) scale(1.08); } 66% { transform: translate(-30px,50px) scale(.95); } }
@keyframes trj-float-b { 0%,100% { transform: translate(0,0) scale(1); } 40% { transform: translate(-50px,60px) scale(1.1); } 70% { transform: translate(30px,-40px) scale(.96); } }
@keyframes trj-sweep { to { transform: translateY(calc(100vh + 160px)); } }
@keyframes trj-flicker { 0%,92%,100% { opacity: .35; } 93% { opacity: 1; } 95% { opacity: .2; } 97% { opacity: .8; } }
@keyframes trj-screen-glitch {
  0% { transform: translate(0,0); filter: none; }
  20% { transform: translate(-4px,1px); filter: hue-rotate(40deg) saturate(2); }
  40% { transform: translate(5px,-1px); filter: hue-rotate(-40deg); }
  60% { transform: translate(-2px,2px); filter: contrast(1.4); }
  100% { transform: translate(0,0); filter: none; }
}
@keyframes trj-pulse { 0%,100% { opacity: 1; box-shadow: 0 0 6px var(--acc); } 50% { opacity: .7; box-shadow: 0 0 18px var(--acc), 0 0 30px rgba(var(--acc-rgb), .3); } }
@keyframes trj-ticker { to { transform: translateX(-50%); } }
@keyframes trj-blink { 50% { opacity: 0; } }
@keyframes trj-rise { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: none; } }
@keyframes trj-in { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: none; } }
@keyframes trj-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes trj-toast { from { opacity: 0; transform: translateX(24px); } to { opacity: 1; transform: none; } }
@keyframes trj-draw { to { stroke-dashoffset: 0; } }
@keyframes trj-candle { from { opacity: 0; transform: scaleY(0); } to { opacity: 1; transform: scaleY(1); } }
@keyframes trj-spin { to { transform: rotate(360deg); } }
@keyframes trj-blip { 0%,100% { opacity: .15; } 8% { opacity: 1; } 40% { opacity: .35; } }
@keyframes trj-up { 0% { color: var(--acc); text-shadow: 0 0 18px var(--acc); } 100% { color: #f0fff8; } }
@keyframes trj-dn { 0% { color: var(--red); text-shadow: 0 0 18px var(--red); } 100% { color: #f0fff8; } }
@keyframes trj-shine { 0%,65% { left: -80px; } 100% { left: 120%; } }
@keyframes trj-shake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-6px); } 40% { transform: translateX(6px); } 60% { transform: translateX(-3px); } 80% { transform: translateX(3px); } }
@keyframes trj-lockpulse { 0%,100% { box-shadow: 0 0 0 0 rgba(255,59,92,.35); } 50% { box-shadow: 0 0 0 6px rgba(255,59,92,0); } }
@keyframes trj-fill { from { width: 0; } to { width: 100%; } }
@keyframes trj-ring { 0% { transform: scale(.4); opacity: .8; } 100% { transform: scale(4.2); opacity: 0; } }
@keyframes trj-g1 { 0%,90%,100% { opacity: 0; transform: none; } 91% { opacity: .9; transform: translate(-4px,0); clip-path: inset(8% 0 58% 0); } 94% { opacity: .9; transform: translate(4px,1px); clip-path: inset(62% 0 6% 0); } 97% { opacity: 0; } }
@keyframes trj-g2 { 0%,91%,100% { opacity: 0; transform: none; } 92% { opacity: .9; transform: translate(4px,0); clip-path: inset(40% 0 30% 0); } 95% { opacity: .9; transform: translate(-4px,-1px); clip-path: inset(5% 0 70% 0); } 98% { opacity: 0; } }

/* ═════════ RESPONSIVE ═════════ */
@media (max-width: 1180px) {
  .trj-left { padding: 40px 36px 56px 40px; }
  .trj-row2 { grid-template-columns: 1fr; }
}
@media (max-width: 1024px) {
  .trj-left, .trj-seam { display: none; }
  .trj-right { width: 100%; }
  .trj-m-brand { display: flex; }
}
@media (max-width: 560px) {
  .trj-right { padding: 20px 16px; align-items: flex-start; }
  .trj-status-time, .trj-ctl.hide-sm { display: none; }
  .trj-status { padding: 0 12px; }
}
@media (max-height: 760px) {
  .trj-rule { margin: 14px 0; }
  .trj-term-hd { margin-bottom: 14px; }
}
@media (prefers-reduced-motion: reduce) {
  .trj-root *, .trj-root *::before, .trj-root *::after { animation: none !important; transition: none !important; }
}
`;

/* ═══════════════════════════ ICONS ═══════════════════════════ */
const ICONS = {
  rain:   <path d="M6 3v6M6 13v3M12 6v8M12 18v3M18 3v4M18 11v7" />,
  crt:    <><rect x="2" y="4" width="20" height="14" rx="2" /><path d="M8 21h8M12 18v3" /></>,
  sound:  <><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /></>,
  mute:   <><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="m22 9-6 6M16 9l6 6" /></>,
  term:   <><polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" /></>,
  help:   <><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /></>,
  mail:   <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></>,
  lock:   <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
  eye:    <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><line x1="1" y1="1" x2="23" y2="23" /></>,
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  alert:  <><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></>,
  caps:   <path d="M12 4 4 13h5v7h6v-7h5z" />,
  arrow:  <path d="M5 12h14M13 6l6 6-6 6" />,
  x:      <path d="M18 6 6 18M6 6l12 12" />,
  chart:  <><polyline points="2,18 7,10 12,14 17,6 22,9" /><circle cx="22" cy="9" r="2" fill="currentColor" /></>,
};

function Icon({ name, size, className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      width={size}
      height={size}
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

const Corners = () => (
  <>
    <i className="trj-corner tl" /><i className="trj-corner tr" />
    <i className="trj-corner bl" /><i className="trj-corner br" />
  </>
);

function Panel({ title, tag, live, children, style }) {
  return (
    <section className="trj-panel" style={style}>
      <Corners />
      <header className="trj-ph">
        <span className="trj-pt"><b>//</b>{title}</span>
        {tag && <span className={`trj-tag${live ? ' live' : ''}`}>{tag}</span>}
      </header>
      {children}
    </section>
  );
}

/* ═══════════════════════════ MATRIX RAIN ═══════════════════════════ */
function MatrixRain({ on, color, speed = 1 }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || REDUCED || !on) return undefined;
    const ctx = canvas.getContext('2d');
    const chars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789ABCDEF$%#<>{}[]/+=*';
    const size = 15;
    let cols = 0, drops = [], w = 0, h = 0, raf = 0, last = 0;

    const resize = () => {
      w = canvas.width = canvas.clientWidth || window.innerWidth;
      h = canvas.height = canvas.clientHeight || window.innerHeight;
      cols = Math.floor(w / size);
      drops = Array.from({ length: cols }, () => Math.random() * -60);
    };
    resize();
    window.addEventListener('resize', resize);

    const frame = 60 / speed;
    const draw = (t) => {
      raf = requestAnimationFrame(draw);
      if (document.hidden || t - last < frame) return;
      last = t;
      ctx.fillStyle = 'rgba(2,6,5,0.13)';
      ctx.fillRect(0, 0, w, h);
      ctx.font = `${size}px monospace`;
      for (let i = 0; i < cols; i += 1) {
        const y = drops[i] * size;
        if (y > 0) {
          ctx.fillStyle = Math.random() > 0.975 ? '#eafff5' : color;
          ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * size, y);
        }
        if (y > h && Math.random() > 0.975) drops[i] = 0;
        drops[i] += 1;
      }
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [on, color, speed]);

  return <canvas ref={ref} className={`trj-rain${on ? '' : ' off'}`} aria-hidden="true" />;
}

/* ═══════════════════════════ BOOT SCREEN ═══════════════════════════ */
function BootScreen({ onDone }) {
  const [n, setN] = useState(0);
  const [out, setOut] = useState(false);
  const doneRef = useRef(false);
  const cb = useRef(onDone);
  cb.current = onDone;

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setOut(true);
    setTimeout(() => cb.current(), 420);
  }, []);

  useEffect(() => {
    Sfx.boot();
    const id = setInterval(() => setN((x) => x + 1), 230);
    const onKey = () => finish();
    window.addEventListener('keydown', onKey);
    return () => { clearInterval(id); window.removeEventListener('keydown', onKey); };
  }, [finish]);

  useEffect(() => { if (n >= BOOT_LINES.length + 3) finish(); }, [n, finish]);

  const shown = BOOT_LINES.slice(0, Math.min(n, BOOT_LINES.length));
  const pctDone = Math.min(100, Math.round((n / (BOOT_LINES.length + 2)) * 100));

  return (
    <div className={`trj-boot${out ? ' out' : ''}`} onClick={finish} role="presentation">
      <div className="trj-boot-box">
        <pre className="trj-boot-logo">{ASCII_LOGO.join('\n')}</pre>
        {shown.map(([tag, text, state]) => (
          <div className="trj-boot-ln" key={tag}>
            <u>[{tag}]</u><span>{text}</span><i />
            <b className={state === 'LOCKED' ? 'warn' : ''}>[ {state} ]</b>
          </div>
        ))}
        {n > BOOT_LINES.length && (
          <div className="trj-boot-ln" style={{ marginTop: 14, fontSize: 14, fontWeight: 800, letterSpacing: '.28em', color: 'var(--acc)' }}>
            AUTH TERMINAL READY<span className="trj-caret" />
          </div>
        )}
        <div className="trj-boot-bar"><i style={{ width: `${pctDone}%` }} /></div>
        <div className="trj-boot-hint">CLICK OR PRESS ANY KEY TO SKIP</div>
      </div>
    </div>
  );
}

/* ═══════════════════════════ TOP BAR PIECES ═══════════════════════════ */
function StatusClock() {
  const now = useClock(1000);
  return (
    <span className="trj-status-time">
      {pad(now.getHours())}:{pad(now.getMinutes())}:{pad(now.getSeconds())}
    </span>
  );
}

function TickerStrip() {
  const items = useMemo(() => [...TICKERS, ...TICKERS], []);
  return (
    <div className="trj-ticker" aria-hidden="true">
      <div className="trj-ticker-track">
        {items.map((t, i) => (
          <span key={i} className={`trj-tick ${t.up ? 'up' : 'dn'}`}>
            <b>{t.sym}</b><i>{t.price}</i><em>{t.up ? '▲' : '▼'} {t.chg}</em><u>///</u>
          </span>
        ))}
      </div>
    </div>
  );
}

function CtlButton({ title, on, onClick, className = '', children }) {
  return (
    <button type="button" className={`trj-ctl${on ? ' on' : ''} ${className}`} title={title} aria-label={title} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}

/* ═══════════════════════════ EQUITY WIDGET ═══════════════════════════ */
function EquityWidget() {
  const [price, setPrice] = useState(84231.4);
  const [dir, setDir] = useState('');

  useEffect(() => {
    const id = setInterval(() => {
      const d = (Math.random() - 0.45) * 140;
      setDir(d >= 0 ? 'up' : 'dn');
      setPrice((p) => Math.max(1000, +(p + d).toFixed(2)));
    }, 2600);
    return () => clearInterval(id);
  }, []);

  const W = 560, H = 124, PAD = 10;
  const geo = useMemo(() => {
    const slotW = (W - PAD * 2) / CANDLES.length;
    const maxH = Math.max(...CANDLES.map((c) => c.h));
    const scale = (v) => H - (v / maxH) * (H - 8) - 4;
    const midX = (i) => PAD + i * slotW + slotW / 2;
    const pts = CANDLES.map((c, i) => [midX(i), scale((c.o + c.c) / 2)]);
    const line = pts.reduce((acc, [x, y], i) => {
      if (i === 0) return `M ${x} ${y}`;
      const [px, py] = pts[i - 1];
      const cx = (px + x) / 2;
      return `${acc} C ${cx} ${py}, ${cx} ${y}, ${x} ${y}`;
    }, '');
    const area = `${line} L ${pts[pts.length - 1][0]} ${H} L ${pts[0][0]} ${H} Z`;
    const rng = mulberry32(42);
    const vols = CANDLES.map((c) => Math.abs(c.h - c.l) * (rng() * 0.5 + 0.5));
    return { scale, midX, line, area, vols, maxV: Math.max(...vols) };
  }, []);

  const money = price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <Panel title="EQUITY_CURVE" tag="DEMO DATA" live>
      <div className="trj-eq-hd">
        <div>
          <div className="trj-eq-label">PORTFOLIO EQUITY</div>
          <div key={price} className={`trj-eq-price ${dir}`}>${money}</div>
        </div>
        <div>
          <span className="trj-badge">+18.4% MTD</span>
          <div className="trj-tabs">
            {['1D', '1W', '1M'].map((l, i) => <span key={l} className={i === 2 ? 'on' : ''}>{l}</span>)}
          </div>
        </div>
      </div>

      <svg className="trj-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <linearGradient id="trj-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--acc)', stopOpacity: 0.22 }} />
            <stop offset="100%" style={{ stopColor: 'var(--acc)', stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        <path d={geo.area} fill="url(#trj-area)" />
        <path className="line" d={geo.line} fill="none" strokeWidth="1.6" style={{ stroke: 'var(--acc)', opacity: 0.55 }} />
        {CANDLES.map((c, i) => {
          const x = geo.midX(i);
          const col = c.bull ? 'var(--acc)' : 'var(--red)';
          const top = geo.scale(Math.max(c.o, c.c));
          const bh = Math.max(Math.abs(geo.scale(c.o) - geo.scale(c.c)), 2);
          return (
            <g key={i} className="candle" style={{ animationDelay: `${0.3 + i * 0.045}s` }}>
              <line x1={x} y1={geo.scale(c.h)} x2={x} y2={geo.scale(c.l)} style={{ stroke: col }} strokeWidth="1" opacity="0.45" />
              <rect x={x - 5} y={top} width="10" height={bh} rx="1.5" style={{ fill: col }} opacity="0.85" />
            </g>
          );
        })}
      </svg>

      <div className="trj-vol" aria-hidden="true">
        {CANDLES.map((c, i) => (
          <i
            key={i}
            style={{
              height: `${(geo.vols[i] / geo.maxV) * 100}%`,
              background: c.bull ? 'rgba(var(--acc-rgb), .28)' : 'rgba(255,59,92,.24)',
              animationDelay: `${0.3 + i * 0.045}s`,
            }}
          />
        ))}
      </div>

      <div className="trj-stats">
        {[['WIN RATE', '67.3%', 'g'], ['PROFIT F.', '2.41', 'g'], ['MAX DD', '-4.2%', 'r'], ['TRADES', '2,840', '']].map(([l, v, c]) => (
          <div key={l} className="trj-stat"><small>{l}</small><strong className={c}>{v}</strong></div>
        ))}
      </div>
    </Panel>
  );
}

/* ═══════════════════════════ THREAT RADAR ═══════════════════════════ */
function Radar({ blocked }) {
  const blips = useMemo(() => {
    const rng = mulberry32(11);
    return Array.from({ length: 8 }, (_, i) => {
      const deg = rng() * 360;
      const dist = 0.28 + rng() * 0.62;
      const rad = (deg * Math.PI) / 180;
      return {
        id: i,
        x: Math.sin(rad) * dist * 94,
        y: -Math.cos(rad) * dist * 94,
        hostile: rng() > 0.55,
        delay: (((deg - 62 + 360) % 360) / 360) * 4.5,
      };
    });
  }, []);
  const hostile = blips.filter((b) => b.hostile).length;

  return (
    <Panel title="THREAT_RADAR" tag="SIMULATED" live>
      <div className="trj-radar-wrap">
        <div className="trj-radar">
          <svg viewBox="-100 -100 200 200" aria-hidden="true">
            {[95, 70, 45, 20].map((r) => (
              <circle key={r} r={r} fill="none" strokeWidth="0.6" style={{ stroke: 'rgba(var(--acc-rgb), .3)' }} />
            ))}
            <path d="M-95 0H95M0 -95V95" strokeWidth="0.5" style={{ stroke: 'rgba(var(--acc-rgb), .22)' }} />
            <path d="M-67 -67 67 67M-67 67 67 -67" strokeWidth="0.4" style={{ stroke: 'rgba(var(--acc-rgb), .12)' }} />
            {blips.map((b) => (
              <g key={b.id} className="trj-blip" style={{ animationDelay: `${b.delay}s` }}>
                <circle cx={b.x} cy={b.y} r="2.8" style={{ fill: b.hostile ? 'var(--red)' : 'var(--acc)' }} />
                <circle cx={b.x} cy={b.y} r="6" fill="none" strokeWidth="0.6" style={{ stroke: b.hostile ? 'var(--red)' : 'var(--acc)' }} />
              </g>
            ))}
            <circle r="2" style={{ fill: 'var(--acc)' }} />
          </svg>
          <div className="trj-radar-sweep" />
        </div>
        <div className="trj-radar-foot">
          <span>TARGETS <b>{blips.length}</b></span>
          <span>HOSTILE <b className="r">{hostile}</b></span>
          <span>BLOCKED <b>{blocked}</b></span>
        </div>
      </div>
    </Panel>
  );
}

/* ═══════════════════════════ EVENT FEED ═══════════════════════════ */
const LOG_TAG = { ok: '+', info: 'i', warn: '!', err: 'x' };

function LogFeed({ logs }) {
  return (
    <Panel title="EVENT_FEED" tag="SIMULATED" live>
      <div className="trj-log" role="log" aria-live="off">
        {logs.slice(-12).map((l) => (
          <div key={l.id} className={`trj-logln ${l.type}`}>
            <time>{l.t}</time><em>[{LOG_TAG[l.type] || 'i'}]</em><span>{l.text}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* ═══════════════════════════ HEX STREAM ═══════════════════════════ */
const makeHexRow = () => {
  const bytes = Array.from({ length: 8 }, () => rnd(0, 255));
  return {
    id: Math.random(),
    addr: hex(rnd(0, 0xffffff), 6),
    hex: bytes.map((b) => hex(b)).join(' '),
    ascii: bytes.map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join(''),
  };
};

function HexStream() {
  const [rows, setRows] = useState(() => Array.from({ length: 6 }, makeHexRow));
  useEffect(() => {
    if (REDUCED) return undefined;
    const id = setInterval(() => setRows((r) => [...r.slice(1), makeHexRow()]), 700);
    return () => clearInterval(id);
  }, []);
  return (
    <Panel title="PACKET_DUMP" tag="SIMULATED" live>
      <div className="trj-hex" aria-hidden="true">
        {rows.map((r) => (
          <div key={r.id} className="trj-hex-row">
            <b>0x{r.addr}</b><i>{r.hex}</i><span>|{r.ascii}|</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* ═══════════════════════════ MODALS ═══════════════════════════ */
function HelpModal({ onClose }) {
  return (
    <div className="trj-modal" onClick={onClose} role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
      <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(620px, 100%)' }}>
        <Panel title="MAN access_terminal(1)" tag="ESC TO CLOSE">
          <div className="trj-help-grid">
            {SHORTCUTS.map(([k, d]) => (
              <div key={k} className="trj-help-row"><kbd>{k}</kbd><i /><span>{d}</span></div>
            ))}
          </div>
          <div className="trj-rule" />
          <div className="trj-help-row">
            <kbd>themes</kbd><i /><span>{THEME_KEYS.map((k) => THEMES[k].name.toLowerCase()).join(' · ')}</span>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function ConsoleModal({ onClose, api }) {
  const [lines, setLines] = useState([
    { id: 1, type: 'ok',   text: 'HX console ready — type "help" for commands.' },
    { id: 2, type: 'warn', text: 'note: the console cannot bypass authentication.' },
  ]);
  const [val, setVal] = useState('');
  const hist = useRef([]);
  const hi = useRef(-1);
  const idRef = useRef(10);
  const inputRef = useRef(null);
  const bodyRef = useRef(null);
  const timers = useRef([]);

  const add = useCallback((type, text) => {
    idRef.current += 1;
    setLines((p) => [...p.slice(-120), { id: idRef.current, type, text }]);
  }, []);
  const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)); };

  useEffect(() => { inputRef.current?.focus(); return () => timers.current.forEach(clearTimeout); }, []);
  useEffect(() => { if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight; }, [lines]);

  const flag = (arg, current) => (arg === 'on' ? true : arg === 'off' ? false : !current);

  const run = (raw) => {
    add('cmd', `guest@journal:~$ ${raw}`);
    const [cmd, ...args] = raw.trim().split(/\s+/);
    const a0 = (args[0] || '').toLowerCase();
    const fp = api.fingerprint;
    switch (cmd.toLowerCase()) {
      case 'help':
        [
          'commands:',
          '  theme <matrix|cyber|amber|blood|violet>',
          '  matrix [on|off]      crt [on|off]      sound [on|off]',
          '  whoami · date · uname · neofetch · fingerprint',
          '  scan · ping · ls · cat <file> · focus · konami',
          '  clear · exit',
        ].forEach((l) => add('info', l));
        break;
      case 'clear': setLines([]); break;
      case 'theme':
        if (!THEMES[a0]) { add('err', `usage: theme <${THEME_KEYS.join('|')}>`); break; }
        api.setTheme(a0); add('ok', `theme → ${THEMES[a0].name}`); break;
      case 'matrix': { const v = flag(a0, api.state.matrix); api.setMatrix(v); add('ok', `matrix rain ${v ? 'ON' : 'OFF'}`); break; }
      case 'crt':    { const v = flag(a0, api.state.crt);    api.setCrt(v);    add('ok', `crt effects ${v ? 'ON' : 'OFF'}`); break; }
      case 'sound':  { const v = flag(a0, api.state.sound);  api.setSound(v);  add('ok', `sound ${v ? 'ON' : 'OFF'}`); break; }
      case 'whoami': add('out', `guest — authenticate to become ${api.user}`); break;
      case 'date': add('out', new Date().toString()); break;
      case 'uname': add('out', `HX-Kernel 6.1.0-hx ${fp.platform} (browser sandbox)`); break;
      case 'fingerprint': add('out', `session id ${fp.id}  (hash of ua/screen/tz/cores — computed locally)`); break;
      case 'neofetch':
        [
          '   ▄▄▄▄▄▄▄▄    guest@journal',
          '  █ HX//TRJ █   ─────────────',
          `  █▄▄▄▄▄▄▄▄█   shell    : trj-sh 1.0`,
          `   ▀▀▀▀▀▀▀▀    host     : ${fp.browser} / ${fp.platform}`,
          `               screen   : ${fp.screen}`,
          `               cores    : ${fp.cores}`,
          `               timezone : ${fp.tz}`,
          `               theme    : ${THEMES[api.state.theme].name}`,
          `               uptime   : ${api.uptime()}s`,
        ].forEach((l) => add('out', l));
        break;
      case 'scan':
        add('warn', 'simulated scan of localhost — nothing is actually probed');
        [['22/tcp', 'closed'], ['80/tcp', 'filtered'], ['443/tcp', 'open  journal-gateway'], ['3306/tcp', 'closed'], ['8080/tcp', 'filtered']]
          .forEach(([p, s], i) => later(() => add(s.startsWith('open') ? 'ok' : 'info', `  ${p.padEnd(9)} ${s}`), 260 * (i + 1)));
        later(() => add('ok', 'scan complete · 1 open port'), 260 * 6);
        break;
      case 'ping':
        [0, 1, 2].forEach((i) => later(() => add('out', `64 bytes from journal.local: seq=${i} ttl=64 time=${rnd(8, 38)}.${rnd(0, 9)} ms`), 320 * (i + 1)));
        break;
      case 'ls': add('out', 'trades.db   journal.key   README.md'); break;
      case 'cat':
        if (a0 === 'readme.md') { add('out', 'Private journal. Type the password in the form. There is no backdoor here.'); break; }
        if (a0 === 'journal.key' || a0 === 'trades.db') { add('err', `cat: ${a0}: permission denied`); break; }
        add('err', `cat: ${a0 || '(missing operand)'}: no such file`); break;
      case 'sudo': add('warn', 'guest is not in the sudoers file. This incident will be reported (to nobody).'); break;
      case 'hack':
        ['injecting payload…', 'bypassing firewall…', 'decrypting vault…'].forEach((l, i) => later(() => add('warn', l), 420 * (i + 1)));
        later(() => add('err', 'lol no. type the password.'), 420 * 4);
        break;
      case 'focus': api.focusPassword(); onClose(); break;
      case 'konami': api.konami(); add('ok', 'cheat code accepted'); break;
      case 'exit': onClose(); break;
      default: add('err', `command not found: ${cmd} — try "help"`);
    }
  };

  const onKey = (e) => {
    if (e.key === 'Enter') {
      const v = val.trim();
      hi.current = -1; setVal('');
      if (v) { hist.current = [v, ...hist.current].slice(0, 40); run(v); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (hist.current.length) { hi.current = Math.min(hist.current.length - 1, hi.current + 1); setVal(hist.current[hi.current]); }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      hi.current = Math.max(-1, hi.current - 1);
      setVal(hi.current < 0 ? '' : hist.current[hi.current]);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const w = val.trimStart().toLowerCase();
      if (!w || w.includes(' ')) return;
      const m = CONSOLE_COMMANDS.filter((c) => c.startsWith(w));
      if (m.length === 1) setVal(`${m[0]} `);
      else if (m.length > 1) {
        let p = m[0];
        m.forEach((c) => { while (!c.startsWith(p)) p = p.slice(0, -1); });
        setVal(p);
      }
    }
  };

  return (
    <div className="trj-modal" onClick={onClose} role="dialog" aria-modal="true" aria-label="Command console">
      <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(680px, 100%)' }}>
        <Panel
          title="CONSOLE"
          tag="CTRL+K"
          right={null}
        >
          <div className="trj-console" ref={bodyRef}>
            {lines.map((l) => <div key={l.id} className={`trj-cl ${l.type}`}>{l.text}</div>)}
          </div>
          <div className="trj-cprompt">
            <span>guest@journal:~$</span>
            <input
              ref={inputRef}
              value={val}
              onChange={(e) => setVal(e.target.value)}
              onKeyDown={onKey}
              spellCheck={false}
              autoComplete="off"
              placeholder="help · tab to complete · ↑↓ history"
              aria-label="Console input"
            />
          </div>
        </Panel>
      </div>
    </div>
  );
}

/* ═══════════════════════════ VERDICT OVERLAY ═══════════════════════════ */
function Verdict({ kind, ms, sub }) {
  const granted = kind === 'granted';
  const title = useScramble(granted ? 'ACCESS GRANTED' : 'ACCESS DENIED', { speed: 28 });
  return (
    <div className={`trj-verdict ${kind}`} role="status" aria-live="assertive">
      {granted && <><span className="trj-ring" style={{ top: '50%', left: '50%', margin: '-60px 0 0 -60px' }} /><span className="trj-ring" style={{ top: '50%', left: '50%', margin: '-60px 0 0 -60px' }} /><span className="trj-ring" style={{ top: '50%', left: '50%', margin: '-60px 0 0 -60px' }} /></>}
      <div style={{ position: 'relative' }}>
        <h2>{title}</h2>
        <p>{sub}</p>
        {granted && <div className="trj-verdict-bar" style={{ '--ms': `${ms}ms` }}><i /></div>}
      </div>
    </div>
  );
}

function Toasts({ items }) {
  return (
    <div className="trj-toasts" aria-live="polite">
      {items.map((t) => <div key={t.id} className={`trj-toast ${t.type}`}>{t.text}</div>)}
    </div>
  );
}

/* ═══════════════════════════ STYLE INJECTION (HMR-safe) ═══════════════════════════ */
function injectStyles() {
  if (typeof document === 'undefined') return;
  let tag = document.getElementById(STYLE_ID);
  if (!tag) {
    tag = document.createElement('style');
    tag.id = STYLE_ID;
    document.head.appendChild(tag);
  }
  tag.textContent = CSS;
}
injectStyles();

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

/* ════════════════════════════════════════════════════════════
   MAIN COMPONENT
════════════════════════════════════════════════════════════ */
export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, user, loading } = useAuth();
  const from = location.state?.from?.pathname || '/dashboard';

  /* ── form state ── */
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]     = useState(false);
  const [caps, setCaps]         = useState(false);
  const [error, setError]       = useState('');
  const [phase, setPhase]       = useState('idle');   // idle | auth | granted | denied
  const [stage, setStage]       = useState(0);

  /* ── lockout (cosmetic, persisted) ── */
  const [fails, setFails]       = useState(() => parseInt(readLS('trj_fails', '0'), 10) || 0);
  const [lockUntil, setLockUntil] = useState(() => parseInt(readLS('trj_lock', '0'), 10) || 0);
  const [tick, setTick]         = useState(() => Date.now());

  /* ── preferences ── */
  const [themeKey, setThemeKey] = useState(() => (THEMES[readLS('trj_theme', 'matrix')] ? readLS('trj_theme', 'matrix') : 'matrix'));
  const [matrixOn, setMatrixOn] = useState(() => readLS('trj_matrix', '1') === '1');
  const [crtOn, setCrtOn]       = useState(() => readLS('trj_crt', '1') === '1');
  const [soundOn, setSoundOn]   = useState(false);   // never auto-enable audio

  /* ── overlays ── */
  const [booting, setBooting]   = useState(() => !REDUCED && !readSS('trj_boot'));
  const [helpOpen, setHelpOpen] = useState(false);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [god, setGod]           = useState(false);
  const [glitch, setGlitch]     = useState(false);
  const [toasts, setToasts]     = useState([]);

  /* ── refs ── */
  const rootRef   = useRef(null);
  const cardRef   = useRef(null);
  const pwRef     = useRef(null);
  const busyRef   = useRef(false);
  const mounted   = useRef(true);
  const bootedAt  = useRef(Date.now());
  const konami    = useRef([]);
  const toastId   = useRef(0);
  const timers    = useRef([]);

  const theme = THEMES[themeKey];
  const fp = useMemo(getFingerprint, []);
  const feed = useLogFeed();
  const configOk = Boolean(ALLOWED_EMAIL && FIXED_PASSWORD);
  const userName = useMemo(() => (ALLOWED_EMAIL ? String(ALLOWED_EMAIL).split('@')[0] : 'trader'), []);
  const initial  = (userName[0] || 'T').toUpperCase();

  const later = useCallback((fn, ms) => {
    const id = setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  }, []);

  const toast = useCallback((text, type = 'ok') => {
    toastId.current += 1;
    const id = toastId.current;
    setToasts((p) => [...p.slice(-2), { id, text, type }]);
    later(() => setToasts((p) => p.filter((t) => t.id !== id)), 3200);
  }, [later]);

  /* ── lifecycle ── */
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      timers.current.forEach(clearTimeout);
    };
  }, []);

  // already signed in → straight to the app (unless we're mid-animation ourselves)
  useEffect(() => {
    if (!loading && user && !busyRef.current) navigate(from, { replace: true });
  }, [user, loading, navigate, from]);

  // focus the password once the boot screen is gone
  useEffect(() => {
    if (booting) return undefined;
    const id = setTimeout(() => pwRef.current?.focus({ preventScroll: true }), 200);
    return () => clearTimeout(id);
  }, [booting]);

  // persist preferences
  useEffect(() => { writeLS('trj_theme', themeKey); }, [themeKey]);
  useEffect(() => { writeLS('trj_matrix', matrixOn ? '1' : '0'); }, [matrixOn]);
  useEffect(() => { writeLS('trj_crt', crtOn ? '1' : '0'); }, [crtOn]);
  useEffect(() => { Sfx.set(soundOn); }, [soundOn]);

  // lockout countdown ticker
  const lockLeft = Math.max(0, Math.ceil((lockUntil - tick) / 1000));
  useEffect(() => {
    if (lockUntil <= Date.now()) return undefined;
    const id = setInterval(() => {
      const t = Date.now();
      setTick(t);
      if (t >= lockUntil) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [lockUntil]);

  useEffect(() => {
    if (lockUntil && lockLeft === 0 && fails >= LOCK_AFTER && phase === 'idle') {
      feed.push('ok', 'lockout expired · input re-enabled');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lockLeft === 0]);

  // cursor-following spotlight
  useEffect(() => {
    const el = rootRef.current;
    if (!el || REDUCED) return undefined;
    let raf = 0;
    const move = (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--mx', `${e.clientX}px`);
        el.style.setProperty('--my', `${e.clientY}px`);
      });
    };
    window.addEventListener('mousemove', move);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('mousemove', move); };
  }, []);

  useTilt(cardRef);

  /* ── helpers exposed to the console ── */
  const cycleTheme = useCallback(() => {
    setThemeKey((k) => THEME_KEYS[(THEME_KEYS.indexOf(k) + 1) % THEME_KEYS.length]);
    Sfx.tick();
  }, []);

  const triggerGlitch = useCallback(() => {
    if (REDUCED) return;
    setGlitch(true);
    later(() => setGlitch(false), 600);
  }, [later]);

  const triggerKonami = useCallback(() => {
    setGod((g) => {
      const next = !g;
      if (next) {
        setThemeKey('blood');
        setMatrixOn(true);
        setCrtOn(true);
        feed.push('err', 'GOD MODE engaged · (purely cosmetic)');
        toast('GOD MODE ENABLED — cosmetic only, the vault is still locked', 'warn');
        triggerGlitch();
      } else {
        setThemeKey('matrix');
        toast('god mode disabled', 'ok');
      }
      return next;
    });
  }, [feed, toast, triggerGlitch]);

  const consoleApi = useMemo(() => ({
    fingerprint: fp,
    user: userName,
    state: { theme: themeKey, matrix: matrixOn, crt: crtOn, sound: soundOn },
    setTheme: setThemeKey,
    setMatrix: setMatrixOn,
    setCrt: setCrtOn,
    setSound: setSoundOn,
    uptime: () => Math.round((Date.now() - bootedAt.current) / 1000),
    focusPassword: () => later(() => pwRef.current?.focus(), 60),
    konami: triggerKonami,
  }), [fp, userName, themeKey, matrixOn, crtOn, soundOn, later, triggerKonami]);

  /* ── global keyboard shortcuts ── */
  useEffect(() => {
    const onKey = (e) => {
      const target = e.target;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setConsoleOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') { setHelpOpen(false); setConsoleOpen(false); return; }

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = e.key.toLowerCase();
        if (k === 't') { e.preventDefault(); cycleTheme(); }
        else if (k === 'm') { e.preventDefault(); setMatrixOn((v) => !v); }
        else if (k === 'c') { e.preventDefault(); setCrtOn((v) => !v); }
        else if (k === 's') { e.preventDefault(); setSoundOn((v) => !v); }
        return;
      }

      // Konami code — works anywhere, including inside inputs (arrows/b/a don't type into a password)
      if (!booting) {
        konami.current = [...konami.current, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-KONAMI.length);
        if (konami.current.join('|') === KONAMI.join('|')) {
          konami.current = [];
          triggerKonami();
        }
      }

      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '?') setHelpOpen((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [booting, cycleTheme, triggerKonami]);

  /* ── auth ── */
  const failAttempt = useCallback((message) => {
    const nextFails = fails + 1;
    setFails(nextFails);
    writeLS('trj_fails', nextFails);
    setError(message);
    feed.push('err', `auth failure #${nextFails} · credentials rejected`);
    if (nextFails % LOCK_AFTER === 0) {
      const group = nextFails / LOCK_AFTER;
      const sec = Math.min(LOCK_MAX_SEC, LOCK_BASE_SEC * 2 ** (group - 1));
      const until = Date.now() + sec * 1000;
      setLockUntil(until);
      setTick(Date.now());
      writeLS('trj_lock', until);
      feed.push('warn', `terminal locked for ${sec}s`);
    }
  }, [fails, feed]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (phase !== 'idle' || busyRef.current) return;
    if (lockLeft > 0) { Sfx.deny(); toast(`locked — wait ${lockLeft}s`, 'warn'); return; }
    setError('');

    if (!configOk) {
      setError('Config error: VITE_APP_EMAIL and VITE_APP_PASSWORD must be set in your .env');
      Sfx.deny();
      return;
    }
    if (!password) {
      setError('Enter your password to continue.');
      Sfx.deny();
      pwRef.current?.focus();
      return;
    }

    busyRef.current = true;
    setPhase('auth');
    setStage(0);
    feed.push('info', `auth request · session ${fp.id.slice(0, 9)}`);
    const t0 = Date.now();
    const stageTimer = setInterval(() => setStage((s) => Math.min(s + 1, AUTH_STAGES.length - 1)), Math.floor(MIN_AUTH_MS / AUTH_STAGES.length));

    const valid = password === FIXED_PASSWORD;
    let result = null;
    if (valid) {
      try {
        result = await login(ALLOWED_EMAIL.trim(), password);
      } catch {
        result = { success: false, message: 'Server unreachable — it may be waking up. Try again in a few seconds.' };
      }
    }
    await sleep(Math.max(0, MIN_AUTH_MS - (Date.now() - t0)));
    clearInterval(stageTimer);
    if (!mounted.current) return;

    if (valid && result?.success) {
      setStage(AUTH_STAGES.length);
      setPhase('granted');
      Sfx.ok();
      writeLS('trj_fails', 0);
      writeLS('trj_lock', 0);
      feed.push('ok', 'access granted · token issued');
      await sleep(GRANTED_MS);
      if (!mounted.current) return;
      busyRef.current = false;
      navigate(from, { replace: true });
      return;
    }

    Sfx.deny();
    triggerGlitch();
    setPhase('denied');
    failAttempt(valid ? (result?.message || 'Authentication failed. Please retry.') : 'Incorrect password — please try again.');
    await sleep(DENIED_MS);
    if (!mounted.current) return;
    setPassword('');
    setPhase('idle');
    busyRef.current = false;
    later(() => pwRef.current?.focus(), 80);
  };

  const onPwKey = (e) => {
    setCaps(e.getModifierState && e.getModifierState('CapsLock'));
    if (e.type === 'keydown' && e.key.length === 1) Sfx.key();
  };

  /* ── derived ── */
  const pw = useMemo(() => analyzePassword(password), [password]);
  const locked = lockLeft > 0;
  const authBusy = phase === 'auth';
  const inputsDisabled = authBusy || phase === 'granted' || locked;
  const pctDone = Math.round((Math.min(stage + (authBusy ? 1 : 0), AUTH_STAGES.length) / AUTH_STAGES.length) * 100);
  const headline = useScramble('CLARITY.', { delay: 500, speed: 55, enabled: !booting });
  const promptText = useTyped(`ssh ${userName}@journal --vault trades.db`, { speed: 28, delay: 700, enabled: !booting });
  const descText = useTyped('Log every trade. Review every pattern. Your personal edge — quantified.', { speed: 18, delay: 1100, enabled: !booting });

  const rootStyle = {
    '--acc': theme.hex,
    '--acc-rgb': theme.rgb,
    '--alt': theme.alt,
    '--alt-rgb': theme.altRgb,
  };
  const rootClass = ['trj-root', crtOn ? 'crt-on' : '', glitch ? 'glitching' : ''].filter(Boolean).join(' ');

  if (loading) return null;

  return (
    <div className={rootClass} style={rootStyle} ref={rootRef}>

      {/* ── background stack ── */}
      <div className="trj-bg" aria-hidden="true">
        <MatrixRain on={matrixOn} color={theme.hex} speed={god ? 2 : 1} />
        <div className="trj-aurora a1" />
        <div className="trj-aurora a2" />
        <div className="trj-grid" />
        <div className="trj-spot" />
        {!REDUCED && <div className="trj-sweep" />}
        <div className="trj-seam" />
      </div>

      {/* ── CRT layer ── */}
      <div className="trj-crt" aria-hidden="true">
        <div className="trj-crt-scan" />
        <div className="trj-crt-vig" />
        <div className="trj-crt-flicker" />
      </div>

      {god && <div className="trj-god">GOD MODE · COSMETIC</div>}

      {/* ── top bar ── */}
      <div className="trj-topbar">
        <div className="trj-status">
          <span className="trj-dot" />
          <span className="trj-status-label">LIVE</span>
          <StatusClock />
        </div>
        <TickerStrip />
        <div className="trj-controls">
          <CtlButton title={`Theme: ${theme.name} (Alt+T)`} onClick={cycleTheme}><span className="trj-theme-dot" /></CtlButton>
          <CtlButton title="Matrix rain (Alt+M)" on={matrixOn} onClick={() => setMatrixOn((v) => !v)} className="hide-sm"><Icon name="rain" /></CtlButton>
          <CtlButton title="CRT effects (Alt+C)" on={crtOn} onClick={() => setCrtOn((v) => !v)} className="hide-sm"><Icon name="crt" /></CtlButton>
          <CtlButton title="Sound (Alt+S)" on={soundOn} onClick={() => setSoundOn((v) => !v)}><Icon name={soundOn ? 'sound' : 'mute'} /></CtlButton>
          <CtlButton title="Console (Ctrl+K)" on={consoleOpen} onClick={() => setConsoleOpen(true)}><Icon name="term" /></CtlButton>
          <CtlButton title="Shortcuts (?)" onClick={() => setHelpOpen(true)}><Icon name="help" /></CtlButton>
        </div>
      </div>

      {/* ── main layout ── */}
      <div className="trj-layout">

        {/* ═══ LEFT: showcase ═══ */}
        <div className="trj-left">
          <div className="trj-brand">
            <div className="trj-brand-mark"><Icon name="chart" size={20} className="" /></div>
            <div>
              <span className="trj-brand-name">TRADING JOURNAL</span>
              <span className="trj-brand-sub">PRIVATE ACCESS SYSTEM</span>
            </div>
          </div>

          <div className="trj-eyebrow"><i /><span>root@edge:~# <b>personal edge system</b></span></div>

          <h1 className="trj-h1" aria-label="Trade with clarity.">
            <span className="trj-h1-solid">TRADE</span>
            <span className="trj-h1-ghost">WITH</span>
            <span className="trj-h1-acc" data-text={headline}>{headline || '\u00A0'}</span>
          </h1>

          <p className="trj-desc">
            {descText}{descText.length < 70 && <span className="trj-caret" />}
          </p>

          <div className="trj-widgets">
            <EquityWidget />
            <div className="trj-row2">
              <Radar blocked={feed.blocked} />
              <LogFeed logs={feed.logs} />
            </div>
            <HexStream />
            <div className="trj-metrics">
              {[['2.8K+', 'TRADES LOGGED'], ['5', 'THEMES'], ['∞', 'ENTRIES']].map(([n, l]) => (
                <div key={l} className="trj-metric"><b>{n}</b><small>{l}</small></div>
              ))}
            </div>
          </div>
        </div>

        {/* ═══ RIGHT: auth ═══ */}
        <div className="trj-right">
          <div className="trj-card" ref={cardRef}>
            <div className="trj-m-brand">
              <div className="trj-brand-mark"><Icon name="chart" size={20} /></div>
              <div>
                <span className="trj-brand-name">TRADING JOURNAL</span>
                <span className="trj-brand-sub">PRIVATE ACCESS SYSTEM</span>
              </div>
            </div>

            <div className="trj-term-hd">
              <span className="trj-term-btn r" /><span className="trj-term-btn y" /><span className="trj-term-btn g" />
              <span className="trj-term-title">AUTH_TERMINAL</span>
              <span className="trj-term-sec"><span className="trj-dot" style={{ width: 5, height: 5 }} />SECURED</span>
            </div>

            {/* identity */}
            <div className="trj-user">
              <div className="trj-avatar">{initial}</div>
              <div style={{ minWidth: 0 }}>
                <div className="trj-welcome">Welcome back</div>
                <span className="trj-pill"><Icon name="shield" size={9} /><span>{ALLOWED_EMAIL || 'email not configured'}</span></span>
              </div>
            </div>

            <div className="trj-chips">
              <div className="trj-chip"><small>BROWSER</small><b>{fp.browser}</b></div>
              <div className="trj-chip"><small>ZONE</small><b>{fp.tz.split('/').pop().replace('_', ' ')}</b></div>
              <div className="trj-chip"><small>CORES</small><b>{fp.cores}</b></div>
              <div className="trj-chip wide"><small>SESSION ID (LOCAL FINGERPRINT)</small><b>{fp.id}</b></div>
            </div>

            <div className="trj-rule" />

            <div className="trj-prompt">
              <b>$</b> <i>{promptText}</i>{promptText.length < 40 && <span className="trj-caret" />}
            </div>

            <form onSubmit={handleSubmit} noValidate>
              {/* email */}
              <div className="trj-field">
                <label className="trj-label" htmlFor="trj-email">EMAIL <span>// READ-ONLY</span></label>
                <div className="trj-shell">
                  <Icon name="mail" className="trj-ico" />
                  <input id="trj-email" type="email" className="trj-input" value={ALLOWED_EMAIL || ''} readOnly tabIndex={-1} autoComplete="username" />
                </div>
              </div>

              {/* password */}
              <div className="trj-field">
                <label className="trj-label" htmlFor="trj-pw">PASSWORD <span>// REQUIRED</span></label>
                <div className="trj-shell">
                  <Icon name="lock" className="trj-ico" />
                  <input
                    id="trj-pw"
                    ref={pwRef}
                    type={showPw ? 'text' : 'password'}
                    className={`trj-input${error ? ' bad' : ''}`}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(''); }}
                    onKeyDown={onPwKey}
                    onKeyUp={onPwKey}
                    onBlur={() => setCaps(false)}
                    placeholder="enter passphrase"
                    autoComplete="current-password"
                    disabled={inputsDisabled}
                    aria-invalid={Boolean(error)}
                  />
                  <button type="button" className="trj-eye" onClick={() => setShowPw((v) => !v)} tabIndex={-1} aria-label={showPw ? 'Hide password' : 'Show password'}>
                    <Icon name={showPw ? 'eyeOff' : 'eye'} />
                  </button>
                </div>

                {caps && (
                  <div className="trj-caps" role="alert"><Icon name="caps" /> CAPS LOCK is on — passwords are case-sensitive</div>
                )}

                {password.length > 0 && (
                  <>
                    <div className="trj-echo" aria-hidden="true">
                      {Array.from({ length: 24 }, (_, i) => <i key={i} className={i < password.length ? 'on' : ''} />)}
                    </div>
                    <div className={`trj-meter l${pw.level}`}>
                      <div className="trj-meter-bars">
                        {[1, 2, 3, 4].map((n) => <i key={n} className={pw.level >= n ? 'on' : ''} />)}
                      </div>
                      <b>{pw.label}</b>
                      <small>{pw.bits} bits</small>
                    </div>
                  </>
                )}
              </div>

              {/* attempts */}
              <div className="trj-attempts">
                <span>FAILED ATTEMPTS</span>
                <span className="trj-pips" aria-label={`${fails % LOCK_AFTER} of ${LOCK_AFTER} attempts used`}>
                  {Array.from({ length: LOCK_AFTER }, (_, i) => <i key={i} className={i < (locked ? LOCK_AFTER : fails % LOCK_AFTER) ? 'used' : ''} />)}
                </span>
              </div>

              {locked && (
                <div className="trj-lock" role="alert">
                  <small>TERMINAL LOCKED</small>
                  <b>00:{pad(lockLeft % 60)}</b>
                </div>
              )}

              {error && !locked && (
                <div className="trj-error" role="alert"><Icon name="alert" />{error}</div>
              )}

              <div className="trj-note">
                <Icon name="shield" />
                Private journal. Access is restricted to the account owner. Connections are served over HTTPS.
              </div>

              <button type="submit" className={`trj-btn${locked ? ' locked' : ''}`} disabled={authBusy || phase === 'granted' || locked}>
                {authBusy ? (
                  <span>DECRYPTING…</span>
                ) : locked ? (
                  <span>LOCKED · {lockLeft}s</span>
                ) : (
                  <><span>ACCESS JOURNAL</span><Icon name="arrow" /></>
                )}
              </button>
            </form>

            {/* auth sequence */}
            {(authBusy || phase === 'granted' || phase === 'denied') && (
              <div className="trj-seq" aria-live="polite">
                {AUTH_STAGES.map((s, i) => {
                  const done = phase === 'granted' || i < stage || (phase === 'denied' && i <= stage);
                  const now = authBusy && i === stage;
                  return (
                    <div key={s} className={`trj-seq-row${done ? ' done' : ''}${now ? ' now' : ''}`}>
                      <em>{done ? '[ OK ]' : now ? '[ .. ]' : '[    ]'}</em>{s}
                    </div>
                  );
                })}
                <div className="trj-bar"><i style={{ width: `${phase === 'granted' ? 100 : pctDone}%` }} /></div>
              </div>
            )}

            <div className="trj-foot">
              <div className="trj-foot-row">
                <span><kbd>Ctrl</kbd>+<kbd>K</kbd> console</span>
                <span><kbd>?</kbd> help</span>
                <span><kbd>Alt</kbd>+<kbd>T</kbd> theme</span>
              </div>
              <small>session · <em>tls</em> · tracked by this tab only · {theme.name.toLowerCase()} theme</small>
            </div>
          </div>
        </div>
      </div>

      {/* ── overlays ── */}
      {booting && <BootScreen onDone={() => { writeSS('trj_boot', '1'); setBooting(false); }} />}
      {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
      {consoleOpen && <ConsoleModal onClose={() => setConsoleOpen(false)} api={consoleApi} />}
      {phase === 'granted' && <Verdict kind="granted" ms={GRANTED_MS} sub={`WELCOME BACK, ${userName.toUpperCase()} · REDIRECTING`} />}
      {phase === 'denied' && <Verdict kind="denied" sub={`CREDENTIALS REJECTED · ATTEMPT ${fails} LOGGED`} />}
      <Toasts items={toasts} />
    </div>
  );
}