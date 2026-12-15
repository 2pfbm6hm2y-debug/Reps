/* Reps: a small workout log for two.
   Everything lives on the phone (localStorage). An optional Google script keeps a shared copy so
   training partners on different phones can see each other's workouts and progress. */
'use strict';

const VERSION = '1.7.0';
const LS_KEY = 'reps:v1';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clone = o => JSON.parse(JSON.stringify(o));
const DAY = 86400000;

/* ---------- exercises ---------- */
// type: w = weight × reps, a = assisted (assistance kg × reps, less is harder), bw = reps only, t = hold in seconds, c = cardio minutes
const EX = [
  ['goblet-squat', 'Goblet squat', 'w', 'Legs', 'Dumbbell', 2],
  ['med-ball-squat', 'Squat with ball throw', 'w', 'Legs', 'Medicine ball', 1],
  ['hexbar-dl', 'Hex bar deadlift', 'w', 'Legs', 'Barbell', 5],
  ['leg-press', 'Leg press (horizontal)', 'w', 'Legs', 'Machine', 5],
  ['leg-press-v', 'Leg press (vertical)', 'w', 'Legs', 'Machine', 5],
  ['leg-curl', 'Leg curl', 'w', 'Legs', 'Machine', 2.5],
  ['leg-ext', 'Leg extension', 'w', 'Legs', 'Machine', 2.5],
  ['rdl', 'Romanian deadlift (dumbbell)', 'w', 'Legs', 'Dumbbell', 2, { each: 1 }],
  ['glute-bridge', 'Glute bridge', 'w', 'Legs', 'Bodyweight', 2.5],
  ['hip-thrust', 'Hip thrust', 'w', 'Legs', 'Barbell', 5],
  ['split-squat', 'Split squat', 'w', 'Legs', 'Dumbbell', 2, { each: 1 }],
  ['step-up', 'Step-up', 'w', 'Legs', 'Dumbbell', 2, { each: 1 }],
  ['bw-squat', 'Squat (bodyweight)', 'bw', 'Legs', 'Bodyweight', 1],
  ['lunge', 'Lunge', 'bw', 'Legs', 'Bodyweight', 1],
  ['db-bench', 'Dumbbell bench press', 'w', 'Chest', 'Dumbbell', 2, { each: 1 }],
  ['bb-bench', 'Barbell bench press', 'w', 'Chest', 'Barbell', 2.5],
  ['incline-db', 'Incline dumbbell press', 'w', 'Chest', 'Dumbbell', 2, { each: 1 }],
  ['chest-press', 'Chest press (machine)', 'w', 'Chest', 'Machine', 2.5],
  ['pec-deck', 'Chest fly (butterfly machine)', 'w', 'Chest', 'Machine', 2.5],
  ['push-up', 'Push-up', 'bw', 'Chest', 'Bodyweight', 1],
  ['half-push-up', 'Half push-up (on knees)', 'bw', 'Chest', 'Bodyweight', 1],
  ['prayer-pulse', 'Prayer pulse', 'bw', 'Chest', 'Bodyweight', 1],
  ['cable-row', 'Seated cable row', 'w', 'Back', 'Cable', 2.5],
  ['low-row', 'Low row', 'w', 'Back', 'Machine', 2.5],
  ['assisted-pullup', 'Assisted pull-up', 'a', 'Back', 'Machine', 2.5],
  ['lat-pulldown', 'Lat pulldown', 'w', 'Back', 'Cable', 2.5],
  ['cs-row', 'Chest-supported dumbbell row', 'w', 'Back', 'Dumbbell', 2, { each: 1 }],
  ['face-pull', 'Face pull', 'w', 'Shoulders', 'Cable', 2.5],
  ['lateral-raise', 'Lateral raise', 'w', 'Shoulders', 'Dumbbell', 1, { each: 1 }],
  ['rear-delt-row', 'Rear delt row', 'w', 'Shoulders', 'Machine', 2.5],
  ['db-ohp', 'Dumbbell overhead press', 'w', 'Shoulders', 'Dumbbell', 2, { each: 1 }],
  ['bw-shoulder-press', 'Shoulder press (no weights)', 'bw', 'Shoulders', 'Bodyweight', 1],
  ['biceps-curl', 'Biceps curl', 'w', 'Arms', 'Dumbbell', 1, { each: 1 }],
  ['hammer-curl', 'Hammer curl', 'w', 'Arms', 'Dumbbell', 1, { each: 1 }],
  ['triceps-pushdown', 'Triceps rope pushdown', 'w', 'Arms', 'Cable', 2.5],
  ['oh-triceps', 'Overhead triceps extension', 'w', 'Arms', 'Cable', 2.5],
  ['over-under', 'Over-unders', 'bw', 'Arms', 'Bodyweight', 1],
  ['criss-cross', 'Criss-cross arms', 'bw', 'Arms', 'Bodyweight', 1],
  ['plank', 'Plank', 't', 'Core', 'Bodyweight', 5],
  ['side-plank', 'Side plank', 't', 'Core', 'Bodyweight', 5, { side: 1 }],
  ['dead-bug', 'Dead bug', 'bw', 'Core', 'Bodyweight', 1, { side: 1 }],
  ['incline-walk', 'Incline walk', 'c', 'Cardio', 'Treadmill', 1, { lvl: 'incline' }],
  ['bike', 'Bike', 'c', 'Cardio', 'Machine', 1],
  ['rower', 'Rower', 'c', 'Cardio', 'Machine', 1],
  ['elliptical', 'Elliptical', 'c', 'Cardio', 'Machine', 1],
].map(([id, name, type, m, eq, inc, f]) => Object.assign({ id, name, type, m, eq, inc }, f || {}));
const EX_BY = Object.fromEntries(EX.map(e => [e.id, e]));
// What each exercise is, and the form cues from the PT sessions.
const TIPS = {
  'goblet-squat': { d: 'Hold one dumbbell upright against your chest and squat.', cues: ["Sit back as if you're sitting down on a chair."] },
  'med-ball-squat': { d: 'Squat holding the ball at your chest, then stand up quickly and throw it up. Catch it and go straight into the next rep.' },
  'hexbar-dl': { d: 'Stand inside the hex bar, hold the handles at your sides and stand up with it.', cues: ['Go down as if sitting in a chair, back straight.', 'Feet pointing forward.', 'Breathe in and brace your core before you lift.'] },
  'leg-press': { d: 'Push the platform away with your feet, then let it come back under control.', cues: ['Knees slightly outward, in line with your toes.', "Don't lock your knees at the top."] },
  'leg-press-v': { d: 'Push the platform up with your feet, then let it come back down under control.', cues: ['Feet on the second-highest spot on the platform.', 'Knees slightly outward, in line with your toes.', "Don't lock your knees at the top."] },
  'leg-curl': { d: 'Curl the pad in with your heels to work the back of your thighs.', cues: ["Line your knees up with the machine's pivot point.", 'Curl all the way in.', 'Let it back up slowly.'] },
  'db-bench': { d: 'Lie on a flat bench and press two dumbbells up over your chest.', cues: ['Elbows at about 45° from your body, not flared out.', 'Hold the dumbbells horizontal, like gripping motorbike handlebars.', 'Lower them slowly.'] },
  'bb-bench': { d: 'Lie on the bench, lower the bar to your chest and press it back up.', cues: ['Line your chin up with the bar.', 'Brace your abs.', 'Breathe in before lowering, breathe out after pressing up.', 'Lower the bar to your lower ribs.', "Touch your chest but don't rest the bar there. Stay in control all the way."] },
  'pec-deck': { d: 'Also called the butterfly (kupu-kupu). Bring the arms together in front of your chest.', cues: ['Lean slightly forward.', "Keep a slight bend in your elbows. Don't lock them.", "Your arms don't need to go too high."] },
  'cable-row': { d: 'Sit facing the low cable and pull the handle to your stomach.', cues: ['Shuffle back until your legs are straight.', 'Back straight, shoulders down and back.', 'Pull with your body and arms together while squeezing your shoulder blades.'] },
  'low-row': { d: 'Machine row: pull the handles back toward your stomach.', cues: ["Reach forward until you can't reach any further. Get the stretch, no need to hunch.", 'Pull back until your shoulder blades squeeze together.'] },
  'assisted-pullup': { d: 'Kneel on the pad. The machine takes some of your weight while you pull up. More assistance is easier.', cues: ['Open your shoulders and bring your chest toward the bar.', 'Pull all the way up.', 'Elbows facing forward.'] },
  'rear-delt-row': { d: 'Seated machine row with your elbows out wide, to work the back of your shoulders and upper back.', cues: ['Chest against the pad, handles gripped wide.', 'Elbows out wide, about level with your shoulders, not tucked in like a normal row.', 'Pull until your elbows are in line with your body and squeeze the back of your shoulders.', 'Lower slowly. No leaning back or swinging.'] },
  'face-pull': { d: 'Pull a rope on a high cable toward your face.', cues: ['Finish like flexing your biceps: elbows high, hands beside your head.', 'Not like holding bike handlebars out in front.'] },
  'lateral-raise': { d: 'Raise the dumbbells out to the sides, up to shoulder height.' },
  'biceps-curl': { d: 'Curl the dumbbells up to your shoulders. The weight is per dumbbell.', cues: ['Start with the dumbbells in front of your thighs.'] },
  'triceps-pushdown': { d: 'Push the rope down on a high cable by straightening your elbows.', cues: ['Push toward the floor, in front of you, not out to the sides.', 'Keep your elbows still.', 'Let it come up slowly.'] },
  'half-push-up': { d: 'A push-up from your knees instead of your toes.', cues: ['Straight line from head to knees, no sagging hips.', 'Lower your chest close to the floor, then push back up.'] },
  'prayer-pulse': { d: 'Press your palms together in front of your chest and keep pressing while you pulse the hands up and down a little.', cues: ['Elbows up and out, about level with your hands.', 'Keep the palms squeezing together the whole set.'] },
  'bw-shoulder-press': { d: 'Press your hands from shoulder height straight up overhead and back down, with no weights. Squeeze as if pushing something heavy.', cues: ['Keep your ribs down and your abs tight. No arching your back.'] },
  'over-under': { d: 'Arms out in front at shoulder height. Cross one arm over the other, then switch so it goes under. Each cross is one rep.', cues: ['Keep the arms straight and up the whole set.', 'Shoulders down, away from your ears.'] },
  'criss-cross': { d: 'Arms out at shoulder height. Open them wide, then cross them in front of your chest, switching which arm is on top.', cues: ['Keep the arms straight and up the whole set.', 'Shoulders down, away from your ears.'] },
  'bw-squat': { d: 'Squat down with no weights and stand back up.', cues: ["Sit back as if you're sitting down on a chair.", 'Knees in line with your toes.'] },
  'lunge': { d: 'Step forward and lower until both knees are bent about 90°, then push back up. Log the reps for each leg.', cues: ['Front knee stays over the ankle, not caving in.', 'Back straight, chest up.'] },
  'plank': { d: 'Hold a straight line from head to heels on your forearms.' },
  'side-plank': { d: 'Hold your body straight on one forearm, then switch sides.' },
  'incline-walk': { d: 'Walk on the treadmill with the incline up. Log the minutes and the incline.' },
};
function tipsHtml(id) {
  const t = TIPS[id]; if (!t) return '';
  return `<div class="tips">${t.d ? `<p>${esc(t.d)}</p>` : ''}${t.cues ? `<ul>${t.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}</div>`;
}
const startOf = (pid, ex) => { const p = D.records[pid]; return p && p.starts && p.starts[ex] != null ? p.starts[ex] : null; };
const GROUPS = ['Legs', 'Chest', 'Back', 'Shoulders', 'Arms', 'Core', 'Cardio', 'Other'];
const TYPE_NAMES = { w: 'Weight and reps', a: 'Assisted (machine helps)', bw: 'Reps only', t: 'Hold for time', c: 'Cardio minutes' };

const TEMPLATES = [
  { name: 'Workout A', items: [
    { ex: 'goblet-squat', n: 3, lo: 8, hi: 12, rest: 120 },
    { ex: 'db-bench', n: 3, lo: 8, hi: 12, rest: 120 },
    { ex: 'cable-row', n: 3, lo: 10, hi: 12, rest: 120 },
    { ex: 'leg-curl', n: 3, lo: 10, hi: 12, rest: 60 },
    { ex: 'face-pull', n: 3, lo: 15, hi: 15, rest: 60 },
    { ex: 'biceps-curl', n: 2, lo: 12, hi: 12, rest: 60, g: 'arms' },
    { ex: 'triceps-pushdown', n: 2, lo: 12, hi: 12, rest: 60, g: 'arms' },
    { ex: 'plank', n: 3, lo: 20, hi: 30, rest: 60 },
    { ex: 'incline-walk', n: 1, lo: 15, hi: 20, rest: 0 },
  ] },
  { name: 'Workout B', items: [
    { ex: 'hexbar-dl', n: 3, lo: 8, hi: 8, rest: 150 },
    { ex: 'leg-press', n: 3, lo: 10, hi: 12, rest: 120 },
    { ex: 'bb-bench', n: 3, lo: 8, hi: 10, rest: 120 },
    { ex: 'assisted-pullup', n: 3, lo: 6, hi: 10, rest: 120 },
    { ex: 'low-row', n: 3, lo: 10, hi: 12, rest: 90 },
    { ex: 'lateral-raise', n: 3, lo: 12, hi: 15, rest: 60 },
    { ex: 'face-pull', n: 3, lo: 15, hi: 15, rest: 60 },
    { ex: 'biceps-curl', n: 2, lo: 12, hi: 12, rest: 60, g: 'arms' },
    { ex: 'triceps-pushdown', n: 2, lo: 12, hi: 12, rest: 60, g: 'arms' },
    { ex: 'side-plank', n: 2, lo: 20, hi: 30, rest: 60 },
    { ex: 'incline-walk', n: 1, lo: 15, hi: 20, rest: 0 },
  ] },
];

/* ---------- icons ---------- */
const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = {
  today: svg('<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>'),
  progress: svg('<path d="M4 19h16M5 15l4-4 4 3 6-7"/>'),
  history: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  plan: svg('<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 9h6M9 13h6M9 17h3"/>'),
  more: svg('<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  minus: svg('<path d="M5 12h14"/>'),
  dots: svg('<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>'),
  up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  down: svg('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  swap: svg('<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>'),
  trash: svg('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>'),
  link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  chart: svg('<path d="M4 19h16M5 15l4-4 4 3 6-7"/>'),
  edit: svg('<path d="M4 20h4L19 9l-4-4L4 16v4z"/>'),
  play: svg('<path d="M7 5l12 7-12 7V5z"/>'),
  info: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>'),
};

/* ---------- storage ---------- */
function blank() { return { records: {}, dirty: {}, me: null, sync: null, active: null, settings: { goal: 2, sound: true, shareBody: false } }; }
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(LS_KEY));
    if (d && d.records) { const b = blank(); return Object.assign(b, d, { settings: Object.assign(b.settings, d.settings || {}) }); }
  } catch (e) { /* fall through */ }
  return blank();
}
let D = load();
if (!D.device) D.device = uid();
try { normActive(D.active); } catch (e) { D.active = null; }
let saveFailed = false;
function save() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(D)); saveFailed = false; }
  catch (e) { if (!saveFailed) toast("Couldn't save on this phone. Storage may be full."); saveFailed = true; }
}

function put(rec) {
  rec.updated = Math.max(Date.now(), (rec.updated || 0) + 1);
  D.records[rec.id] = rec;
  D.dirty[rec.id] = rec.updated;
  save();
  queueSync();
  return rec;
}
function remove(rec) { rec.deleted = true; put(rec); }
const recs = (kind, person) => Object.values(D.records).filter(r => r.kind === kind && !r.deleted && (person == null || r.person === person));
const people = () => recs('person').sort((a, b) => a.created - b.created);
const me = () => (D.me && D.records[D.me] && !D.records[D.me].deleted ? D.records[D.me] : null);
// People who log on this phone: you, plus anyone added here to train with you.
const localPeople = () => people().filter(p => p.id === D.me || p.home === D.device);
const crewOn = () => { const off = D.settings.crewOff || []; return localPeople().filter(p => p.id !== D.me && !off.includes(p.id)); };
const pcls = pid => 'pc' + Math.max(0, people().findIndex(p => p.id === pid)) % 3;
const pname = pid => (D.records[pid] ? D.records[pid].name : 'Someone');
const routines = pid => recs('routine', pid).sort((a, b) => (a.order - b.order) || (a.created - b.created));
const workouts = pid => recs('workout', pid).sort((a, b) => b.start - a.start);
const exById = id => EX_BY[id] || (D.records[id] && D.records[id].kind === 'exercise' ? D.records[id] : { id, name: 'Exercise', type: 'w', m: 'Other', inc: 2.5 });
const allExercises = () => EX.concat(recs('exercise').sort((a, b) => a.name.localeCompare(b.name)));

function createPerson(name, noPlan) {
  const p = put({ id: uid(), kind: 'person', name: name.trim().slice(0, 30), created: Date.now(), home: D.device });
  if (!noPlan) TEMPLATES.forEach((t, i) => put({ id: uid(), kind: 'routine', person: p.id, name: t.name, order: i, created: Date.now() + i, items: t.items.map(x => Object.assign({ k: uid() }, x)) }));
  return p;
}

/* ---------- formatting ---------- */
const fmtN = n => (n == null || n === '' || isNaN(n) ? '' : String(Math.round(Number(n) * 100) / 100));
const parseNum = v => { if (v == null) return null; const s = String(v).replace(',', '.').trim(); if (s === '') return null; const n = Number(s); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null; };
const pad = n => String(n).padStart(2, '0');
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const weekStart = t => { const d = new Date(startOfDay(t)); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return d.getTime(); };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmtDay = t => { const d = new Date(t); return `${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
const fmtShortDate = t => { const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]}`; };
function fmtWhen(t) {
  const days = Math.round((startOfDay(Date.now()) - startOfDay(t)) / DAY);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return WD[new Date(t).getDay()];
  return fmtShortDate(t);
}
const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
function fmtDur(ms) { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${pad(m % 60)} min`; }
const fmtRest = s => (!s ? 'no rest' : s % 60 === 0 ? `rest ${s / 60} min` : `rest ${mmss(s)}`);
const rng = (lo, hi) => (lo === hi || hi == null ? `${lo}` : `${lo}–${hi}`);
function targetText(it, ex) {
  if (ex.type === 'c') return `${rng(it.lo, it.hi)} min`;
  const reps = ex.type === 't' ? `${rng(it.lo, it.hi)} s` : rng(it.lo, it.hi);
  const side = ex.side ? (ex.type === 't' ? ' each side' : '/side') : '';
  return `${it.n} × ${reps}${side} · ${fmtRest(it.rest)}`;
}
const lvlName = ex => (ex && ex.lvl) || 'level';
// t is an exercise or just its type. Cardio needs the exercise to say "incline" or "level".
function fmtSet(t, s, short) {
  if (!s) return '';
  const ex = typeof t === 'object' ? t : null, type = ex ? ex.type : t;
  const x = short ? '×' : ' × ';
  if (type === 'w') return s.w ? `${fmtN(s.w)}${short ? '' : ' kg'}${x}${s.r || 0}` : `${s.r || 0} reps`;
  if (type === 'a') return `${short ? '−' : 'assist '}${fmtN(s.w || 0)}${short ? '' : ' kg'}${x}${s.r || 0}`;
  if (type === 'bw') return `${s.r || 0} reps`;
  if (type === 't') return `${s.t || 0} s`;
  if (type === 'c') return `${fmtN(s.m || 0)}${short ? "'" : ' min'}${s.l ? (short ? ` · ${fmtN(s.l)}` : ` · ${lvlName(ex)} ${fmtN(s.l)}`) : ''}`;
  return '';
}
const fieldsFor = type => (type === 'w' || type === 'a' ? ['w', 'r'] : type === 'bw' ? ['r'] : type === 't' ? ['t'] : ['m', 'l']);
const FIELD_LABEL = { w: 'kg', r: 'reps', t: 'sec', m: 'min', l: 'level' };
const hasStep = type => type === 'w' || type === 'a';

/* ---------- history lookups ---------- */
function lastEntry(pid, ex, beforeStart, skipId) {
  for (const w of workouts(pid)) {
    if (w.id === skipId || (beforeStart && w.start >= beforeStart)) continue;
    const it = w.items.find(i => i.ex === ex && i.sets.length);
    if (it) return { w, it };
  }
  return null;
}
const e1rm = s => (s.w || 0) * (1 + Math.min(s.r || 0, 15) / 30);

/* ---------- strength standards ---------- */
// Strength Level 1RM standards (kg) by bodyweight: Beginner, Novice, Intermediate, Advanced, Elite.
// Men from 50 kg and women from 40 kg, every 5 kg. Source: strengthlevel.com/strength-standards, Dec 2026.
const STD = {"bb-bench":{"m":[[27,41,58,78,101],[32,47,65,87,110],[37,53,72,95,119],[42,59,79,102,128],[47,64,85,110,136],[51,70,92,117,144],[56,75,98,124,151],[60,80,104,130,158],[65,85,109,137,165],[69,90,115,143,172],[73,95,120,149,179],[77,99,125,155,185],[81,104,131,160,191],[85,108,135,166,197],[89,113,140,171,203],[93,117,145,176,209],[97,121,150,181,214],[100,125,154,186,220],[104,129,158,191,225]],"f":[[10,19,33,49,68],[12,22,36,54,74],[14,25,40,58,79],[17,28,44,62,84],[19,31,47,66,88],[21,33,50,70,92],[22,36,53,74,96],[24,38,56,77,100],[26,40,59,80,104],[28,43,61,83,107],[30,45,64,86,111],[31,47,66,89,114],[33,49,69,92,117],[35,51,71,94,120],[36,53,73,97,123],[38,54,75,99,126],[39,56,77,102,128]]},"hexbar-dl":{"m":[[57,81,110,144,181],[64,90,120,156,194],[72,98,130,167,206],[79,107,140,178,218],[86,115,149,188,230],[92,122,158,198,241],[99,130,166,207,251],[105,137,174,216,261],[111,144,182,225,270],[117,150,190,233,280],[123,157,197,242,288],[128,163,204,249,297],[134,169,211,257,305],[139,175,218,264,313],[144,181,224,271,321],[150,187,230,278,328],[154,192,236,285,336],[159,198,242,292,343],[164,203,248,298,350]],"f":[[34,51,73,99,127],[38,56,79,105,134],[41,60,84,111,140],[45,64,88,116,146],[48,68,93,121,152],[51,71,97,126,157],[54,75,101,130,162],[56,78,104,135,167],[59,81,108,139,171],[62,84,111,142,176],[64,87,115,146,180],[66,90,118,150,184],[69,92,121,153,187],[71,95,123,156,191],[73,97,126,159,194],[75,99,129,162,198],[77,102,131,165,201]]},"leg-press":{"m":[[41,74,118,174,237],[47,82,129,187,251],[53,90,139,199,265],[59,98,149,210,279],[65,105,158,221,291],[71,113,167,231,303],[76,119,175,241,314],[82,126,183,251,325],[87,133,191,260,335],[92,139,198,269,345],[97,145,206,277,355],[102,151,213,285,364],[107,157,220,293,373],[111,162,226,301,382],[116,168,233,308,390],[120,173,239,315,398],[125,178,245,322,406],[129,183,251,329,414],[133,188,257,336,421]],"f":[[28,53,88,131,181],[31,57,93,138,189],[34,61,98,144,196],[37,65,103,150,203],[39,68,107,155,209],[42,72,112,160,215],[44,75,115,165,220],[47,78,119,169,225],[49,81,123,173,230],[51,83,126,177,234],[53,86,129,181,239],[55,89,132,185,243],[57,91,135,188,247],[59,93,138,191,251],[60,95,141,195,254],[62,98,143,198,258],[64,100,146,201,261]]},"leg-press-v":{"m":[[42,79,131,194,267],[51,91,145,212,288],[59,102,159,229,308],[68,113,173,245,326],[76,124,186,261,344],[84,134,198,276,361],[92,144,211,290,378],[100,154,222,304,393],[107,163,234,317,408],[115,172,245,330,423],[122,181,255,342,437],[129,190,266,354,450],[136,198,276,366,463],[143,207,285,377,476],[150,215,295,388,488],[157,223,304,398,500],[163,231,313,409,512],[170,238,322,419,523],[176,246,331,429,534]],"f":[[27,57,99,154,218],[32,63,108,165,231],[36,70,116,175,243],[40,76,124,185,254],[45,81,131,193,264],[49,87,138,202,274],[52,92,145,210,283],[56,97,151,217,291],[60,101,157,224,299],[63,106,162,231,307],[67,110,168,237,315],[70,115,173,243,322],[73,119,178,249,329],[76,123,183,255,335],[79,126,187,261,341],[82,130,192,266,348],[85,134,196,271,353]]},"cable-row":{"m":[[26,40,57,78,101],[30,44,63,84,108],[33,49,68,90,115],[37,53,73,96,122],[40,57,78,102,128],[44,61,83,107,134],[47,65,87,112,140],[50,69,91,117,145],[53,72,96,122,150],[56,76,100,127,155],[59,79,104,131,160],[62,83,107,135,165],[65,86,111,139,170],[68,89,115,143,174],[70,92,118,147,178],[73,95,122,151,182],[76,98,125,155,186],[78,101,128,158,190],[81,104,131,162,194]],"f":[[14,23,35,50,66],[16,26,38,53,69],[18,28,41,56,73],[19,30,43,59,76],[21,32,45,62,79],[22,34,48,64,82],[24,35,50,66,85],[25,37,51,69,87],[26,38,53,71,89],[28,40,55,73,92],[29,41,57,75,94],[30,43,58,76,96],[31,44,60,78,98],[32,45,61,80,100],[33,47,63,82,102],[34,48,64,83,103],[35,49,66,85,105]]},"db-bench":{"m":[[9,16,24,35,47],[11,18,27,39,51],[13,20,30,42,55],[14,22,33,45,58],[16,24,35,48,62],[17,26,37,51,65],[19,28,40,53,68],[21,30,42,56,71],[22,32,44,58,74],[24,34,46,61,76],[25,36,48,63,79],[27,37,50,65,82],[28,39,52,68,84],[29,41,54,70,86],[31,42,56,72,89],[32,44,58,74,91],[33,45,59,76,93],[35,47,61,78,95],[36,48,63,80,97]],"f":[[4,8,14,21,30],[4,9,15,23,32],[5,10,16,25,34],[6,11,18,26,36],[7,12,19,28,38],[7,13,20,29,39],[8,14,21,30,41],[9,14,22,32,42],[9,15,23,33,44],[10,16,24,34,45],[10,17,25,35,46],[11,18,26,36,47],[12,18,27,37,48],[12,19,28,38,50],[13,20,28,39,51],[13,20,29,40,52],[14,21,30,41,53]]},"leg-curl":{"m":[[23,38,58,83,111],[26,42,63,89,117],[29,45,67,94,123],[31,49,72,99,128],[34,52,76,103,134],[36,55,79,108,139],[39,58,83,112,144],[41,61,86,116,148],[44,64,90,120,152],[46,67,93,123,157],[48,69,96,127,161],[50,72,99,130,164],[52,74,102,134,168],[54,77,105,137,172],[56,79,107,140,175],[58,81,110,143,179],[60,84,113,146,182],[62,86,115,149,185],[63,88,118,152,188]],"f":[[14,25,39,57,77],[15,26,41,60,80],[17,28,43,62,83],[18,30,45,64,86],[19,31,47,67,88],[20,33,49,69,90],[21,34,51,70,93],[22,35,52,72,95],[23,36,53,74,97],[24,37,55,76,98],[25,39,56,77,100],[26,40,57,79,102],[26,41,59,80,103],[27,41,60,81,105],[28,42,61,83,106],[29,43,62,84,108],[29,44,63,85,109]]},"triceps-pushdown":{"m":[[8,17,29,46,65],[9,19,32,49,69],[11,21,35,53,74],[13,23,38,57,78],[14,26,41,60,82],[16,28,44,63,85],[17,30,46,66,89],[19,32,49,69,92],[20,34,51,72,96],[22,36,53,75,99],[23,37,56,78,102],[25,39,58,80,105],[26,41,60,83,108],[28,43,62,85,110],[29,44,64,87,113],[30,46,66,90,116],[32,48,68,92,118],[33,49,70,94,121],[34,51,72,96,123]],"f":[[5,10,18,28,40],[6,11,20,30,42],[6,12,21,32,45],[7,14,23,34,47],[8,15,24,35,49],[9,16,25,37,50],[9,17,26,38,52],[10,18,28,40,54],[11,18,29,41,55],[11,19,30,42,57],[12,20,31,44,58],[13,21,32,45,59],[13,22,33,46,61],[14,22,33,47,62],[14,23,34,48,63],[15,24,35,49,64],[15,24,36,50,65]]},"biceps-curl":{"m":[[4,9,15,23,32],[5,10,16,25,34],[6,11,18,26,36],[6,11,19,28,38],[7,12,20,29,39],[8,13,21,30,41],[8,14,22,32,42],[9,15,23,33,44],[9,16,24,34,45],[10,16,25,35,47],[11,17,26,36,48],[11,18,27,37,49],[12,19,28,38,50],[12,19,28,39,51],[13,20,29,40,52],[13,21,30,41,53],[14,21,31,42,54],[14,22,31,43,55],[15,22,32,44,56]],"f":[[2,5,9,14,20],[3,6,10,15,21],[3,6,11,16,22],[3,7,11,17,23],[4,7,12,18,24],[4,8,12,18,25],[4,8,13,19,26],[5,9,14,20,27],[5,9,14,20,27],[5,9,15,21,28],[6,10,15,22,29],[6,10,16,22,29],[6,10,16,23,30],[7,11,16,23,31],[7,11,17,24,31],[7,11,17,24,32],[7,12,18,25,32]]},"lateral-raise":{"m":[[2,6,11,18,26],[3,6,12,19,28],[3,7,13,20,29],[4,8,14,22,31],[4,9,15,23,32],[5,9,16,24,33],[5,10,16,25,34],[6,10,17,26,35],[6,11,18,27,37],[6,12,19,28,38],[7,12,19,28,39],[7,13,20,29,40],[8,13,21,30,40],[8,14,22,31,41],[8,14,22,32,42],[9,15,23,32,43],[9,15,23,33,44],[10,16,24,34,45],[10,16,25,34,46]],"f":[[2,4,7,11,15],[2,5,8,12,16],[3,5,8,12,16],[3,5,8,12,17],[3,6,9,13,17],[3,6,9,13,18],[3,6,9,14,18],[4,6,10,14,19],[4,6,10,14,19],[4,7,10,14,19],[4,7,10,15,20],[4,7,11,15,20],[4,7,11,15,20],[5,7,11,16,20],[5,8,11,16,21],[5,8,11,16,21],[5,8,12,16,21]]},"goblet-squat":{"m":[[9,18,30,46,64],[10,19,32,48,67],[11,21,34,51,70],[12,22,36,53,72],[13,24,38,55,75],[14,25,40,57,77],[15,26,41,59,80],[16,28,43,61,82],[17,29,44,63,84],[18,30,46,65,86],[19,31,47,66,88],[20,32,49,68,90],[21,34,50,70,91],[22,35,51,71,93],[23,36,52,73,95],[23,37,54,74,96],[24,38,55,75,98],[25,38,56,77,100],[26,39,57,78,101]],"f":[[9,15,23,34,46],[9,16,24,35,47],[9,16,25,36,48],[10,17,25,36,49],[10,17,26,37,49],[10,17,27,38,50],[11,18,27,38,51],[11,18,28,39,51],[11,19,28,39,52],[12,19,28,40,52],[12,19,29,40,53],[12,20,29,41,54],[12,20,30,41,54],[13,20,30,42,54],[13,20,30,42,55],[13,21,31,42,55],[13,21,31,43,56]]},"face-pull":{"m":[[7,17,31,50,72],[8,19,34,53,76],[10,21,37,57,80],[11,23,39,60,84],[13,25,42,63,88],[14,27,44,66,91],[15,29,47,69,95],[17,30,49,72,98],[18,32,51,75,101],[19,34,53,77,104],[21,35,55,80,107],[22,37,57,82,110],[23,39,59,84,112],[24,40,61,87,115],[25,42,63,89,117],[26,43,65,91,120],[28,44,66,93,122],[29,46,68,95,125],[30,47,70,97,127]],"f":[[6,14,24,38,54],[7,15,26,41,57],[9,17,28,43,60],[9,18,30,45,62],[10,19,32,47,65],[11,21,33,49,67],[12,22,35,51,69],[13,23,36,53,71],[14,24,38,54,73],[15,25,39,56,75],[15,26,40,57,77],[16,27,41,59,78],[17,28,43,60,80],[18,29,44,61,81],[18,30,45,63,83],[19,31,46,64,84],[20,31,47,65,86]]}};
// Chest press, lat pulldown and machine row (used for the low row), same source and layout.
// Pull-ups are in kg added on top of body weight, negative meaning assistance, so they rank assisted pull-ups.
Object.assign(STD, {"chest-press":{"m":[[20,37,59,87,119],[24,41,65,94,126],[27,45,70,100,134],[30,50,75,106,141],[33,53,80,112,147],[36,57,85,117,154],[39,61,89,123,160],[42,64,93,128,165],[45,68,98,132,171],[47,71,102,137,176],[50,74,105,142,181],[53,78,109,146,186],[55,81,113,150,191],[58,84,116,154,195],[60,87,120,158,200],[62,89,123,162,204],[65,92,126,166,208],[67,95,129,169,212],[69,98,132,173,216]],"f":[[7,16,29,46,66],[8,18,31,48,69],[9,19,33,50,71],[10,20,34,52,73],[11,21,36,54,75],[11,22,37,56,77],[12,23,38,57,79],[13,24,39,59,81],[14,25,41,60,82],[14,26,42,61,84],[15,27,43,63,85],[15,27,44,64,87],[16,28,45,65,88],[16,29,46,66,89],[17,30,46,67,90],[17,30,47,68,92],[18,31,48,69,93]]},"lat-pulldown":{"m":[[29,43,60,79,101],[32,47,64,85,107],[35,50,69,90,113],[39,54,73,95,118],[42,57,77,99,123],[44,61,81,104,128],[47,64,85,108,133],[50,67,88,112,137],[52,70,92,116,142],[55,73,95,120,146],[57,76,98,123,150],[60,79,101,127,154],[62,81,104,130,157],[64,84,107,133,161],[66,86,110,136,164],[68,89,112,139,167],[70,91,115,142,171],[72,93,118,145,174],[74,95,120,148,177]],"f":[[17,26,38,51,66],[19,28,40,54,69],[20,30,42,56,72],[22,32,44,58,74],[23,33,46,60,76],[24,35,47,62,79],[25,36,49,64,81],[26,37,51,66,83],[27,38,52,68,85],[28,40,53,69,86],[29,41,55,71,88],[30,42,56,72,90],[31,43,57,74,91],[32,44,58,75,93],[33,45,59,76,94],[34,46,61,77,95],[34,47,62,79,97]]},"low-row":{"m":[[23,41,66,97,131],[27,47,73,105,141],[31,52,80,113,151],[35,57,86,121,159],[39,62,92,128,168],[43,67,98,135,176],[47,72,104,142,184],[51,77,110,148,191],[54,81,115,155,198],[58,86,120,161,205],[62,90,125,167,211],[65,94,130,172,218],[68,98,135,178,224],[72,102,140,183,230],[75,106,144,188,236],[78,110,148,193,241],[81,113,153,198,247],[84,117,157,203,252],[87,120,161,207,257]],"f":[[15,27,42,62,83],[17,29,45,65,87],[18,31,47,67,90],[19,32,49,70,93],[21,34,51,72,96],[22,35,53,75,98],[23,37,55,77,101],[24,38,57,79,103],[25,40,58,80,105],[26,41,60,82,107],[27,42,61,84,109],[28,43,62,86,111],[29,44,64,87,113],[30,45,65,89,114],[30,46,66,90,116],[31,47,67,91,117],[32,48,69,93,119]]},"assisted-pullup":{"m":[[-5,7,22,39,56],[-4,9,25,42,61],[-4,11,27,45,64],[-3,12,29,48,68],[-2,13,31,50,71],[-2,14,32,52,73],[-2,14,33,54,75],[-2,15,34,56,77],[-2,15,35,57,79],[-2,15,36,58,81],[-3,15,36,59,82],[-3,15,37,60,83],[-4,15,37,60,84],[-5,15,37,60,85],[-6,14,36,61,85],[-7,13,36,61,86],[-8,13,36,61,86],[-9,12,35,60,86],[-10,11,35,60,86]],"f":[[-14,-5,6,17,30],[-14,-5,7,19,33],[-14,-4,8,21,35],[-15,-4,8,22,37],[-16,-4,9,23,38],[-16,-5,9,24,39],[-18,-5,9,24,40],[-19,-6,8,24,41],[-20,-7,8,24,41],[-21,-8,7,24,41],[-23,-9,7,24,41],[-24,-10,6,23,41],[-26,-12,5,22,40],[-28,-13,3,21,40],[-30,-15,2,20,39],[-32,-17,1,19,38],[-34,-18,-1,18,37]]}});
// Exercises whose standards are kg added to body weight. Their sets log the assistance in w.
const ON_BW = { 'assisted-pullup': 1 };
const rankable = id => !!STD[id] && ['w', 'a'].includes(exById(id).type);
// Estimated max from one set, in the same units as stdAt. Assisted sets count the body weight you actually pulled.
function setMax(exId, s, bw) {
  if (!ON_BW[exId]) return s.w ? e1rm(s) : 0;
  const load = (bw || 0) - (s.w || 0);
  return s.r > 0 && load > 0 ? e1rm({ w: load, r: s.r }) : 0;
}
const sessMax = (exId, sets, bw) => Math.max(0, ...sets.map(s => setMax(exId, s, bw)));
// How a max reads to the lifter. For assisted pull-ups that's the assistance, or the weight added.
function fmtMax(exId, v, bw) {
  if (!ON_BW[exId]) return `${fmtN(Math.round(v))} kg`;
  const x = Math.round(v - bw);
  return x < 0 ? `${fmtN(-x)} kg assistance` : x === 0 ? 'body weight' : `body weight + ${fmtN(x)} kg`;
}
const LEVELS = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'];
const LEVEL_PCT = [5, 20, 50, 80, 95];
const sexOf = pid => { const p = D.records[pid]; return p && (p.sex === 'm' || p.sex === 'f') ? p.sex : null; };
// Latest logged body weight, or the one set on the profile.
function bwOf(pid) {
  const b = recs('body', pid).sort((a, c) => c.date.localeCompare(a.date))[0];
  if (b && b.kg) return b.kg;
  const p = D.records[pid]; return p && p.bw ? p.bw : null;
}
// The five level thresholds at this body weight, read between the 5 kg rows.
function stdAt(exId, sex, bw) {
  const t = STD[exId] && STD[exId][sex]; if (!t || !bw) return null;
  const start = sex === 'm' ? 50 : 40, top = start + 5 * (t.length - 1);
  const x = (Math.min(Math.max(bw, start), top) - start) / 5, i = Math.min(Math.floor(x), t.length - 2), f = x - i;
  return t[i].map((v, j) => v + (t[i + 1][j] - v) * f + (ON_BW[exId] ? bw : 0));
}
// Share of lifters you're stronger than, read between the level thresholds.
function pctOf(v, th) {
  if (v <= 0) return 0;
  if (v < th[0]) return (LEVEL_PCT[0] * v) / th[0];
  if (v >= th[4]) return Math.min(99, 95 + (4 * (v - th[4])) / Math.max(1, th[4] - th[3]));
  let i = 0; while (v >= th[i + 1]) i++;
  return LEVEL_PCT[i] + ((LEVEL_PCT[i + 1] - LEVEL_PCT[i]) * (v - th[i])) / (th[i + 1] - th[i]);
}
const levelOf = (v, th) => th.reduce((n, t) => (v >= t ? n + 1 : n), 0) - 1;
// Best estimated 1-rep max in the last 12 weeks, or ever if nothing that recent.
function recentMax(pid, exId, bw) {
  const ss = sessionsFor(pid, exId); if (!ss.length) return null;
  const since = Date.now() - 84 * DAY, recent = ss.filter(x => x.t >= since);
  return Math.max(...(recent.length ? recent : ss).map(x => sessMax(exId, x.sets, bw)));
}
// Body weight on a given day: the latest weigh-in up to then, or the profile weight.
function bwAt(pid, t) {
  const day = dayKey(t), logs = recs('body', pid).sort((a, c) => c.date.localeCompare(a.date));
  const b = logs.find(x => x.date <= day) || logs[logs.length - 1];
  if (b && b.kg) return b.kg;
  const p = D.records[pid]; return p && p.bw ? p.bw : null;
}
const median = xs => { const a = xs.slice().sort((x, y) => x - y), m = Math.floor((a.length - 1) / 2); return a.length % 2 ? a[m] : (a[m] + a[m + 1]) / 2; };
const levelFromPct = q => LEVEL_PCT.reduce((n, x) => (q >= x ? n + 1 : n), 0) - 1;
// Ranking as it stood at time t. Each exercise counts its best estimated max from the 12 weeks
// before t (or ever, if none that recent). An exercise first done later counts at its first result,
// so adding a new exercise doesn't move the ranking. The overall is the average across exercises.
// `extra` holds unsaved workouts.
function overallAt(pid, t, extra) {
  const sex = sexOf(pid), bw = bwAt(pid, t); if (!sex || !bw) return null;
  extra = extra || [];
  const all = workouts(pid).filter(w => !extra.some(e => e.id === w.id)).concat(extra).sort((a, b) => a.start - b.start);
  const since = t - 84 * DAY, per = {};
  Object.keys(STD).forEach(id => {
    if (!rankable(id)) return;
    let best = 0, recent = 0, first = 0;
    all.forEach(w => w.items.forEach(it => {
      if (it.ex !== id) return;
      const m = sessMax(id, it.sets, bw); if (!m) return;
      if (!first) first = m;
      if (w.start > t) return;
      best = Math.max(best, m); if (w.start >= since) recent = Math.max(recent, m);
    }));
    const v = recent || best || first; if (!v) return;
    const th = stdAt(id, sex, bw), q = pctOf(v, th);
    per[id] = { v, th, pct: q, lvl: levelOf(v, th), ratio: v / th[2], done: !!(recent || best), sex, bw };
  });
  const xs = Object.values(per); if (!xs.length || !xs.some(x => x.done)) return null;
  const avg = xs.reduce((n, x) => n + x.pct, 0) / xs.length;
  return { pct: avg, lvl: levelFromPct(avg), ratio: xs.reduce((n, x) => n + x.ratio, 0) / xs.length, per, sex, bw };
}
// Overall ranking after each workout, oldest first.
const rankSeries = pid => workouts(pid).slice().reverse().map(w => { const o = overallAt(pid, w.end || w.start); return o ? { t: w.start, w, pct: o.pct } : null; }).filter(Boolean);
const fmtPct = q => (q < 10 ? fmtN(Math.round(q * 10) / 10) : String(Math.round(q)));
const fmtPts = d => (Math.abs(d) < 0.05 ? 'no change' : `${d > 0 ? '+' : '−'}${fmtN(Math.abs(d) < 10 ? Math.round(Math.abs(d) * 10) / 10 : Math.round(Math.abs(d)))} pts`);
// One line on how a workout moved the ranking, with any level-ups.
function rankChangeHtml(pid, before, after, named) {
  if (!after) return '';
  const d = before ? after.pct - before.pct : null;
  const ups = before ? Object.keys(after.per).filter(id => before.per[id] && after.per[id].lvl > before.per[id].lvl) : [];
  return `<div class="rank-change">${named ? `<span class="dot ${pcls(pid)}"></span>` : ''}<div><p><b>${named ? `${esc(pname(pid))}: ` : 'After this workout: '}stronger than ${fmtPct(after.pct)}% of lifters</b> <span class="${d > 0.05 ? 'up' : 'muted'}">${d == null ? '(first ranking)' : fmtPts(d)}</span></p>
    ${ups.length ? `<p class="small">${ups.map(id => `${esc(exById(id).name)}: ${levelName(before.per[id].lvl)} → <b>${levelName(after.per[id].lvl)}</b>`).join('<br>')}</p>` : ''}</div></div>`;
}
function compareFor(pid, exId) {
  const ex = exById(exId), sex = sexOf(pid), bw = bwOf(pid);
  if (!rankable(exId) || !sex || !bw) return null;
  const v = recentMax(pid, exId, bw); if (!v) return null;
  const th = stdAt(exId, sex, bw);
  return { v, th, pct: pctOf(v, th), lvl: levelOf(v, th), sex, bw };
}
function ladder(c, cls) {
  const pos = Math.max(0, Math.min(100, c.pct));
  return `<div class="ladder ${cls}" role="img" aria-label="Stronger than about ${Math.round(c.pct)}% of lifters"><div class="ladder-track"><i style="width:${pos}%"></i>${LEVEL_PCT.map(q => `<b style="left:${q}%"></b>`).join('')}<span class="ladder-dot" style="left:${pos}%"></span></div>
    <div class="ladder-labels">${LEVELS.map((l, i) => `<span style="left:${LEVEL_PCT[i]}%">${l.slice(0, 3)}</span>`).join('')}</div></div>`;
}
const levelName = i => (i < 0 ? 'Below Beginner' : LEVELS[i]);
// One number per session for an exercise, higher is better (assisted: less help, then more reps).
function score(type, sets) {
  if (!sets.length) return null;
  if (type === 'w') return Math.max(...sets.map(s => (s.w ? e1rm(s) : (s.r || 0) / 100)));
  if (type === 'a') return Math.max(...sets.filter(s => s.r > 0).map(s => -(s.w || 0) + (s.r || 0) / 1000), -1e9);
  if (type === 'bw') return Math.max(...sets.map(s => s.r || 0));
  if (type === 't') return Math.max(...sets.map(s => s.t || 0));
  return null;
}
function bestSet(type, sets) {
  let best = null, bs = -Infinity;
  sets.forEach(s => { const v = score(type, [s]); if (v != null && v > bs) { bs = v; best = s; } });
  return best;
}
function computePRs(w) {
  const prs = [];
  w.items.forEach(it => {
    const ex = exById(it.ex);
    if (ex.type === 'c' || !it.sets.length) return;
    let prior = -Infinity, had = false;
    workouts(w.person).forEach(o => {
      if (o.id === w.id || o.start >= w.start) return;
      o.items.forEach(oi => { if (oi.ex === it.ex && oi.sets.length) { had = true; prior = Math.max(prior, score(ex.type, oi.sets)); } });
    });
    const now = score(ex.type, it.sets);
    if (had && now != null && now > prior + 1e-9) prs.push({ ex: it.ex, label: fmtSet(ex, bestSet(ex.type, it.sets)) });
  });
  return prs;
}
function nextRoutine(pid) {
  const rs = routines(pid);
  if (!rs.length) return null;
  const last = workouts(pid).find(w => rs.some(r => r.id === w.routine));
  if (!last) return rs[0];
  return rs[(rs.findIndex(r => r.id === last.routine) + 1) % rs.length];
}

/* ---------- app state ---------- */
const S = { tab: 'today', view: null, viewP: null, sheet: null, rest: null, startMode: 'new', syncBusy: false };
const viewPerson = () => (S.viewP && D.records[S.viewP] && !D.records[S.viewP].deleted ? S.viewP : D.me);

/* ---------- toast ---------- */
let toastTimer;
function toast(msg, ms) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms || 2800);
}

/* ---------- render ---------- */
function render() {
  const main = $('#main');
  document.body.classList.toggle('no-user', !me());
  if (!me()) { document.body.classList.remove('in-workout'); main.innerHTML = renderStart(); return; }
  if (S.view === 'workout' && D.active) {
    document.body.classList.add('in-workout');
    main.innerHTML = renderWorkout();
    renderRest();
    return;
  }
  S.view = null;
  document.body.classList.remove('in-workout');
  $('#rest').hidden = true;
  main.innerHTML = ({ today: renderToday, progress: renderProgress, history: renderHistory, plan: renderPlan, more: renderMore })[S.tab]();
  renderTabs();
  bindCharts(main);
}
function renderTabs() {
  const tabs = [['today', 'Today'], ['progress', 'Progress'], ['history', 'History'], ['plan', 'Plan'], ['more', 'More']];
  $('#tabs').innerHTML = tabs.map(([k, l]) => `<button class="tab" data-act="tab" data-tab="${k}"${S.tab === k ? ' aria-current="page"' : ''}>${I[k]}<span>${l}</span></button>`).join('');
}
function personChips(pid, act) {
  const ps = people();
  if (ps.length < 2) return '';
  return `<div class="chips" role="group" aria-label="Whose">${ps.map(p => `<button class="chip ${pcls(p.id)}" data-act="${act || 'view-p'}" data-p="${p.id}" aria-pressed="${p.id === pid}"><span class="dot"></span>${esc(p.id === D.me ? `${p.name} (you)` : p.name)}</button>`).join('')}</div>`;
}

/* ---------- start / welcome ---------- */
function painsHtml() {
  return `<div class="pains">
    <div class="pain"><b>“What did I lift last time?”</b><span>Every set shows last session's weight and reps, and fills the weight in for you.</span></div>
    <div class="pain"><b>“Am I actually getting stronger?”</b><span>Each exercise gets a chart, and Reps tells you when you've earned a heavier weight.</span></div>
    <div class="pain"><b>“Guessing how long I've rested.”</b><span>Tick a set and the rest timer starts on its own, with a beep when it's time.</span></div>
    <div class="pain"><b>“We train together but track apart.”</b><span>You each log on your own phone and can see each other's workouts and progress.</span></div>
  </div>`;
}
function renderStart() {
  let form;
  if (S.startMode === 'join') {
    form = `<div class="card stack"><h2>Join your partner</h2>
      <p class="small muted">On their phone: More › Train together › Copy invite code. Paste it here.</p>
      <input type="text" id="join-code" placeholder="reps:…" autocomplete="off" autocapitalize="off" spellcheck="false">
      <button class="btn primary wide" data-act="join">Join</button>
      <button class="link" data-act="start-mode" data-m="new">Start fresh instead</button></div>`;
  } else if (S.startMode === 'pick') {
    const ps = people();
    form = `<div class="card stack"><h2>Which one is you?</h2>
      <div class="menu">${ps.map(p => `<button data-act="pick-me" data-p="${p.id}"><span class="dot ${pcls(p.id)}"></span>${esc(p.name)}</button>`).join('')}</div>
      <p class="small muted">New here? Enter your name to get your own Workout A and B.</p>
      <input type="text" id="start-name" placeholder="Your name" autocomplete="given-name" maxlength="30">
      <button class="btn primary wide" data-act="start">I'm new</button></div>`;
  } else {
    form = `<div class="card stack"><h2>Let's set you up</h2>
      <input type="text" id="start-name" placeholder="Your name" autocomplete="given-name" maxlength="30">
      <button class="btn primary wide" data-act="start">Start with Workout A and B</button>
      <button class="link" data-act="start-mode" data-m="join">Have an invite code from your partner? Join instead</button></div>`;
  }
  return `<div class="welcome"><img class="welcome-mark" src="icons/kettlebells-180.png" alt="">
    <div class="hero"><span class="brand">Reps</span><h1>Lifting gets easier when you can see it.</h1></div>
    ${painsHtml()}${form}</div>`;
}

/* ---------- today ---------- */
function crewPicker() {
  const others = localPeople().filter(p => p.id !== D.me);
  if (!others.length) return '';
  const off = D.settings.crewOff || [];
  return `<p class="lab" style="margin-bottom:6px">Who's training</p><div class="chips" style="margin-bottom:12px"><span class="chip ${pcls(D.me)}" aria-pressed="true"><span class="dot"></span>${esc(me().name)}</span>${others.map(o => `<button class="chip ${pcls(o.id)}" data-act="crew" data-p="${o.id}" aria-pressed="${!off.includes(o.id)}"><span class="dot"></span>${esc(o.name)}</button>`).join('')}</div>`;
}
function renderToday() {
  const p = me(), now = Date.now();
  const nx = nextRoutine(p.id);
  let h = `<div class="hero"><span class="lab">${fmtDay(now)}</span><h1>${D.active ? 'Workout in progress' : nx ? `${esc(nx.name)} is next` : `Hi ${esc(p.name)}`}</h1></div>`;
  if (D.active && !D.active.editing) {
    h += `<div class="card resume"><div><h3>${esc(D.active.name)}</h3><p class="small muted">Started ${fmtDur(now - D.active.start)} ago · ${countDone(D.active)} sets done</p></div><button class="btn primary" data-act="resume">Resume</button></div>`;
  } else if (nx) {
    const names = nx.items.map(i => exById(i.ex).name);
    h += `<div class="card"><h2>${esc(nx.name)}</h2><div class="next-list">${names.map(n => `<span>${esc(n)}</span>`).join('')}</div>
      ${crewPicker()}
      <button class="btn primary wide" data-act="start-wk" data-r="${nx.id}">${I.play} Start ${esc(nx.name)}</button>
      <div class="alt-row">${routines(p.id).filter(r => r.id !== nx.id).map(r => `<button class="link" data-act="start-wk" data-r="${r.id}">Do ${esc(r.name)} instead</button>`).join('')}<button class="link" data-act="start-wk" data-r="">Empty workout</button></div></div>`;
  } else {
    h += `<div class="empty"><p>You don't have a plan yet.</p><button class="btn primary" data-act="start-wk" data-r="">Start an empty workout</button></div>`;
  }
  // this week
  const ws = weekStart(now), mine = workouts(p.id).filter(w => w.start >= ws);
  const daysOn = new Set(mine.map(w => dayKey(w.start)));
  const goal = D.settings.goal || 2;
  h += `<div class="sec-head"><h2>This week</h2><span class="pill ${mine.length >= goal ? 'good' : ''}">${mine.length} of ${goal}</span></div>
    <div class="card flat"><div class="week">${[0, 1, 2, 3, 4, 5, 6].map(i => {
      const t = ws + i * DAY + 3600000 * 12, on = daysOn.has(dayKey(t)), today = dayKey(t) === dayKey(now);
      return `<div class="wd${on ? ' on' : ''}${today ? ' today' : ''}"><span class="lab">${WD[new Date(t).getDay()].slice(0, 1)}</span><i>${on ? I.check : new Date(t).getDate()}</i></div>`;
    }).join('')}</div></div>`;
  // partners
  const others = people().filter(o => o.id !== p.id);
  if (others.length) {
    h += `<div class="sec-head"><h2>Training together</h2>${syncPill()}</div><div class="card flat">${others.map(o => {
      const lw = workouts(o.id)[0];
      const wk = workouts(o.id).filter(w => w.start >= ws).length;
      const meta = lw ? `${esc(lw.name)} · ${fmtWhen(lw.start)}${lw.prs && lw.prs.length ? ` · ${lw.prs.length} new best${lw.prs.length > 1 ? 's' : ''}` : ''}` : 'No workouts yet';
      return `<button class="mate ${pcls(o.id)}" data-act="${lw ? 'open-wk' : 'view-progress'}" data-w="${lw ? lw.id : ''}" data-p="${o.id}"><span class="dot"></span><span><span class="mate-name">${esc(o.name)}</span><span class="mate-meta" style="display:block">${meta}</span></span><span class="pill">${wk} this week</span></button>`;
    }).join('')}</div>`;
  } else if (!syncOn()) {
    h += `<div class="sec-head"><h2>Training together</h2></div><div class="note">Training with someone? Add them in <button class="link" data-act="tab" data-tab="more">More › People on this phone</button> and log both of you here.</div>`;
  }
  // recent bests
  const bests = [];
  workouts(p.id).slice(0, 8).forEach(w => (w.prs || []).forEach(pr => bests.push({ pr, w })));
  if (bests.length) {
    h += `<div class="sec-head"><h2>Recent bests</h2></div><div class="list">${bests.slice(0, 5).map(({ pr, w }) => `<button class="row" data-act="open-ex" data-ex="${esc(pr.ex)}" data-p="${p.id}"><span><span class="row-name">${esc(exById(pr.ex).name)}</span><span class="row-meta">${fmtWhen(w.start)}</span></span><span class="row-side up">${esc(pr.label)}</span></button>`).join('')}</div>`;
  }
  return h;
}
const crewOf = a => (a.crew && a.crew.length ? a.crew : [a.person]);
const setsOf = (it, pid) => (it.by && it.by[pid]) || [];
const allSets = it => Object.values(it.by || {}).flat();
const countDone = a => a.items.reduce((n, it) => n + allSets(it).filter(s => s.done).length, 0);
// Older saved workouts in progress kept one list of sets per exercise.
function normActive(a) {
  if (!a) return;
  if (!a.crew) a.crew = [a.person];
  if (!a.ids) a.ids = { [a.person]: a.id };
  a.items.forEach(it => { if (!it.by) { it.by = { [a.person]: it.sets || [] }; delete it.sets; } });
}

/* ---------- workout ---------- */
function defaultsFor(ex) {
  if (ex.type === 'c') return { n: 1, lo: 15, hi: 20, rest: 0 };
  if (ex.type === 't') return { n: 3, lo: 20, hi: 30, rest: 60 };
  return { n: 3, lo: 8, hi: 12, rest: 90 };
}
function freshSets(pid, t, before) {
  const prev = lastEntry(pid, t.ex, before);
  const ps = prev ? prev.it.sets : [];
  const ex = exById(t.ex), sets = [];
  for (let i = 0; i < (t.n || 1); i++) {
    const p = ps[i] || ps[ps.length - 1];
    const w = !hasStep(ex.type) ? null : p ? (p.w != null ? p.w : null) : startOf(pid, t.ex);
    sets.push({ w, r: null, t: null, m: null, l: ex.type === 'c' && p && p.l != null ? p.l : null, done: false, auto: w != null });
  }
  return sets;
}
function makeItem(pids, t, before) {
  const by = {};
  pids.forEach(pid => { by[pid] = freshSets(pid, t, before); });
  return { k: uid(), ex: t.ex, n: t.n, lo: t.lo, hi: t.hi, rest: t.rest, g: t.g || null, by };
}
function startWorkout(rid) {
  if (D.active) { S.view = 'workout'; render(); wake(true); return; }
  const r = rid ? D.records[rid] : null;
  const crew = [D.me].concat(crewOn().map(p => p.id));
  const ids = {}; crew.forEach(pid => { ids[pid] = uid(); });
  D.active = { id: ids[D.me], ids, crew, kind: 'workout', person: D.me, routine: r ? r.id : null, name: r ? r.name : 'Workout', start: Date.now(), items: (r ? r.items : []).map(t => makeItem(crew, t)) };
  save();
  S.view = 'workout';
  render();
  window.scrollTo(0, 0);
  wake(true);
  unlockAudio();
}
function renderWorkout() {
  const a = D.active;
  let h = `<header class="wk-head"><button class="icon-btn" data-act="wk-hide" aria-label="Back to Today">${I.back}</button>
    <div class="wk-title"><h2>${esc(a.name)}</h2><p class="lab num">${crewOf(a).length > 1 ? `${crewOf(a).map(pid => esc(pname(pid))).join(' & ')} · ` : ''}<span id="wk-clock">${a.editing ? fmtDay(a.start) : mmss((Date.now() - a.start) / 1000)}</span></p></div>
    <button class="btn small primary" data-act="wk-finish">${a.editing ? 'Save' : 'Finish'}</button></header><div class="wk-body">`;
  const items = a.items;
  if (!items.length) h += `<div class="empty"><p>Add the first exercise to get going.</p></div>`;
  for (let i = 0; i < items.length;) {
    const it = items[i];
    let j = i + 1;
    if (it.g) while (j < items.length && items[j].g === it.g) j++;
    if (j - i > 1) {
      h += `<div class="superset"><p class="lab ss-lab">${I.link} Superset · alternate, rest after both</p>${items.slice(i, j).map(exCard).join('')}</div>`;
      i = j;
    } else { h += exCard(it); i++; }
  }
  h += `<div class="wk-actions"><button class="btn wide" data-act="pick" data-mode="add-active">${I.plus} Add exercise</button>
    ${a.editing ? '<button class="btn wide quiet" data-act="wk-cancel-edit">Cancel editing</button>' : '<button class="btn wide quiet danger" data-act="wk-discard">Discard workout</button>'}</div></div>`;
  return h;
}
function exCard(it) {
  const a = D.active, ex = exById(it.ex), crew = crewOf(a);
  const f = fieldsFor(ex.type);
  const head = f.map(x => `<span class="lab" style="text-align:center">${x === 'w' ? (ex.type === 'a' ? 'assist kg' : ex.each ? 'kg each' : 'kg') : x === 'l' ? lvlName(ex) : FIELD_LABEL[x]}</span>`).join('');
  const cls = hasStep(ex.type) ? 'cw' : 'c' + f.length;
  return `<section class="ex" id="ex-${it.k}">
    <div class="ex-top"><div><h3>${esc(ex.name)}</h3><p class="tgt">${esc(targetText(it, ex))}</p>${TIPS[ex.id] ? `<button class="tips-btn" data-act="tips" data-k="${it.k}" aria-expanded="${!!(S.tips && S.tips[it.k])}">${I.info} ${S.tips && S.tips[it.k] ? 'Hide tips' : 'Form tips'}</button>` : ''}</div><button class="icon-btn" data-act="ex-menu" data-k="${it.k}" aria-label="Options for ${esc(ex.name)}">${I.dots}</button></div>
    ${S.tips && S.tips[it.k] ? tipsHtml(ex.id) : ''}
    ${crew.map(pid => {
      const prev = lastEntry(pid, it.ex, a.editing ? a.start : null, a.ids ? a.ids[pid] : a.id);
      const ps = prev ? prev.it.sets : [], sets = setsOf(it, pid);
      return `<div class="who-block">${crew.length > 1 ? `<p class="who ${pcls(pid)}"><span class="dot"></span>${esc(pname(pid))}</p>` : ''}
        ${hintFor(it, ex, prev, pid)}
        <div class="sets"><div class="set-head ${cls}"><span class="lab" style="text-align:center">set</span><span class="lab">last</span>${head}<span></span></div>
        ${sets.map((s, i) => setRow(it, ex, s, i, ps[i], pid)).join('')}</div>
        <div class="ex-foot"><button class="btn small quiet" data-act="set-add" data-k="${it.k}" data-p="${pid}">${I.plus} Set</button>${sets.length > 1 ? `<button class="btn small quiet" data-act="set-remove" data-k="${it.k}" data-p="${pid}">${I.minus} Set</button>` : ''}</div></div>`;
    }).join('')}
  </section>`;
}
function placeholderFor(f, p, it) {
  if (f === 'w') return p && p.w != null ? fmtN(p.w) : '';
  if (f === 'r') return p && p.r != null ? p.r : (it.hi || '');
  if (f === 't') return p && p.t != null ? p.t : (it.lo || '');
  if (f === 'm') return p && p.m != null ? fmtN(p.m) : (it.lo || '');
  if (f === 'l') return p && p.l != null ? fmtN(p.l) : '';
  return '';
}
function setRow(it, ex, s, i, p, pid) {
  const f = fieldsFor(ex.type);
  const step = hasStep(ex.type);
  const inputs = f.map(x => {
    const inp = `<input class="in num" data-f="${x}" inputmode="${x === 'r' || x === 't' ? 'numeric' : 'decimal'}" enterkeyhint="done" value="${s[x] == null ? '' : fmtN(s[x])}" placeholder="${esc(placeholderFor(x, p, it))}" aria-label="Set ${i + 1} ${x === 'l' ? lvlName(ex) : FIELD_LABEL[x]}">`;
    if (x !== 'w' || !step) return inp;
    return `<span class="wcell"><button class="step" data-act="step" data-d="-1" aria-label="Less weight, set ${i + 1}">${I.minus}</button>${inp}<button class="step" data-act="step" data-d="1" aria-label="More weight, set ${i + 1}">${I.plus}</button></span>`;
  }).join('');
  return `<div class="set-row ${step ? 'cw' : 'c' + f.length}${s.done ? ' done' : ''}" data-k="${it.k}" data-p="${pid}" data-i="${i}"><span class="sn">${i + 1}</span><span class="prev num">${p ? esc(fmtSet(ex, p, true)) : '—'}</span>${inputs}<button class="tick" data-act="tick" aria-label="Set ${i + 1} done" aria-pressed="${s.done ? 'true' : 'false'}">${I.check}</button></div>`;
}
function hintFor(it, ex, prev, pid) {
  if (!prev) {
    const st = startOf(pid, it.ex);
    if (st != null && hasStep(ex.type)) return `<div class="hint first"><p>Starting ${ex.type === 'a' ? 'assistance' : 'weight'}: ${fmtN(st)} kg. Adjust with − and + if it feels too easy or too hard.</p></div>`;
    if (ex.type === 'w') return `<div class="hint first"><p>First time: pick a weight you can lift ${rng(it.lo, it.hi)} times with 1–3 reps to spare.</p></div>`;
    if (ex.type === 'a') return `<div class="hint first"><p>First time: pick enough assistance to do ${rng(it.lo, it.hi)} clean reps. Less assistance is harder.</p></div>`;
    return '';
  }
  const ps = prev.it.sets;
  if (ex.type === 'c' || !it.hi || ps.length < it.n) return '';
  const key = ex.type === 't' ? 't' : 'r';
  if (!ps.slice(0, it.n).every(s => (s[key] || 0) >= it.hi)) return '';
  if (ex.type === 'w') {
    const top = Math.max(...ps.map(s => s.w || 0));
    if (!top) return '';
    const sug = Math.round((top + (ex.inc || 2.5)) * 100) / 100;
    return `<div class="hint"><p>You hit ${it.hi} on every set last time. Time to go heavier.</p><button class="btn small primary" data-act="apply" data-k="${it.k}" data-p="${pid}" data-v="${sug}">Use ${fmtN(sug)} kg</button></div>`;
  }
  if (ex.type === 'a') {
    const low = Math.min(...ps.map(s => (s.w == null ? 0 : s.w)));
    if (!low) return `<div class="hint"><p>You did every set with no assistance. Nice.</p></div>`;
    const sug = Math.max(0, Math.round((low - (ex.inc || 2.5)) * 100) / 100);
    return `<div class="hint"><p>You hit ${it.hi} on every set last time. Take away some help.</p><button class="btn small primary" data-act="apply" data-k="${it.k}" data-p="${pid}" data-v="${sug}">Use ${fmtN(sug)} kg</button></div>`;
  }
  if (ex.type === 't') return `<div class="hint"><p>You held ${it.hi} s on every set last time. Try holding a little longer.</p></div>`;
  return `<div class="hint"><p>You hit ${it.hi} on every set last time. Try a couple more reps.</p></div>`;
}
const itemOf = k => D.active && D.active.items.find(i => i.k === k);
function redrawCard(k) {
  const it = itemOf(k), el = document.getElementById('ex-' + k);
  if (it && el) el.outerHTML = exCard(it); else render();
}
function onSetInput(inp) {
  const row = inp.closest('.set-row'); if (!row || !D.active) return;
  const it = itemOf(row.dataset.k); if (!it) return;
  const pid = row.dataset.p, s = setsOf(it, pid)[Number(row.dataset.i)]; if (!s) return;
  s[inp.dataset.f] = parseNum(inp.value);
  inp.classList.remove('flag');
  if (inp.dataset.f === 'w' || inp.dataset.f === 'l') { s.auto = false; carryDown(it, pid, Number(row.dataset.i), inp.dataset.f); }
  save();
}
// A weight typed or stepped on one set flows into the sets after it, until a set you changed yourself.
function carryDown(it, pid, i, f) {
  const sets = setsOf(it, pid), v = sets[i][f];
  const card = document.getElementById('ex-' + it.k);
  for (let j = i + 1; j < sets.length; j++) {
    const t = sets[j];
    if (t.done) continue;
    if (!(t.auto || t[f] == null)) break;
    t[f] = v; t.auto = true;
    const el = card && card.querySelector(`.set-row[data-p="${pid}"][data-i="${j}"] [data-f="${f}"]`);
    if (el) { el.value = v == null ? '' : fmtN(v); el.classList.remove('flag'); }
  }
}
function stepWeight(btn) {
  const row = btn.closest('.set-row'), it = itemOf(row.dataset.k); if (!it) return;
  const pid = row.dataset.p, sets = setsOf(it, pid);
  const i = Number(row.dataset.i), s = sets[i], ex = exById(it.ex), inp = row.querySelector('[data-f="w"]');
  const before = [...sets.slice(0, i)].reverse().find(x => x.w != null);
  const base = s.w != null ? s.w : parseNum(inp.placeholder) != null ? parseNum(inp.placeholder) : before ? before.w : 0;
  s.w = Math.max(0, Math.round((base + Number(btn.dataset.d) * (ex.inc || 2.5)) * 100) / 100);
  s.auto = false;
  inp.value = fmtN(s.w); inp.classList.remove('flag');
  carryDown(it, pid, i, 'w');
  save();
}
function tick(btn) {
  const row = btn.closest('.set-row');
  const it = itemOf(row.dataset.k); if (!it) return;
  const i = Number(row.dataset.i), s = setsOf(it, row.dataset.p)[i];
  if (s.done) { s.done = false; row.classList.remove('done'); btn.setAttribute('aria-pressed', 'false'); save(); return; }
  const ex = exById(it.ex);
  let missing = null;
  fieldsFor(ex.type).forEach(f => {
    const inp = row.querySelector(`[data-f="${f}"]`);
    if (s[f] == null) {
      const v = parseNum(inp.placeholder);
      if (v == null) { if (f !== 'l' && !missing) { missing = inp; inp.classList.add('flag'); } }
      else { s[f] = v; inp.value = fmtN(v); }
    }
  });
  if (missing) { missing.focus(); toast(`Enter the ${missing.dataset.f === 'w' ? (ex.type === 'a' ? 'assistance' : 'weight') : FIELD_LABEL[missing.dataset.f]} first.`); save(); return; }
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  s.done = true;
  row.classList.add('done'); btn.setAttribute('aria-pressed', 'true');
  save();
  unlockAudio();
  // In a superset, rest only after the last exercise of the pair. Training together, rest once everyone has done this set.
  const a = D.active;
  if (it.g) { const grp = a.items.filter(x => x.g === it.g); if (grp.length > 1 && grp[grp.length - 1].k !== it.k) return; }
  if (crewOf(a).some(pid => { const o = setsOf(it, pid)[i]; return o && !o.done; })) return;
  const remaining = a.items.some(x => allSets(x).some(y => !y.done));
  if (it.rest && remaining) startRest(it.rest);
}

/* rest timer */
function startRest(sec) { S.rest = { end: Date.now() + sec * 1000, total: sec, rang: false }; renderRest(); }
function renderRest() {
  const bar = $('#rest');
  if (!S.rest || S.view !== 'workout') { bar.hidden = true; return; }
  const left = (S.rest.end - Date.now()) / 1000;
  const over = left <= 0;
  if (over && !S.rest.rang) { S.rest.rang = true; ding(); setTimeout(() => { if (S.rest && S.rest.rang && Date.now() - S.rest.end > 3500) { S.rest = null; renderRest(); } }, 4000); }
  const pct = Math.max(0, Math.min(100, (left / S.rest.total) * 100));
  bar.hidden = false;
  bar.classList.toggle('over', over);
  bar.innerHTML = `<div class="rest-in"><div><span class="lab">${over ? 'Rest done' : 'Resting'}</span><div class="rest-time num">${over ? 'Go' : mmss(left)}</div></div>
    <div class="btn-row"><button class="btn small" data-act="rest-add" data-v="-15">−15</button><button class="btn small" data-act="rest-add" data-v="15">+15</button><button class="btn small primary" data-act="rest-skip">${over ? 'OK' : 'Skip'}</button></div>
    <div class="rest-track"><i style="width:${pct}%"></i></div></div>`;
}
let actx = null;
function unlockAudio() {
  if (!D.settings.sound) return;
  try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { actx = null; }
}
function ding() {
  if (navigator.vibrate) { try { navigator.vibrate([180, 90, 180]); } catch (e) { /* ignore */ } }
  if (!D.settings.sound || !actx) return;
  try {
    [0, 0.22].forEach(off => {
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + off;
      o.frequency.value = 880; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.2);
    });
  } catch (e) { /* ignore */ }
}
let lock = null;
async function wake(on) {
  try {
    if (on && 'wakeLock' in navigator && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    if (!on && lock) { await lock.release(); lock = null; }
  } catch (e) { lock = null; }
}

/* finish */
function finishSheet() {
  const a = D.active, crew = crewOf(a);
  const total = a.items.reduce((n, it) => n + allSets(it).length, 0), done = countDone(a);
  const prs = [];
  if (done) crew.forEach(pid => computePRs(toRecord(a, pid)).forEach(x => prs.push(Object.assign({ pid }, x))));
  openSheet({ kind: 'html', html: `<div class="sheet-head"><h2>${a.editing ? 'Save changes?' : done ? 'Nice work' : 'Nothing logged yet'}</h2>${closeBtn()}</div>
    <div class="stack">
      <div class="tiles"><div class="tile"><span class="lab">Time</span><b class="num">${a.editing ? fmtDur((a.end || a.start) - a.start) : fmtDur(Date.now() - a.start)}</b></div><div class="tile"><span class="lab">Sets</span><b class="num">${done}</b></div><div class="tile"><span class="lab">New bests</span><b class="num">${prs.length}</b></div></div>
      ${prs.length ? `<div class="list">${prs.map(p => `<div class="row"><span class="row-name">${crew.length > 1 ? `<span class="dot ${pcls(p.pid)}" style="display:inline-block;margin-right:7px"></span>` : ''}${esc(exById(p.ex).name)}</span><span class="row-side up">${esc(p.label)}</span></div>`).join('')}</div>` : ''}
      ${done && !a.editing ? crew.map(pid => rankChangeHtml(pid, overallAt(pid, a.start - 1), overallAt(pid, Date.now(), [toRecord(a, pid)]), crew.length > 1)).join('') : ''}
      ${done < total ? `<p class="note">${total - done} set${total - done > 1 ? 's' : ''} not ticked. Only ticked sets are saved.</p>` : ''}
      <button class="btn primary wide" data-act="wk-save" ${done ? '' : 'disabled'}>${a.editing ? 'Save changes' : 'Save workout'}</button>
      <button class="btn wide" data-act="close">Keep going</button>
    </div>` });
}
function toRecord(a, pid) {
  pid = pid || a.person;
  const id = (a.ids && a.ids[pid]) || a.id;
  const base = a.editing ? clone(D.records[a.id]) : { id, kind: 'workout', person: pid, routine: a.routine, name: a.name, start: a.start, end: Date.now() };
  if (!a.editing && crewOf(a).length > 1) base.with = crewOf(a).filter(x => x !== pid);
  base.items = a.items.map(it => ({ ex: it.ex, n: it.n, lo: it.lo, hi: it.hi, sets: setsOf(it, pid).filter(s => s.done).map(s => {
    const o = {}; fieldsFor(exById(it.ex).type).forEach(f => { if (s[f] != null) o[f] = s[f]; else if (f !== 'l') o[f] = 0; }); return o;
  }) })).filter(it => it.sets.length);
  return base;
}
function saveWorkout() {
  const a = D.active;
  let nPr = 0;
  crewOf(a).forEach(pid => {
    const rec = toRecord(a, pid);
    if (!rec.items.length && !a.editing) return;
    rec.prs = computePRs(rec); nPr += rec.prs.length;
    put(rec);
    // Later workouts may have had a best that this edit changes.
    if (a.editing) workouts(rec.person).filter(w => w.start > rec.start).forEach(w => { const p = computePRs(w); if (JSON.stringify(p) !== JSON.stringify(w.prs || [])) { w.prs = p; put(w); } });
  });
  D.active = null; S.rest = null; save();
  closeSheet(); wake(false);
  S.view = null; S.tab = a.editing ? 'history' : 'today';
  render(); window.scrollTo(0, 0);
  toast(a.editing ? 'Changes saved.' : nPr ? `Saved. ${nPr} new best${nPr > 1 ? 's' : ''}!` : 'Workout saved.');
}
function editWorkout(id) {
  if (D.active && !D.active.editing) { toast('Finish or discard the workout in progress first.'); return; }
  const w = D.records[id];
  D.active = { id: w.id, ids: { [w.person]: w.id }, crew: [w.person], kind: 'workout', person: w.person, routine: w.routine, name: w.name, start: w.start, end: w.end, editing: true,
    items: w.items.map(it => { const o = Object.assign({}, it, { k: uid(), g: null, rest: 0, by: { [w.person]: it.sets.map(s => Object.assign({ w: null, r: null, t: null, m: null, l: null }, s, { done: true, auto: false })) } }); delete o.sets; return o; }) };
  save(); closeSheet(); S.view = 'workout'; render(); window.scrollTo(0, 0);
}

/* ---------- progress ---------- */
function sessionsFor(pid, exId) {
  const out = [];
  workouts(pid).forEach(w => w.items.forEach(it => { if (it.ex === exId && it.sets.length) out.push({ t: w.start, sets: it.sets, w }); }));
  return out.sort((a, b) => a.t - b.t);
}
const METRICS = {
  w: [['top', 'Heaviest', 'kg'], ['e1rm', 'Est. 1-rep max', 'kg'], ['vol', 'Volume', 'kg']],
  a: [['assist', 'Assistance (lower is better)', 'kg']],
  bw: [['reps', 'Most reps', 'reps']],
  t: [['hold', 'Longest hold', 's']],
  c: [['mins', 'Minutes', 'min'], ['level', 'Level', '']],
};
function metricVal(m, sets) {
  if (m === 'top') return Math.max(...sets.map(s => s.w || 0));
  if (m === 'e1rm') return Math.round(Math.max(...sets.map(e1rm)) * 10) / 10;
  if (m === 'vol') return sets.reduce((n, s) => n + (s.w || 0) * (s.r || 0), 0);
  if (m === 'assist') return Math.min(...sets.map(s => s.w || 0));
  if (m === 'reps') return Math.max(...sets.map(s => s.r || 0));
  if (m === 'hold') return Math.max(...sets.map(s => s.t || 0));
  if (m === 'mins') return sets.reduce((n, s) => n + (s.m || 0), 0);
  if (m === 'level') return Math.max(0, ...sets.map(s => s.l || 0));
  return 0;
}
function streakWeeks(pid) {
  const goal = D.settings.goal || 2, counts = {};
  workouts(pid).forEach(w => { const k = weekStart(w.start); counts[k] = (counts[k] || 0) + 1; });
  let wk = weekStart(Date.now()), n = 0;
  if ((counts[wk] || 0) < goal) wk = weekStart(wk - DAY);
  while ((counts[wk] || 0) >= goal) { n++; wk = weekStart(wk - DAY); }
  return n;
}
function rankChart(pid) {
  const sr = rankSeries(pid); if (sr.length < 2) return '';
  const first = sr[0], last = sr[sr.length - 1], prev = sr[sr.length - 2], d = last.pct - first.pct;
  return `<div><p class="lab">After each workout</p>
    <p class="small" style="margin-top:4px">${fmtPct(first.pct)}% on ${fmtShortDate(first.t)} → <b>${fmtPct(last.pct)}%</b> now <span class="${d > 0.05 ? 'up' : 'muted'}">(${fmtPts(d)})</span>. Last workout: <span class="${last.pct - prev.pct > 0.05 ? 'up' : 'muted'}">${fmtPts(last.pct - prev.pct)}</span>.</p>
    ${chart([{ pid, name: pname(pid), pts: sr.map(x => [x.t, Math.round(x.pct * 10) / 10]) }], '%', 'rank-' + pid)}</div>`;
}
function compareSection(pid, mine) {
  const sex = sexOf(pid), bw = bwOf(pid), canEdit = localPeople().some(p => p.id === pid), who = mine ? 'you' : esc(pname(pid));
  let h = `<div class="sec-head"><h2>Compared with others</h2>${sex && bw && canEdit ? `<button class="btn small" data-act="profile" data-p="${pid}">Edit</button>` : ''}</div>`;
  if (!sex || !bw) {
    return h + `<div class="note stack" style="gap:10px"><p>See how ${who} compare${mine ? '' : 's'} with other lifters of the same gender and body weight.</p>${canEdit ? `<button class="btn small primary" data-act="profile" data-p="${pid}" style="justify-self:start">Add gender and body weight</button>` : `<p class="small muted">${esc(pname(pid))} can add this on their phone.</p>`}</div>`;
  }
  const now = overallAt(pid, Date.now());
  const cs = now ? Object.entries(now.per).map(([id, c]) => ({ id, c })).sort((a, b) => b.c.pct - a.c.pct) : [];
  if (!cs.length) return h + `<div class="note">${mine ? 'Log a workout' : `Once ${esc(pname(pid))} logs a workout`} with ${['bench press', 'hex bar deadlift', 'leg press', 'rows', 'curls'].join(', ')} or similar, and this shows where ${who} stand${mine ? '' : 's'}.</div>`;
  const overall = { pct: now.pct, lvl: now.lvl };
  h += `<div class="card flat stack" style="gap:12px">
    <div><span class="lab">${sex === 'm' ? 'Men' : 'Women'} at ${fmtN(Math.round(bw * 10) / 10)} kg</span>
      <p style="margin-top:4px"><b style="font-family:var(--display);font-size:22px">${levelName(overall.lvl)}</b> <span class="muted">overall</span></p>
      <p class="small muted">Stronger than about ${fmtPct(overall.pct)}% of lifters at ${mine ? 'your' : 'their'} weight, on average across ${mine ? 'your' : 'their'} lifts below. That's ${Math.round(now.ratio * 100)}% of an average lifter's strength.</p></div>
    ${ladder(overall, pcls(pid))}
    ${rankChart(pid)}
    <div class="list" style="border:0;padding:0;box-shadow:none">${cs.map(({ id, c }) => `<button class="row" data-act="open-ex" data-ex="${esc(id)}" data-p="${pid}"><span><span class="row-name">${esc(exById(id).name)}</span><span class="row-meta">Est. max ${fmtMax(id, c.v, c.bw)}${exById(id).each ? ' each' : ''} · average lifter ${fmtMax(id, c.th[2], c.bw)}</span></span><span class="row-side"><span class="pill${c.lvl >= 2 ? ' good' : ''}">${levelName(c.lvl)}</span></span></button>`).join('')}</div>
    <p class="small muted">Compared with people who log their lifts on Strength Level, not the whole population. Intermediate is the average lifter. Most people who don't train would land below Beginner. Machines vary between gyms, so treat machine and cable numbers as a rough guide.</p></div>`;
  return h;
}
function profileSheet(pid) {
  const p = D.records[pid]; if (!p) return;
  const logged = recs('body', pid).sort((a, c) => c.date.localeCompare(a.date))[0];
  S.profSex = p.sex || null;
  openSheet({ kind: 'html', html: `<div class="sheet-head"><div><span class="lab">${esc(p.name)}</span><h2>Gender and body weight</h2></div>${closeBtn()}</div><div class="stack">
    <p class="small muted">Used only to compare with lifters like ${pid === D.me ? 'you' : esc(p.name)}. Kept on this phone${syncOn() ? ' and in your shared sheet' : ''}.</p>
    <div class="seg" role="group" aria-label="Gender"><button data-act="prof-sex" data-v="m" aria-pressed="${p.sex === 'm'}">Male</button><button data-act="prof-sex" data-v="f" aria-pressed="${p.sex === 'f'}">Female</button></div>
    ${logged ? `<p class="small">Body weight: <b>${fmtN(logged.kg)} kg</b>, from the latest weigh-in in Body weight.</p>` : `<label class="field"><span class="lab">Body weight (kg)</span><input type="text" inputmode="decimal" id="prof-bw" value="${p.bw ? fmtN(p.bw) : ''}" placeholder="e.g. 70"></label>`}
    <button class="btn primary wide" data-act="prof-save" data-p="${pid}">Save</button></div>` });
}
function renderProgress() {
  const pid = viewPerson(), mine = pid === D.me, now = Date.now();
  const ws = workouts(pid);
  const monthStart = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1).getTime();
  let h = `<div class="hero"><span class="lab">Progress</span><h1>${mine ? 'How you’re doing' : `How ${esc(pname(pid))} is doing`}</h1></div>${personChips(pid)}`;
  h += `<div class="tiles"><div class="tile"><span class="lab">This week</span><b class="num">${ws.filter(w => w.start >= weekStart(now)).length}/${D.settings.goal || 2}</b></div>
    <div class="tile"><span class="lab">Weeks on target</span><b class="num">${streakWeeks(pid)}</b></div>
    <div class="tile"><span class="lab">This month</span><b class="num">${ws.filter(w => w.start >= monthStart).length}</b></div></div>`;
  h += compareSection(pid, mine);
  // body weight (shown for you, and for a partner only if they share it)
  const body = recs('body', pid).sort((a, b) => a.date.localeCompare(b.date));
  if (mine || body.length) {
    const last = body[body.length - 1], first = body[0];
    const diff = last && first && last !== first ? Math.round((last.kg - first.kg) * 10) / 10 : null;
    h += `<div class="sec-head"><h2>Body weight</h2>${mine ? `<button class="btn small" data-act="body">${body.length ? 'Log' : 'Start logging'}</button>` : ''}</div>`;
    if (body.length) {
      h += `<div class="card flat"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><b style="font-family:var(--display);font-size:26px">${fmtN(last.kg)} kg</b><span class="small muted">${diff == null ? fmtShortDate(Date.parse(last.date)) : `${diff > 0 ? '+' : ''}${fmtN(diff)} kg since ${fmtShortDate(Date.parse(first.date))}`}</span></div>
        ${body.length > 1 ? chart([{ pid, name: pname(pid), pts: body.map(b => [Date.parse(b.date + 'T12:00'), b.kg]) }], 'kg', 'body') : ''}
        ${mine ? `<p class="small muted" style="margin-top:6px">${D.settings.shareBody ? 'Shared with your partner.' : 'Only on this phone. Change this when you log.'}</p>` : ''}</div>`;
    } else h += `<div class="note">Optional. Log your weight once a week, same time of day, to see the trend.</div>`;
  }
  // exercises
  const exIds = [];
  routines(pid).forEach(r => r.items.forEach(i => { if (!exIds.includes(i.ex)) exIds.push(i.ex); }));
  ws.forEach(w => w.items.forEach(i => { if (!exIds.includes(i.ex)) exIds.push(i.ex); }));
  const rows = exIds.map(id => ({ id, ex: exById(id), ss: sessionsFor(pid, id) })).filter(x => x.ss.length);
  h += `<div class="sec-head"><h2>Exercises</h2></div>`;
  if (!rows.length) h += `<div class="empty"><p>${mine ? 'Finish your first workout and your progress shows up here.' : `${esc(pname(pid))} hasn't logged a workout yet.`}</p></div>`;
  else h += `<div class="list">${rows.map(({ id, ex, ss }) => {
    const m = METRICS[ex.type][0][0];
    const vals = ss.map(s => metricVal(m, s.sets));
    const lastS = ss[ss.length - 1];
    const d = vals[vals.length - 1] - vals[0];
    const unit = METRICS[ex.type][0][2];
    const better = ex.type === 'a' ? d < 0 : d > 0;
    const change = ss.length > 1 && d !== 0 ? `<span class="${better ? 'up' : ''}">${d > 0 ? '+' : '−'}${fmtN(Math.abs(d))} ${unit}</span>` : `<span class="muted">${ss.length} session${ss.length > 1 ? 's' : ''}</span>`;
    const label = ex.type === 'c' ? fmtSet(ex, { m: metricVal('mins', lastS.sets), l: metricVal('level', lastS.sets) }) : fmtSet(ex, bestSet(ex.type, lastS.sets));
    return `<button class="row" data-act="open-ex" data-ex="${esc(id)}" data-p="${pid}"><span><span class="row-name">${esc(ex.name)}</span><span class="row-meta">${esc(label)} · ${fmtWhen(lastS.t)}</span></span><span class="row-side">${change}${vals.length > 1 ? spark(vals, pcls(pid)) : ''}</span></button>`;
  }).join('')}</div>`;
  return h;
}
function spark(vals, cls) {
  const w = 72, h = 26, lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const pts = vals.map((v, i) => [(i / (vals.length - 1)) * (w - 4) + 2, h - 3 - ((v - lo) / span) * (h - 6)]);
  return `<svg class="spark ${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="M${pts.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="var(--pc)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="2.5" fill="var(--pc)"/></svg>`;
}
function niceTicks(lo, hi) {
  if (lo === hi) { lo -= 1; hi += 1; }
  const raw = (hi - lo) / 3, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= raw) || raw;
  const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, out = [];
  for (let v = a; v <= b + step / 2; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}
const CHARTS = {};
// series: [{pid, name, pts:[[time, value]]}]
function chart(series, unit, id) {
  series = series.filter(s => s.pts.length);
  if (!series.length) return '';
  const W = 340, H = 170, L = 40, R = 14, T = 12, B = 24;
  const xs = series.flatMap(s => s.pts.map(p => p[0])), ys = series.flatMap(s => s.pts.map(p => p[1]));
  let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x0 === x1) { x0 -= 3 * DAY; x1 += 3 * DAY; }
  const ticks = niceTicks(Math.min(...ys), Math.max(...ys)), y0 = ticks[0], y1 = ticks[ticks.length - 1];
  const X = t => L + ((t - x0) / (x1 - x0)) * (W - L - R), Y = v => T + (1 - (v - y0) / (y1 - y0 || 1)) * (H - T - B);
  let g = ticks.map(v => `<line class="gl" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${L - 6}" y="${Y(v) + 3.5}" text-anchor="end">${fmtN(v)}</text>`).join('');
  g += `<text class="ax" x="${L}" y="${H - 6}">${fmtShortDate(x0)}</text><text class="ax" x="${W - R}" y="${H - 6}" text-anchor="end">${fmtShortDate(x1)}</text>`;
  series.forEach(s => {
    const c = pcls(s.pid);
    const d = s.pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
    g += `<g class="${c}">${s.pts.length > 1 ? `<path class="ln" d="${d}"/>` : ''}${s.pts.map(p => `<circle class="pt" cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="4"/>`).join('')}</g>`;
  });
  CHARTS[id] = { series, unit, X, Y, W, H, T, B, L, R };
  const legend = series.length > 1 ? `<div class="legend">${series.map(s => `<span class="${pcls(s.pid)}"><i class="dot"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
  return `${legend}<div class="chart" data-chart="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(series.map(s => `${s.name}: latest ${fmtN(s.pts[s.pts.length - 1][1])} ${unit}`).join(', '))}">${g}<line class="xh" x1="0" x2="0" y1="${T}" y2="${H - B}" visibility="hidden"/><rect x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent"/></svg><div class="tip" hidden></div></div>`;
}
function bindCharts(root) {
  root.querySelectorAll('.chart[data-chart]').forEach(el => {
    const c = CHARTS[el.dataset.chart]; if (!c) return;
    const svgEl = el.querySelector('svg'), tip = el.querySelector('.tip'), xh = el.querySelector('.xh');
    const show = e => {
      const r = svgEl.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * c.W;
      let best = null;
      c.series.forEach(s => s.pts.forEach(p => { const dx = Math.abs(c.X(p[0]) - x); if (!best || dx < best.dx) best = { dx, t: p[0] }; }));
      if (!best) return;
      const lines = c.series.map(s => { const p = s.pts.find(q => q[0] === best.t) || s.pts.find(q => dayKey(q[0]) === dayKey(best.t)); return p ? `${c.series.length > 1 ? esc(s.name) + ': ' : ''}${fmtN(p[1])} ${c.unit}` : ''; }).filter(Boolean);
      const px = c.X(best.t);
      xh.setAttribute('x1', px); xh.setAttribute('x2', px); xh.setAttribute('visibility', 'visible');
      tip.innerHTML = `<b>${fmtDay(best.t)}</b><br>${lines.join('<br>')}`;
      tip.hidden = false;
      const left = (px / c.W) * r.width;
      tip.style.left = Math.max(60, Math.min(r.width - 60, left)) + 'px';
      tip.style.top = '-' + (tip.offsetHeight + 4) + 'px';
    };
    const hide = () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); };
    svgEl.addEventListener('pointerdown', show);
    svgEl.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) show(e); });
    svgEl.addEventListener('pointerleave', hide);
  });
}
function exCompare(exId, pid) {
  const c = compareFor(pid, exId); if (!c) return '';
  const ex = exById(exId), next = c.lvl < 4 ? c.th[c.lvl + 1] : null;
  return `<div class="card flat stack" style="gap:10px"><div><span class="lab">Compared with ${c.sex === 'm' ? 'men' : 'women'} at ${fmtN(Math.round(c.bw))} kg</span>
    <p style="margin-top:4px"><b>${levelName(c.lvl)}</b> <span class="muted">· stronger than about ${fmtPct(c.pct)}% of lifters</span></p></div>
    ${ladder(c, pcls(pid))}
    <p class="small muted">Estimated max ${fmtMax(exId, c.v, c.bw)}${ex.each ? ' per dumbbell' : ''} from the last 12 weeks. The average lifter at this weight does ${fmtMax(exId, c.th[2], c.bw)}${next ? `. Next level, ${LEVELS[c.lvl + 1]}, starts at ${fmtMax(exId, next, c.bw)}` : ''}.</p></div>`;
}
function exSheet(exId, pid, metric) {
  const ex = exById(exId), ms = METRICS[ex.type];
  const m = ms.find(x => x[0] === metric) || ms[0];
  const series = people().map(p => ({ pid: p.id, name: p.name, pts: sessionsFor(p.id, exId).map(s => [s.t, metricVal(m[0], s.sets)]) })).filter(s => s.pts.length);
  const ss = sessionsFor(pid, exId).reverse();
  const html = `<div class="sheet-head"><div><span class="lab">${esc(ex.m || '')}</span><h2>${esc(ex.name)}</h2></div>${closeBtn()}</div>
    <div class="stack">
      ${tipsHtml(exId)}
      ${exCompare(exId, pid)}
      ${ms.length > 1 ? `<div class="seg">${ms.map(x => `<button data-act="ex-metric" data-ex="${esc(exId)}" data-p="${pid}" data-m="${x[0]}" aria-pressed="${x[0] === m[0]}">${x[0] === 'level' ? (ex.lvl === 'incline' ? 'Incline' : 'Level') : x[1]}</button>`).join('')}</div>` : `<p class="small muted">${m[1]}</p>`}
      ${m[0] === 'e1rm' ? '<p class="small muted">An estimate of the most you could lift once, worked out from your weight and reps. It goes up when either one does.</p>' : ''}
      <div class="card flat">${series.length ? chart(series, m[2], 'ex') : '<p class="muted">No sessions yet.</p>'}</div>
      ${people().length > 1 ? personChips(pid, 'ex-person').replace(/data-act="ex-person"/g, `data-act="ex-person" data-ex="${esc(exId)}" data-m="${m[0]}"`) : ''}
      <div class="list">${ss.length ? ss.map(s => `<button class="row" data-act="open-wk" data-w="${s.w.id}"><span><span class="row-name">${fmtDay(s.t)}</span><span class="row-meta">${esc(s.sets.map(x => fmtSet(ex, x)).join(', '))}</span></span><span class="row-side">${(s.w.prs || []).some(p => p.ex === exId) ? '<span class="pill good">Best</span>' : ''}</span></button>`).join('') : `<p class="muted" style="padding:12px 0">${esc(pname(pid))} hasn't done this one yet.</p>`}</div>
    </div>`;
  openSheet({ kind: 'html', html });
}
function bodySheet() {
  const today = dayKey(Date.now());
  const body = recs('body', D.me).sort((a, b) => b.date.localeCompare(a.date));
  openSheet({ kind: 'html', html: `<div class="sheet-head"><h2>Body weight</h2>${closeBtn()}</div><div class="stack">
    <div class="r-fields" style="grid-template-columns:1fr 1fr"><label><span class="lab">kg</span><input type="text" inputmode="decimal" id="bw-kg" placeholder="${body[0] ? fmtN(body[0].kg) : '70'}"></label><label><span class="lab">Date</span><input type="date" id="bw-date" value="${today}" max="${today}"></label></div>
    <button class="btn primary wide" data-act="body-save">Save</button>
    <div class="toggle-row"><span><b>Share with your partner</b><span class="small muted" style="display:block">Off keeps it on this phone only.</span></span><button class="switch" role="switch" data-act="share-body" aria-checked="${!!D.settings.shareBody}" aria-label="Share body weight"></button></div>
    ${body.length ? `<div class="list">${body.slice(0, 12).map(b => `<div class="row"><span><span class="row-name">${fmtN(b.kg)} kg</span><span class="row-meta">${fmtDay(Date.parse(b.date + 'T12:00'))}</span></span><button class="icon-btn" data-act="body-del" data-id="${b.id}" aria-label="Delete">${I.trash}</button></div>`).join('')}</div>` : ''}
  </div>` });
}

/* ---------- history ---------- */
function renderHistory() {
  const pid = viewPerson(), ws = workouts(pid);
  let h = `<div class="hero"><span class="lab">History</span><h1>${ws.length} workout${ws.length === 1 ? '' : 's'}</h1></div>${personChips(pid)}`;
  if (!ws.length) return h + `<div class="empty"><p>${pid === D.me ? 'Your finished workouts show up here.' : `${esc(pname(pid))} hasn't logged a workout yet.`}</p></div>`;
  let month = '';
  ws.forEach(w => {
    const d = new Date(w.start), m = `${MON[d.getMonth()]} ${d.getFullYear()}`;
    if (m !== month) { if (month) h += '</div>'; month = m; h += `<h2 class="month">${m}</h2><div class="list">`; }
    const sets = w.items.reduce((n, i) => n + i.sets.length, 0);
    h += `<button class="row" data-act="open-wk" data-w="${w.id}"><span><span class="row-name">${esc(w.name)}</span><span class="row-meta">${fmtDay(w.start)} · ${fmtDur((w.end || w.start) - w.start)} · ${sets} sets</span></span><span class="row-side">${w.prs && w.prs.length ? `<span class="pill good">${w.prs.length} best${w.prs.length > 1 ? 's' : ''}</span>` : ''}</span></button>`;
  });
  return h + '</div>';
}
function workoutSheet(id) {
  const w = D.records[id]; if (!w) return;
  const mine = w.person === D.me;
  const prEx = new Set((w.prs || []).map(p => p.ex));
  openSheet({ kind: 'html', html: `<div class="sheet-head"><div><span class="lab"><span class="dot ${pcls(w.person)}" style="display:inline-block;margin-right:6px"></span>${esc(pname(w.person))}</span><h2>${esc(w.name)}</h2><p class="small muted">${fmtDay(w.start)} · ${fmtDur((w.end || w.start) - w.start)}</p></div>${closeBtn()}</div>
    <div class="stack">${rankChangeHtml(w.person, overallAt(w.person, w.start - 1), overallAt(w.person, w.end || w.start), false)}<div class="card flat ws">${w.items.map(it => { const ex = exById(it.ex); const best = prEx.has(it.ex) ? bestSet(ex.type, it.sets) : null; return `<div class="ws-ex"><h3>${esc(ex.name)}${prEx.has(it.ex) ? ' <span class="pill good">New best</span>' : ''}</h3><div class="ws-sets">${it.sets.map(s => `<span class="num${s === best ? ' pr' : ''}">${esc(fmtSet(ex, s))}</span>`).join('')}</div></div>`; }).join('')}</div>
    ${mine ? `<div class="btn-row"><button class="btn" data-act="wk-edit" data-w="${w.id}">${I.edit} Edit</button><button class="btn danger" data-act="wk-delete" data-w="${w.id}">${I.trash} Delete</button></div>` : ''}</div>` });
}

/* ---------- plan ---------- */
function renderPlan() {
  const pid = viewPerson(), mine = pid === D.me, rs = routines(pid), nx = nextRoutine(pid);
  let h = `<div class="hero"><span class="lab">Plan</span><h1>${mine ? 'Your workouts' : `${esc(pname(pid))}'s workouts`}</h1></div>${personChips(pid)}`;
  const follows = !mine && !rs.length && localPeople().some(p => p.id === pid);
  if (follows) return h + `<p class="note">${esc(pname(pid))} trains with you on this phone, so ${esc(pname(pid))} follows your plan.</p>`;
  if (!mine) h += `<p class="note" style="margin-bottom:12px">Only ${esc(pname(pid))} can change this plan.</p>`;
  if (!rs.length) h += `<div class="empty"><p>No workouts in this plan.</p></div>`;
  rs.forEach(r => {
    h += `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h2>${esc(r.name)}</h2>${nx && nx.id === r.id ? '<span class="pill good">Next up</span>' : ''}</div>
      <ul class="plan-items">${r.items.map(it => { const ex = exById(it.ex); return `<li class="${it.g && r.items.filter(x => x.g === it.g).length > 1 ? 'ss' : ''}"><span>${esc(ex.name)}</span><span class="muted small num">${esc(targetText(it, ex).split(' · ')[0])}</span></li>`; }).join('')}</ul>
      ${mine ? `<div class="btn-row"><button class="btn" data-act="r-edit" data-r="${r.id}">${I.edit} Edit</button><button class="btn primary" data-act="start-wk" data-r="${r.id}">${I.play} Start</button></div>` : ''}</div>`;
  });
  if (mine) h += `<div style="margin-top:12px" class="stack"><button class="btn wide" data-act="r-new">${I.plus} New workout</button><button class="btn wide quiet" data-act="plan-code">Load a plan code</button></div>
    <p class="small muted" style="margin-top:14px">Workouts take turns in this order. Linked exercises are done as a superset.</p>`;
  return h;
}
const RESTS = [0, 30, 45, 60, 90, 120, 150, 180, 240];
function routineSheet(rid) {
  const r = D.records[rid]; if (!r) return;
  const items = r.items.map((it, i) => {
    const ex = exById(it.ex), unit = ex.type === 't' ? 'sec' : ex.type === 'c' ? 'min' : 'reps';
    const linked = !!(it.g && r.items[i + 1] && r.items[i + 1].g === it.g);
    return `<div class="r-item"><div class="r-line"><b>${esc(ex.name)}</b><span class="r-tools">
        <button class="icon-btn" data-act="ri-move" data-r="${rid}" data-i="${i}" data-d="-1" aria-label="Move up"${i ? '' : ' disabled'}>${I.up}</button>
        <button class="icon-btn" data-act="ri-move" data-r="${rid}" data-i="${i}" data-d="1" aria-label="Move down"${i < r.items.length - 1 ? '' : ' disabled'}>${I.down}</button>
        <button class="icon-btn" data-act="ri-del" data-r="${rid}" data-i="${i}" aria-label="Remove">${I.trash}</button></span></div>
      <div class="r-fields">
        <label><span class="lab">Sets</span><input type="number" inputmode="numeric" min="1" max="10" data-rf="n" data-r="${rid}" data-i="${i}" value="${it.n}"></label>
        <label><span class="lab">Min ${unit}</span><input type="number" inputmode="numeric" min="1" data-rf="lo" data-r="${rid}" data-i="${i}" value="${it.lo}"></label>
        <label><span class="lab">Max ${unit}</span><input type="number" inputmode="numeric" min="1" data-rf="hi" data-r="${rid}" data-i="${i}" value="${it.hi}"></label>
        <label><span class="lab">Rest</span><select data-rf="rest" data-r="${rid}" data-i="${i}">${RESTS.concat(RESTS.includes(it.rest) ? [] : [it.rest]).map(s => `<option value="${s}"${s === it.rest ? ' selected' : ''}>${s ? mmss(s) : 'None'}</option>`).join('')}</select></label>
      </div>
      ${hasStep(ex.type) ? `<label class="start-row"><span class="small muted">Starting ${ex.type === 'a' ? 'assistance' : 'weight'}</span><span class="start-in"><input type="text" inputmode="decimal" data-sf="${esc(it.ex)}" value="${fmtN(startOf(D.me, it.ex))}" placeholder="—" aria-label="Starting weight for ${esc(ex.name)}"><span class="small muted">kg</span></span></label>` : ''}
      ${i < r.items.length - 1 ? `<button class="link-btn" data-act="ri-link" data-r="${rid}" data-i="${i}" aria-pressed="${linked}">${I.link} ${linked ? 'Superset with the next one' : 'Make a superset with the next one'}</button>` : ''}</div>`;
  }).join('');
  openSheet({ kind: 'routine', rid, html: `<div class="sheet-head"><input type="text" data-rf="name" data-r="${rid}" value="${esc(r.name)}" aria-label="Workout name" style="font-family:var(--display);font-weight:650;font-size:19px">${closeBtn()}</div>
    <div class="stack"><div class="list">${items || '<p class="muted" style="padding:12px 0">No exercises yet.</p>'}</div>
      <button class="btn wide" data-act="pick" data-mode="add-routine" data-r="${rid}">${I.plus} Add exercise</button>
      <button class="btn primary wide" data-act="close">Done</button>
      <button class="btn wide quiet danger" data-act="r-delete" data-r="${rid}">Delete this workout</button></div>` });
}
function routineField(el) {
  const r = D.records[el.dataset.r]; if (!r) return;
  const f = el.dataset.rf;
  if (f === 'name') { const v = el.value.trim(); if (v) { r.name = v.slice(0, 40); put(r); } return; }
  const it = r.items[Number(el.dataset.i)]; if (!it) return;
  let v = Math.round(Number(el.value));
  if (!isFinite(v) || v < (f === 'rest' ? 0 : 1)) { el.value = it[f]; return; }
  if (f === 'n') v = Math.min(10, v);
  it[f] = v;
  if (f === 'lo' && it.hi < v) it.hi = v;
  if (f === 'hi' && it.lo > v) it.lo = v;
  put(r);
}

/* ---------- picker ---------- */
function pickerSheet(mode, ctx) {
  S.pick = { mode, ctx, q: S.pick && S.pick.mode === mode ? S.pick.q : '' };
  openSheet({ kind: 'html', html: `<div class="sheet-head"><h2>${mode === 'swap' ? 'Swap for' : 'Add exercise'}</h2>${closeBtn()}</div>
    <input type="search" id="pick-q" placeholder="Search or name a new one" autocomplete="off" value="${esc(S.pick.q)}"><div id="pick-list"></div>` });
  drawPicker();
}
function drawPicker() {
  const q = (S.pick.q || '').trim().toLowerCase();
  const list = allExercises().filter(e => !q || e.name.toLowerCase().includes(q) || (e.m || '').toLowerCase().includes(q) || (e.eq || '').toLowerCase().includes(q));
  let h = '';
  GROUPS.forEach(g => {
    const xs = list.filter(e => (e.m || 'Other') === g);
    if (xs.length) h += `<p class="lab pick-grp">${g}</p><div class="menu">${xs.map(e => `<button data-act="pick-ex" data-ex="${esc(e.id)}"><span style="flex:1">${esc(e.name)}</span><span class="small muted">${esc(e.eq || TYPE_NAMES[e.type])}</span></button>`).join('')}</div>`;
  });
  if (q && !allExercises().some(e => e.name.toLowerCase() === q)) {
    h += `<p class="lab pick-grp">New exercise</p><div class="card flat stack"><p>Add <b>${esc(S.pick.q.trim())}</b>. How do you log it?</p><select id="pick-type">${Object.entries(TYPE_NAMES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select><button class="btn primary" data-act="pick-new">Add exercise</button></div>`;
  }
  if (!h) h = '<p class="muted" style="padding:12px 0">Nothing matches.</p>';
  $('#pick-list').innerHTML = h;
}
function picked(exId) {
  const { mode, ctx } = S.pick;
  const ex = exById(exId);
  if (mode === 'add-active') {
    D.active.items.push(makeItem(crewOf(D.active), Object.assign({ ex: exId }, defaultsFor(ex)), D.active.editing ? D.active.start : null));
    save(); closeSheet(); render();
    const last = D.active.items[D.active.items.length - 1];
    const el = document.getElementById('ex-' + last.k); if (el) el.scrollIntoView({ block: 'center' });
  } else if (mode === 'swap') {
    const it = itemOf(ctx); if (!it) return closeSheet();
    const fresh = makeItem(crewOf(D.active), Object.assign({ ex: exId, n: setsOf(it, D.active.person).length || it.n }, ex.type === exById(it.ex).type ? { lo: it.lo, hi: it.hi, rest: it.rest } : defaultsFor(ex)), D.active.editing ? D.active.start : null);
    Object.assign(it, { ex: exId, lo: fresh.lo, hi: fresh.hi, rest: fresh.rest, by: fresh.by });
    save(); closeSheet(); render();
    toast(`Swapped for ${ex.name} in this workout. Change the plan in Plan.`);
  } else if (mode === 'add-routine') {
    const r = D.records[ctx]; if (!r) return closeSheet();
    r.items.push(Object.assign({ k: uid(), ex: exId }, defaultsFor(ex)));
    put(r); routineSheet(r.id);
  }
}

/* ---------- more ---------- */
const syncOn = () => !!(D.sync && D.sync.url && D.sync.key);
function syncPill() {
  if (!syncOn()) return '';
  const sy = D.sync;
  if (sy.error) return `<button class="pill warn" data-act="tab" data-tab="more">Not synced</button>`;
  return `<span class="pill">${sy.last ? `Synced ${fmtAgo(sy.last)}` : 'Syncing…'}</span>`;
}
function fmtAgo(t) { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : fmtWhen(t); }
function renderMore() {
  const p = me(), sy = D.sync || {};
  let h = `<div class="hero"><span class="lab">More</span><h1>Settings</h1></div>`;
  h += `<div class="sec-head"><h2>You</h2></div><div class="card flat stack"><label class="field"><span class="lab">Your name</span><input type="text" id="my-name" value="${esc(p.name)}" maxlength="30"></label>
    ${people().length > 1 ? `<button class="link" data-act="switch-me">Not ${esc(p.name)}? Switch who's on this phone</button>` : ''}</div>`;
  const here = localPeople().filter(o => o.id !== D.me);
  h += `<div class="sec-head"><h2>People on this phone</h2></div><div class="card flat stack">
    <p class="small muted">Log someone else's sets on your phone. You do the same workout, and each of you gets your own weights, history and progress.</p>
    ${here.length ? `<div class="list">${here.map(o => `<div class="row"><span class="row-name"><span class="dot ${pcls(o.id)}" style="display:inline-block;margin-right:8px"></span>${esc(o.name)}</span><button class="btn small quiet danger" data-act="crew-remove" data-p="${o.id}">Remove</button></div>`).join('')}</div>` : ''}
    <div class="btn-row"><input type="text" id="crew-name" placeholder="Their name" maxlength="30" style="flex:2"><button class="btn primary" data-act="crew-add" style="flex:1">Add</button></div></div>`;
  h += `<div class="sec-head"><h2>On separate phones</h2>${syncPill()}</div>`;
  if (syncOn()) {
    const others = people().filter(o => o.id !== D.me);
    h += `<div class="card flat stack">
      <p>${others.length ? `Sharing with ${others.map(o => `<b>${esc(o.name)}</b>`).join(', ')}.` : 'Connected. Send your partner the invite code so they can join.'}</p>
      ${sy.error ? `<p class="note">${esc(syncProblem())}</p>` : ''}
      <div class="btn-row"><button class="btn primary" data-act="invite">Share invite code</button><button class="btn" data-act="sync-now">Sync now</button></div>
      <p class="small muted">The invite code lets someone read and add to your shared log. Only send it to your partner.</p>
      <button class="link" data-act="sync-off" style="color:var(--bad)">Stop sharing on this phone</button></div>`;
  } else {
    h += `<div class="card flat stack"><p>You each log on your own phone. A small script in one Google account keeps a shared copy, so you can see each other's workouts. One of you sets it up, then sends the other an invite code.</p>
      <ul class="steps">
        <li><span>1</span><div><p><b>Copy the setup script.</b> It includes a private key.</p><button class="btn small primary" data-act="copy-script">Copy setup script</button></div></li>
        <li><span>2</span><div><p><b>Paste it into a new project</b> at script.google.com, replacing what's there. On iPhone, open it in Safari and tap <b>aA</b> › <b>Request Desktop Website</b> first.</p></div></li>
        <li><span>3</span><div><p><b>Deploy it.</b> Deploy › New deployment › the gear › Web app. Set Execute as <b>Me</b> and Who has access <b>Anyone</b>, then Deploy. When Google warns the app isn't verified (you made it), tap Advanced › Go to the project › Allow.</p></div></li>
        <li><span>4</span><div><p><b>Paste the Web app URL here.</b></p><input type="url" id="sync-url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec"><button class="btn small primary" data-act="sync-connect">Connect</button></div></li>
      </ul>
      ${S.showScript && S.scriptText ? `<textarea readonly id="script-text">${esc(filledScript())}</textarea>` : ''}
      <hr style="border:0;border-top:1px solid var(--line);width:100%;margin:4px 0">
      <p><b>Your partner already set it up?</b> Paste their invite code.</p>
      <input type="text" id="join-code" placeholder="reps:…" autocomplete="off" autocapitalize="off" spellcheck="false">
      <button class="btn" data-act="join">Join</button></div>`;
  }
  const forP = D.records[S.startFor] && localPeople().some(x => x.id === S.startFor) ? D.records[S.startFor] : p;
  const nStart = Object.keys((forP.starts) || {}).length;
  h += `<div class="sec-head"><h2>Starting weights</h2>${nStart ? `<span class="pill">${nStart} set</span>` : ''}</div><div class="card flat stack">
    ${here.length ? `<div class="chips" role="group" aria-label="Whose">${localPeople().map(o => `<button class="chip ${pcls(o.id)}" data-act="start-for" data-p="${o.id}" aria-pressed="${o.id === forP.id}"><span class="dot"></span>${esc(o.id === D.me ? `${o.name} (you)` : o.name)}</button>`).join('')}</div>` : ''}
    <p class="small muted">Used for an exercise until ${forP.id === D.me ? 'you first log' : `${esc(forP.name)} first logs`} it. Paste a starting-weights code${forP.id === D.me ? ', or set them one by one in Plan › Edit' : ''}.</p>
    <input type="text" id="start-code" placeholder="reps-start:…" autocomplete="off" autocapitalize="off" spellcheck="false">
    <button class="btn" data-act="start-apply">Add starting weights</button></div>`;
  h += `<div class="sec-head"><h2>Training</h2></div><div class="card flat">
    <div class="toggle-row"><span><b>Weekly goal</b><span class="small muted" style="display:block">Workouts per week</span></span><span class="stepper"><button class="btn small" data-act="goal" data-v="-1" aria-label="Fewer">${I.minus}</button><b class="num">${D.settings.goal || 2}</b><button class="btn small" data-act="goal" data-v="1" aria-label="More">${I.plus}</button></span></div>
    <div class="toggle-row"><span><b>Rest timer sound</b><span class="small muted" style="display:block">Beeps when rest is over. Phones on silent stay quiet.</span></span><button class="switch" role="switch" data-act="sound" aria-checked="${!!D.settings.sound}" aria-label="Rest timer sound"></button></div></div>`;
  h += `<div class="sec-head"><h2>Your data</h2></div><div class="card flat stack"><p class="small muted">Everything is kept on this phone${syncOn() ? ' and in your shared Google sheet' : ''}. Back up now and then and save the file to Files or iCloud Drive.</p>
    <div class="btn-row"><button class="btn" data-act="backup">Back up now</button><label class="btn" style="cursor:pointer">Restore backup<input type="file" id="restore" accept="application/json,.json" hidden></label></div>
    <button class="link" data-act="welcome">See the welcome tour again</button></div>
    <p class="small muted" style="text-align:center;margin-top:20px">Reps ${VERSION}</p>`;
  return h;
}

/* ---------- sync ---------- */
function newKey() { const a = new Uint8Array(18); crypto.getRandomValues(a); return Array.from(a, b => b.toString(36).padStart(2, '0')).join('').slice(0, 28); }
const filledScript = () => (S.scriptText || '').replace('__REPS_KEY__', D.sync.key);
function loadScript() { return S.scriptText ? Promise.resolve(S.scriptText) : fetch('sync.gs', { cache: 'no-cache' }).then(r => (r.ok ? r.text() : Promise.reject(new Error('script')))).then(t => (S.scriptText = t)); }
async function copyScript() {
  if (!D.sync || !D.sync.key || D.sync.url) D.sync = { url: '', key: (D.sync && !D.sync.url && D.sync.key) || newKey(), since: 0 };
  save();
  try {
    const cb = navigator.clipboard;
    if (S.scriptText && cb && cb.writeText) await cb.writeText(filledScript());
    else if (cb && window.ClipboardItem) await cb.write([new ClipboardItem({ 'text/plain': loadScript().then(() => new Blob([filledScript()], { type: 'text/plain' })) })]);
    else throw new Error('clipboard');
    toast('Script copied. Paste it into a new project on script.google.com.');
  } catch (e) {
    try { await loadScript(); } catch (x) { toast("Couldn't load the script. Check you're online and try again."); return; }
    S.showScript = true; render();
    const ta = $('#script-text'); if (ta) { ta.focus(); ta.select(); }
    toast("Couldn't copy it automatically. Select the script below and copy it.");
  }
}
async function connect() {
  const v = (($('#sync-url') || {}).value || '').trim();
  if (!/^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec\b/.test(v)) { toast('Paste the Web app URL. It starts with https://script.google.com/macros/s/ and ends with /exec.', 4500); return; }
  if (!D.sync || !D.sync.key) { toast('Copy the setup script first, so it has your key.'); return; }
  D.sync.url = v.replace(/[?#].*$/, ''); D.sync.since = 0; D.sync.error = '';
  markAllDirty(); save();
  toast('Connecting…');
  const ok = await syncNow(true);
  render();
  toast(ok ? 'Connected. Now share the invite code with your partner.' : syncProblem(), 4500);
  if (!ok) { D.sync.url = ''; save(); render(); }
}
const inviteCode = () => 'reps:' + btoa(JSON.stringify({ u: D.sync.url, k: D.sync.key })).replace(/=+$/, '');
function parseInvite(code) {
  const s = String(code || '').trim().replace(/^reps:/i, '').replace(/\s+/g, '');
  try { const o = JSON.parse(atob(s)); if (o && /^https:\/\/script\.google\.com\//.test(o.u) && o.k) return o; } catch (e) { /* bad code */ }
  return null;
}
async function join() {
  const o = parseInvite(($('#join-code') || {}).value);
  if (!o) { toast("That code doesn't look right. Copy the whole thing, starting with reps:", 4000); return; }
  D.sync = { url: o.u, key: o.k, since: 0 };
  markAllDirty(); save();
  toast('Joining…');
  const ok = await syncNow(true);
  if (!ok) { const msg = syncProblem(); D.sync = null; save(); render(); toast(msg, 4500); return; }
  if (!me()) { S.startMode = people().length ? 'pick' : 'new'; render(); toast(people().length ? 'Joined. Now pick yourself.' : 'Joined. Enter your name to start.'); return; }
  render(); toast('Joined. You can now see each other\'s workouts.');
}
function markAllDirty() { Object.values(D.records).forEach(r => { D.dirty[r.id] = r.updated || 1; }); }
function syncProblem() {
  const e = D.sync && D.sync.error;
  return e === 'key' ? "The Google script doesn't have this key. Copy the setup script again, paste it over the old one and deploy a new version."
    : e === 'net' ? "Couldn't reach the Google script. Check you're online, and that the deployment lets Anyone access it."
      : e === 'bad' ? 'The Google script answered in a way Reps didn\'t expect. Make sure it\'s the Reps setup script.' : '';
}
let syncTimer = null;
function queueSync() { if (!syncOn()) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(false), 1500); }
const shareable = r => !(r.kind === 'body' && r.person === D.me && !D.settings.shareBody);
async function syncNow(manual) {
  if (!syncOn() || S.syncBusy) return false;
  if (!manual && navigator.onLine === false) return false;
  S.syncBusy = true;
  const sy = D.sync;
  const push = Object.keys(D.dirty).map(id => D.records[id]).filter(r => r && shareable(r)).concat(S.extraPush || []);
  const sent = {}; push.forEach(r => { sent[r.id] = r.updated; });
  let ok = false;
  try {
    let j;
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = setTimeout(() => { if (ctl) ctl.abort(); }, 30000);
    try {
      const res = await fetch(sy.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: sy.key, since: sy.since || 0, push }), cache: 'no-store', redirect: 'follow', signal: ctl ? ctl.signal : undefined });
      j = await res.json();
    } catch (e) { throw { code: 'net' }; } finally { clearTimeout(timer); }
    if (!j || j.error === 'key') throw { code: 'key' };
    if (!Array.isArray(j.records) || typeof j.now !== 'number') throw { code: 'bad' };
    const changed = merge(j.records);
    Object.keys(sent).forEach(id => { if (D.dirty[id] === sent[id]) delete D.dirty[id]; });
    S.extraPush = [];
    sy.since = j.now; sy.last = Date.now(); sy.error = '';
    ok = true;
    save();
    if (changed && S.view !== 'workout' && !typing()) render();
    else if (S.view !== 'workout' && !typing()) { const pill = document.querySelector('.sec-head .pill'); if (pill && pill.textContent.startsWith('Sync')) pill.textContent = `Synced ${fmtAgo(sy.last)}`; }
  } catch (e) {
    sy.error = (e && e.code) || 'net'; save();
    if (manual) { /* caller shows the message */ }
  } finally { S.syncBusy = false; }
  return ok;
}
const typing = () => { const a = document.activeElement; return !!(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT')); };
function merge(list) {
  let changed = false;
  (list || []).forEach(r => {
    if (!r || typeof r.id !== 'string' || !r.kind) return;
    if (r.kind === 'body' && r.person === D.me && !D.settings.shareBody) return;
    const l = D.records[r.id];
    if (l && (l.updated || 0) >= (r.updated || 0)) return;
    D.records[r.id] = r; changed = true;
  });
  if (changed && D.me && !D.records[D.me]) D.me = null;
  return changed;
}
async function shareInvite() {
  const code = inviteCode();
  const text = `Join me on Reps so we can see each other's workouts.\n\n1. Open ${location.origin + location.pathname} in Safari and add it to your Home Screen.\n2. Open Reps, tap "Join instead" and paste this code:\n\n${code}`;
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
    await navigator.clipboard.writeText(text); toast('Invite copied. Send it to your partner.');
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    try { await navigator.clipboard.writeText(code); toast('Invite code copied.'); } catch (x) { prompt('Copy this invite code', code); }
  }
}

/* ---------- backup ---------- */
function backup() {
  const data = { app: 'reps', version: 1, exported: new Date().toISOString(), me: D.me, settings: D.settings, records: Object.values(D.records) };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `reps-backup-${dayKey(Date.now())}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function restore(file) {
  try {
    const d = JSON.parse(await file.text());
    if (!d || d.app !== 'reps' || !Array.isArray(d.records)) throw new Error('bad');
    let n = 0;
    d.records.forEach(r => { if (r && r.id && r.kind) { const l = D.records[r.id]; if (!l || (l.updated || 0) < (r.updated || 0)) { D.records[r.id] = r; D.dirty[r.id] = r.updated; n++; } } });
    if (!me() && d.me && D.records[d.me]) D.me = d.me;
    save(); queueSync(); render();
    toast(n ? `Restored ${n} item${n > 1 ? 's' : ''}.` : 'Nothing new in that backup.');
  } catch (e) { toast("That file isn't a Reps backup."); }
}

/* ---------- sheets ---------- */
const closeBtn = () => `<button class="icon-btn" data-act="close" aria-label="Close">${I.close}</button>`;
function openSheet(s) {
  S.sheet = s;
  const el = $('#sheet');
  el.innerHTML = '<div class="sheet-grip"></div>' + s.html;
  $('#sheet-wrap').hidden = false;
  bindCharts(el);
}
function closeSheet() {
  const wasRoutine = S.sheet && S.sheet.kind === 'routine';
  S.sheet = null; $('#sheet-wrap').hidden = true; $('#sheet').innerHTML = '';
  if (wasRoutine && S.tab === 'plan' && !S.view) render();
}
function armed(el, fn) {
  if (el.classList.contains('armed')) { fn(); return; }
  const txt = el.innerHTML; el.classList.add('armed'); el.textContent = 'Tap again to confirm';
  setTimeout(() => { if (el.isConnected) { el.classList.remove('armed'); el.innerHTML = txt; } }, 3000);
}

/* ---------- actions ---------- */
const ACT = {
  tab: el => { S.tab = el.dataset.tab; closeSheet(); render(); window.scrollTo(0, 0); },
  'view-p': el => { S.viewP = el.dataset.p; render(); },
  'view-progress': el => { S.viewP = el.dataset.p; S.tab = 'progress'; render(); window.scrollTo(0, 0); },
  'start-mode': el => { S.startMode = el.dataset.m; render(); },
  start: () => {
    const v = (($('#start-name') || {}).value || '').trim();
    if (!v) { toast('Enter your name first.'); const i = $('#start-name'); if (i) i.focus(); return; }
    const p = createPerson(v); D.me = p.id; save(); $('#toast').hidden = true; S.tab = 'today'; render(); window.scrollTo(0, 0);
  },
  'pick-me': el => { D.me = el.dataset.p; save(); $('#toast').hidden = true; S.tab = 'today'; render(); },
  join: () => join(),
  'start-wk': el => startWorkout(el.dataset.r),
  resume: () => { S.view = 'workout'; render(); wake(true); },
  'wk-hide': () => { S.view = null; S.tab = D.active && D.active.editing ? 'history' : 'today'; wake(false); render(); window.scrollTo(0, 0); },
  'wk-finish': () => finishSheet(),
  'wk-save': () => saveWorkout(),
  'wk-discard': el => armed(el, () => { D.active = null; S.rest = null; save(); wake(false); S.view = null; render(); toast('Workout discarded.'); }),
  'wk-cancel-edit': () => { D.active = null; S.rest = null; save(); S.view = null; S.tab = 'history'; render(); },
  tick: el => tick(el),
  apply: el => { const it = itemOf(el.dataset.k); if (!it) return; setsOf(it, el.dataset.p).forEach(s => { if (!s.done) { s.w = Number(el.dataset.v); s.auto = true; } }); save(); redrawCard(it.k); },
  step: el => stepWeight(el),
  tips: el => { S.tips = S.tips || {}; S.tips[el.dataset.k] = !S.tips[el.dataset.k]; redrawCard(el.dataset.k); },
  'start-apply': () => {
    const raw = String((($('#start-code') || {}).value) || '').trim().replace(/^reps-start:/i, '').replace(/\s+/g, '');
    let w = null;
    try { const o = JSON.parse(atob(raw)); if (o && typeof o.w === 'object') w = o.w; } catch (e) { /* bad code */ }
    const good = w ? Object.entries(w).filter(([k, v]) => EX_BY[k] && typeof v === 'number' && v >= 0 && v < 1000) : [];
    if (!good.length) { toast("That code doesn't look right. Copy the whole thing, starting with reps-start:", 4000); return; }
    const p = D.records[S.startFor] && localPeople().some(x => x.id === S.startFor) ? D.records[S.startFor] : me();
    p.starts = Object.assign({}, p.starts || {}, Object.fromEntries(good)); put(p);
    render(); toast(`Added starting weights for ${good.length} exercises${p.id === D.me ? '' : ` for ${p.name}`}.`);
  },
  'set-add': el => { const it = itemOf(el.dataset.k), ss = setsOf(it, el.dataset.p); const l = ss[ss.length - 1] || {}; ss.push({ w: l.w == null ? null : l.w, r: null, t: null, m: null, l: l.l == null ? null : l.l, done: false, auto: l.w != null }); save(); redrawCard(it.k); },
  'set-remove': el => { const it = itemOf(el.dataset.k), ss = setsOf(it, el.dataset.p); if (ss.length > 1) ss.pop(); save(); redrawCard(it.k); },
  'ex-menu': el => {
    const k = el.dataset.k, it = itemOf(k), idx = D.active.items.indexOf(it), ex = exById(it.ex);
    openSheet({ kind: 'html', html: `<div class="sheet-head"><h2>${esc(ex.name)}</h2>${closeBtn()}</div><div class="menu">
      <button data-act="pick" data-mode="swap" data-k="${k}">${I.swap} Swap for another exercise</button>
      <button data-act="open-ex" data-ex="${esc(it.ex)}" data-p="${D.active.person}">${I.chart} See progress</button>
      ${idx > 0 ? `<button data-act="ex-move" data-k="${k}" data-d="-1">${I.up} Move up</button>` : ''}
      ${idx < D.active.items.length - 1 ? `<button data-act="ex-move" data-k="${k}" data-d="1">${I.down} Move down</button>` : ''}
      <button class="danger" data-act="ex-del" data-k="${k}">${I.trash} Remove from this workout</button></div>` });
  },
  'ex-move': el => { const a = D.active.items, i = a.findIndex(x => x.k === el.dataset.k), j = i + Number(el.dataset.d); if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; a[i].g = a[j].g = null; save(); closeSheet(); render(); },
  'ex-del': el => { D.active.items = D.active.items.filter(x => x.k !== el.dataset.k); save(); closeSheet(); render(); },
  pick: el => pickerSheet(el.dataset.mode, el.dataset.k || el.dataset.r),
  'pick-ex': el => picked(el.dataset.ex),
  'pick-new': () => {
    const name = (S.pick.q || '').trim().slice(0, 40); if (!name) return;
    const type = ($('#pick-type') || {}).value || 'w';
    const rec = put({ id: 'x-' + uid(), kind: 'exercise', person: null, name, type, m: 'Other', eq: '', inc: type === 'a' || type === 'w' ? 2.5 : 1 });
    picked(rec.id);
  },
  'rest-add': el => { if (!S.rest) return; S.rest.end = Math.max(Date.now(), S.rest.end) + Number(el.dataset.v) * 1000; S.rest.total = Math.max(S.rest.total, (S.rest.end - Date.now()) / 1000); S.rest.rang = false; renderRest(); },
  'rest-skip': () => { S.rest = null; renderRest(); },
  'open-wk': el => workoutSheet(el.dataset.w),
  'wk-edit': el => editWorkout(el.dataset.w),
  'wk-delete': el => armed(el, () => { const w = D.records[el.dataset.w]; remove(w); workouts(w.person).filter(o => o.start > w.start).forEach(o => { const p = computePRs(o); if (JSON.stringify(p) !== JSON.stringify(o.prs || [])) { o.prs = p; put(o); } }); closeSheet(); render(); toast('Workout deleted.'); }),
  'open-ex': el => exSheet(el.dataset.ex, el.dataset.p || D.me),
  'ex-metric': el => exSheet(el.dataset.ex, el.dataset.p, el.dataset.m),
  'ex-person': el => exSheet(el.dataset.ex, el.dataset.p, el.dataset.m),
  body: () => bodySheet(),
  profile: el => profileSheet(el.dataset.p),
  'prof-sex': el => { S.profSex = el.dataset.v; el.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === el))); },
  'prof-save': el => {
    const p = D.records[el.dataset.p]; if (!p) return;
    if (!S.profSex) { toast('Pick male or female first.'); return; }
    const inp = $('#prof-bw');
    if (inp) { const v = parseNum(inp.value); if (!v || v < 30 || v > 250) { toast('Enter body weight in kg.'); inp.focus(); return; } p.bw = v; }
    p.sex = S.profSex; put(p); closeSheet(); render(); toast('Saved.');
  },
  'body-save': () => {
    const kg = parseNum(($('#bw-kg') || {}).value), date = ($('#bw-date') || {}).value || dayKey(Date.now());
    if (!kg || kg < 20 || kg > 400) { toast('Enter your weight in kg.'); return; }
    const old = recs('body', D.me).find(b => b.date === date);
    put(Object.assign(old || { id: uid(), kind: 'body', person: D.me }, { date, kg }));
    closeSheet(); render(); toast('Logged.');
  },
  'body-del': el => { remove(D.records[el.dataset.id]); bodySheet(); render(); },
  'share-body': el => {
    D.settings.shareBody = !D.settings.shareBody;
    const mineBody = Object.values(D.records).filter(r => r.kind === 'body' && r.person === D.me);
    if (D.settings.shareBody) mineBody.forEach(r => { D.dirty[r.id] = r.updated; });
    else S.extraPush = (S.extraPush || []).concat(mineBody.map(r => ({ id: r.id, kind: 'body', person: D.me, date: '', kg: 0, deleted: true, updated: Date.now() })));
    el.setAttribute('aria-checked', String(D.settings.shareBody)); save(); queueSync(); render();
  },
  'r-edit': el => routineSheet(el.dataset.r),
  'plan-code': () => openSheet({ kind: 'html', html: `<div class="sheet-head"><h2>Load a plan code</h2>${closeBtn()}</div><div class="stack">
    <p class="small muted">Replaces the exercises in workouts with the same name, such as Workout A and Workout B. Your history and weights stay as they are.</p>
    <input type="text" id="plan-code-in" placeholder="reps-plan:…" autocomplete="off" autocapitalize="off" spellcheck="false">
    <button class="btn primary wide" data-act="plan-apply">Load plan</button></div>` }),
  'plan-apply': () => {
    const raw = String((($('#plan-code-in') || {}).value) || '').trim().replace(/^reps-plan:/i, '').replace(/\s+/g, '');
    let o = null;
    try { o = JSON.parse(decodeURIComponent(escape(atob(raw)))); } catch (e) { o = null; }
    const list = o && Array.isArray(o.routines) ? o.routines : [];
    const clean = list.map(r => ({ name: String(r.name || '').trim().slice(0, 40), items: (Array.isArray(r.items) ? r.items : []).filter(i => i && EX_BY[i.ex]).map(i => {
      const n = Math.max(1, Math.min(10, Math.round(i.n) || 3)), lo = Math.max(1, Math.round(i.lo) || 8), hi = Math.max(lo, Math.round(i.hi) || lo), rest = Math.max(0, Math.min(600, Math.round(i.rest) || 0));
      return { k: uid(), ex: i.ex, n, lo, hi, rest, g: i.g ? String(i.g).slice(0, 20) : null };
    }) })).filter(r => r.name && r.items.length);
    if (!clean.length) { toast("That code doesn't look right. Copy the whole thing, starting with reps-plan:", 4000); return; }
    const mineR = routines(D.me);
    clean.forEach((c, i) => {
      const r = mineR.find(x => x.name.toLowerCase() === c.name.toLowerCase());
      if (r) { r.items = c.items; put(r); }
      else put({ id: uid(), kind: 'routine', person: D.me, name: c.name, order: (mineR.length ? Math.max(...mineR.map(x => x.order)) : -1) + 1 + i, created: Date.now() + i, items: c.items });
    });
    closeSheet(); render(); toast(`Loaded ${clean.map(c => c.name).join(' and ')}.`, 3500);
  },
  'r-new': () => { const rs = routines(D.me); const r = put({ id: uid(), kind: 'routine', person: D.me, name: `Workout ${String.fromCharCode(65 + rs.length)}`, order: rs.length ? Math.max(...rs.map(x => x.order)) + 1 : 0, created: Date.now(), items: [] }); render(); routineSheet(r.id); },
  'r-delete': el => armed(el, () => { remove(D.records[el.dataset.r]); closeSheet(); render(); toast('Workout removed from your plan.'); }),
  'ri-move': el => { const r = D.records[el.dataset.r], i = Number(el.dataset.i), j = i + Number(el.dataset.d); if (j < 0 || j >= r.items.length) return; [r.items[i], r.items[j]] = [r.items[j], r.items[i]]; put(r); routineSheet(r.id); },
  'ri-del': el => { const r = D.records[el.dataset.r]; r.items.splice(Number(el.dataset.i), 1); put(r); routineSheet(r.id); },
  'ri-link': el => {
    const r = D.records[el.dataset.r], i = Number(el.dataset.i), a = r.items[i], b = r.items[i + 1]; if (!b) return;
    if (a.g && a.g === b.g) { b.g = null; if (!r.items.some((x, j) => j !== i && x.g === a.g)) a.g = null; }
    else { const g = a.g || uid(); a.g = g; b.g = g; }
    put(r); routineSheet(r.id);
  },
  close: () => closeSheet(),
  crew: el => { const off = new Set(D.settings.crewOff || []); off.has(el.dataset.p) ? off.delete(el.dataset.p) : off.add(el.dataset.p); D.settings.crewOff = [...off]; save(); render(); },
  'crew-add': () => {
    const v = (($('#crew-name') || {}).value || '').trim();
    if (!v) { toast('Enter their name first.'); const i = $('#crew-name'); if (i) i.focus(); return; }
    const p = createPerson(v, true);
    D.settings.crewOff = (D.settings.crewOff || []).filter(x => x !== p.id); S.startFor = p.id; save();
    render(); toast(`Added ${p.name}. You'll both be in your next workout.`, 3500);
  },
  'crew-remove': el => armed(el, () => { const p = D.records[el.dataset.p]; if (!p) return; p.home = null; put(p); if (S.startFor === p.id) S.startFor = null; render(); toast(`${p.name} won't be in new workouts. Their history stays.`, 3500); }),
  'start-for': el => { S.startFor = el.dataset.p; render(); },
  'switch-me': () => { const ps = people(); openSheet({ kind: 'html', html: `<div class="sheet-head"><h2>Who's on this phone?</h2>${closeBtn()}</div><div class="menu">${ps.map(p => `<button data-act="pick-me-sheet" data-p="${p.id}"><span class="dot ${pcls(p.id)}"></span>${esc(p.name)}${p.id === D.me ? ' (now)' : ''}</button>`).join('')}</div>` }); },
  'pick-me-sheet': el => { if (D.active) { toast('Finish the workout in progress first.'); return; } D.me = el.dataset.p; S.viewP = null; save(); closeSheet(); render(); },
  'copy-script': () => copyScript(),
  'sync-connect': () => connect(),
  'sync-now': async () => { toast('Syncing…'); const ok = await syncNow(true); render(); toast(ok ? 'Up to date.' : syncProblem(), ok ? 2000 : 4500); },
  'sync-off': el => armed(el, () => { D.sync = null; save(); render(); toast('Sharing stopped on this phone. Your data stays here.'); }),
  invite: () => shareInvite(),
  goal: el => { D.settings.goal = Math.max(1, Math.min(7, (D.settings.goal || 2) + Number(el.dataset.v))); save(); render(); },
  sound: el => { D.settings.sound = !D.settings.sound; el.setAttribute('aria-checked', String(D.settings.sound)); save(); if (D.settings.sound) { unlockAudio(); ding(); } },
  backup: () => backup(),
  welcome: () => openSheet({ kind: 'html', html: `<div class="sheet-head"><div><span class="brand">Reps</span><h2>Lifting gets easier when you can see it.</h2></div>${closeBtn()}</div>${painsHtml()}<p class="small muted" style="margin-top:14px">Start a workout from Today. Tick each set as you finish it. Change exercises, sets and rest times in Plan.</p><button class="btn primary wide" data-act="close" style="margin-top:14px">Got it</button>` }),
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  if (e.target.closest('#sheet-wrap') && e.target.id === 'sheet-wrap') return;
  const fn = ACT[el.dataset.act];
  if (fn) fn(el, e);
});
$('#sheet-wrap').addEventListener('click', e => { if (e.target.id === 'sheet-wrap') closeSheet(); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches('.set-row .in')) onSetInput(t);
  else if (t.id === 'pick-q') { S.pick.q = t.value; drawPicker(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.rf) routineField(t);
  else if (t.dataset.sf && me()) { const p = me(), v = parseNum(t.value); p.starts = Object.assign({}, p.starts || {}); if (v == null) delete p.starts[t.dataset.sf]; else p.starts[t.dataset.sf] = v; put(p); }
  else if (t.id === 'my-name') { const v = t.value.trim(); if (v && me()) { me().name = v.slice(0, 30); put(me()); toast('Name saved.'); } }
  else if (t.id === 'restore' && t.files && t.files[0]) restore(t.files[0]);
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const t = e.target;
  if (t.id === 'start-name') ACT.start();
  else if (t.matches('.set-row .in')) { const row = t.closest('.set-row'), ins = [...row.querySelectorAll('.in')], i = ins.indexOf(t); if (i < ins.length - 1) ins[i + 1].focus(); else t.blur(); }
  else if (t.id === 'join-code') join();
  else if (t.dataset.rf) t.blur();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (S.view === 'workout') { wake(true); renderRest(); }
  syncNow(false);
});
window.addEventListener('online', () => syncNow(false));
setInterval(() => {
  if (S.view === 'workout' && D.active) {
    const c = $('#wk-clock'); if (c && !D.active.editing) c.textContent = mmss((Date.now() - D.active.start) / 1000);
    if (S.rest) renderRest();
  }
}, 500);
setInterval(() => { if (document.visibilityState === 'visible') syncNow(false); }, 90000);

render();
syncNow(false);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
