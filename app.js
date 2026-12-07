'use strict';

/* =========================================================
   Savoir+ V2 — un sujet par jour, des révisions espacées.
   Tout l'état est stocké sur le téléphone (localStorage).
   ========================================================= */

const DOMAIN_COLORS = {
  'Agriculture': '#9bd36a', 'Supply chain': '#4fc3f7', 'Économie': '#ffb84d', 'Finance': '#3ecf8e',
  'Droit': '#c9a7ff', 'Art': '#ff8fb1', 'Villes': '#7aa2ff', 'Livres': '#e8c07d', 'Philosophie': '#b39ddb',
  'Anecdotes': '#ffd54f', 'Culture française': '#6aa9ff', 'Culture du monde': '#ff8a65', 'Sciences': '#4dd0e1',
  'Histoire': '#d7a86e', 'Géopolitique': '#ef7d7d', 'Psychologie': '#f48fb1', 'Santé': '#80cbc4',
  'Technologie': '#90a4ff', 'Environnement': '#81c784',
};
const colorOf = d => DOMAIN_COLORS[d] || '#8b7bff';

// Révisions par sujet : après une révision réussie, le sujet revient de plus en plus tard.
const INTERVALS = [1, 3, 7, 21, 60, 120];
const REVIEW_TOPICS_PER_DAY = 4;   // sujets révisés par jour au maximum
const QUESTIONS_PER_REVIEW = 3;    // questions tirées par sujet révisé
const DAY_QUIZ = { 1: 4, 2: 2 };   // le jour même : 4 questions de niveau 1, 2 de niveau 2
const LOW_STOCK = 5;
const STORE_KEY = 'savoir.v1';

/* ---------- Dates (locales, format AAAA-MM-JJ) ---------- */
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);

/* ---------- État ---------- */
function freshState() {
  return { v: 2, completed: {}, topics: {}, qstats: {}, activity: [], bonus: {}, notes: {}, feedback: {} };
}
// Passage de la V1 (révisions question par question) à la V2 (révisions par sujet).
function migrate(s) {
  s = Object.assign(freshState(), s);
  if (s.srs) {
    for (const day of Object.keys(s.completed)) {
      const entries = Object.entries(s.srs).filter(([k]) => k.startsWith(day + ':')).map(([, v]) => v);
      const box = entries.length ? Math.min(...entries.map(e => e.box)) : 0;
      const dues = entries.map(e => e.due).filter(Boolean).sort();
      s.topics[day] = { box: Math.min(box, INTERVALS.length - 1), due: dues[0] || addDays(today(), 7) };
    }
    delete s.srs;
  }
  s.v = 2;
  return s;
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) { /* stockage indisponible : on repart de zéro */ }
  return freshState();
}
let state = loadState();
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}
function markActivity() {
  const t = today();
  if (!state.activity.includes(t)) { state.activity.push(t); save(); }
  renderStreak();
}
function streak() {
  const set = new Set(state.activity);
  let d = today();
  if (!set.has(d)) d = addDays(d, -1);
  let n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
function renderStreak() { $('#streak').textContent = `🔥 ${streak()}`; }

/* ---------- Contenu ---------- */
let INDEX = [];
const dayCache = new Map();
const fileOf = n => `content/days/day-${pad(n)}.json`;
const metaOf = n => INDEX.find(d => d.day === Number(n));

async function loadIndex() {
  const r = await fetch('content/index.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('index introuvable');
  INDEX = ((await r.json()).days || []).sort((a, b) => a.day - b.day);
}
async function loadDay(n) {
  if (!dayCache.has(n)) {
    dayCache.set(n, fetch(fileOf(n)).then(r => { if (!r.ok) throw new Error('sujet ' + n); return r.json(); }).then(t => {
      // Compatibilité : un ancien sujet sans banque garde ses 4 questions.
      if (!t.bank && t.quiz) t.bank = t.quiz.map((q, i) => ({ ...q, id: 'q' + (i + 1), type: 'mcq', level: 1 }));
      return t;
    }));
  }
  return dayCache.get(n);
}

/* ---------- Déblocage : un nouveau sujet par jour ---------- */
const isDone = n => !!state.completed[n];
const completedToday = () => Object.values(state.completed).filter(c => c.date === today()).length;
const allowedToday = () => 1 + (state.bonus[today()] || 0);
const nextTopic = () => INDEX.find(d => !isDone(d.day));
const canStartNext = () => !!nextTopic() && completedToday() < allowedToday();
const remaining = () => INDEX.filter(d => !isDone(d.day)).length;

/* ---------- Choix des questions ---------- */
const qkey = (day, id) => `${day}:${id}`;
const rand = () => Math.random();
function shuffled(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
// Plus un sujet est ancré, plus les questions sont difficiles.
const levelsFor = box => box <= 0 ? [1, 2] : box === 1 ? [2, 1] : box === 2 ? [2, 3] : [3, 2];

function pickQuestions(t, n, levels) {
  const t0 = today();
  const scored = t.bank.map(q => {
    const s = state.qstats[qkey(t.day, q.id)];
    let score = rand() * 5;
    const li = levels.indexOf(q.level);
    if (li >= 0) score += 100 - li * 20;
    if (!s) score += 60;                                  // jamais vue : priorité
    else {
      if (s.lastOk === false) score += 40;                // ratée la dernière fois
      score += Math.min(daysBetween(s.last, t0), 60) / 2; // vue il y a longtemps
    }
    return { q, score };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, n).map(x => x.q);
}
function dayQuiz(t) {
  const out = [];
  for (const [lvl, n] of Object.entries(DAY_QUIZ)) out.push(...shuffled(t.bank.filter(q => q.level === Number(lvl))).slice(0, n));
  if (out.length < 6) out.push(...shuffled(t.bank.filter(q => !out.includes(q))).slice(0, 6 - out.length));
  return out;
}
function recordAnswer(day, id, ok) {
  const k = qkey(day, id);
  const s = state.qstats[k] || { seen: 0, ok: 0 };
  state.qstats[k] = { seen: s.seen + 1, ok: s.ok + (ok ? 1 : 0), lastOk: ok, last: today() };
  save();
}
function gradeTopic(day, ratio) {
  const cur = state.topics[day] || { box: 0 };
  const box = ratio >= 2 / 3 ? Math.min(cur.box + 1, INTERVALS.length - 1) : Math.max(cur.box - 1, 0);
  state.topics[day] = { box, due: addDays(today(), INTERVALS[box]) };
  save();
}
const dueTopics = () => Object.entries(state.topics)
  .filter(([, v]) => v.due && v.due <= today())
  .sort((a, b) => a[1].due.localeCompare(b[1].due))
  .slice(0, REVIEW_TOPICS_PER_DAY)
  .map(([day, v]) => ({ day: Number(day), box: v.box }));
const anchored = () => Object.values(state.topics).filter(v => v.box >= 3).length;

/* ---------- Petits utilitaires DOM ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const md = text => String(text || '').split(/\n{2,}/).map(p => `<p>${inline(p).replace(/\n/g, '<br>')}</p>`).join('');
function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
const fmt = v => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 2 });

/* ---------- Graphiques (SVG dessiné à la main, aux couleurs du domaine) ---------- */
function chartSVG(c) {
  const W = 320, H = 200, L = 8, R = 8, T = 22, B = 34;
  const vals = c.data.map(d => d.value);
  const max = Math.max(...vals, 0), min = Math.min(...vals, 0);
  const span = max - min || 1;
  const y = v => T + (H - T - B) * (1 - (v - min) / span);
  const n = c.data.length, slot = (W - L - R) / n;
  const x = i => L + slot * i + slot / 2;
  const labels = c.data.map((d, i) => `<text x="${x(i)}" y="${H - 12}" text-anchor="middle" class="ax">${esc(d.label)}</text>`).join('');
  const base = `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="base"/>`;
  let marks;
  if (c.kind === 'line') {
    const pts = c.data.map((d, i) => `${x(i)},${y(d.value)}`).join(' ');
    marks = `<polyline points="${pts}" class="ln"/>` + c.data.map((d, i) =>
      `<circle cx="${x(i)}" cy="${y(d.value)}" r="3.5" class="dot"/><text x="${x(i)}" y="${y(d.value) - 8}" text-anchor="middle" class="vl">${fmt(d.value)}</text>`).join('');
  } else {
    const bw = Math.min(slot * 0.62, 38);
    marks = c.data.map((d, i) => {
      const top = Math.min(y(d.value), y(0)), h = Math.max(Math.abs(y(d.value) - y(0)), 1);
      return `<rect x="${x(i) - bw / 2}" y="${top}" width="${bw}" height="${h}" rx="3" class="bar"/>
        <text x="${x(i)}" y="${d.value >= 0 ? top - 5 : top + h + 12}" text-anchor="middle" class="vl">${fmt(d.value)}</text>`;
    }).join('');
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${esc(c.title)}">${base}${marks}${labels}</svg>`;
}

/* ---------- Cartes de contenu ---------- */
function cardNode(c, t) {
  const k = label => `<div class="card-kicker">${esc(label ?? t.domain)}</div>`;
  const title = c.title ? `<h2>${esc(c.title)}</h2>` : '';
  const body = c.body ? `<div class="body">${md(c.body)}</div>` : '';
  switch (c.type) {
    case 'pretest': return pretestCard(c);
    case 'recall': return recallCard(c, t);
    case 'hook': return el(`<div class="card hook">${k()}${title}<div class="body">${md(c.body)}</div></div>`);
    case 'figure': return el(`<div class="card figure">${k()}<div class="value">${esc(c.value)}</div><div class="label">${esc(c.label)}</div>${body}</div>`);
    case 'quote': return el(`<div class="card quote">${k()}<blockquote>${esc(c.quote)}</blockquote><cite>— ${esc(c.author)}</cite>${body}</div>`);
    case 'france': return el(`<div class="card france">${k(c.title || 'Et en France ?')}${body}</div>`);
    case 'takeaways': return el(`<div class="card takeaways">${k('À retenir')}<h2>3 idées clés</h2><ol>${(c.items || []).map(i => `<li>${inline(i)}</li>`).join('')}</ol></div>`);
    case 'image': return el(`<div class="card image">
        <figure><img src="${esc(c.src)}" alt="${esc(c.alt)}" loading="lazy" decoding="async">
        <figcaption>${inline(c.caption || '')}</figcaption></figure>
        ${body}<a class="credit" href="${esc(c.source)}" target="_blank" rel="noopener">${esc(c.credit)}</a></div>`);
    case 'chart': return el(`<div class="card chart">${k('Graphique')}<h2>${esc(c.title)}</h2>
        ${c.unit ? `<div class="unit">${esc(c.unit)}</div>` : ''}${chartSVG(c)}${body}<div class="note">${esc(c.note || '')}</div></div>`);
    case 'timeline': return el(`<div class="card timeline">${k('Frise')}${title}<ol class="tl">${c.items.map(i =>
        `<li><span class="d">${esc(i.date)}</span><span class="l">${inline(i.label)}</span></li>`).join('')}</ol></div>`);
    case 'flow': return el(`<div class="card flow">${k('Le mécanisme')}${title}<ol class="fl">${c.steps.map((s, i) =>
        `<li><b>${i + 1}</b><div><strong>${esc(s.label)}</strong><span>${inline(s.detail || '')}</span></div></li>`).join('')}</ol></div>`);
    case 'case': return el(`<div class="card case">${k('Cas concret')}${title}${body}</div>`);
    case 'myth': return el(`<div class="card myth">${k('Idée reçue')}<p class="claim">${esc(c.claim)}</p>
        <span class="verdict v-${esc(c.verdict).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()}">${esc(c.verdict)}</span>${body}</div>`);
    case 'debate': return el(`<div class="card debate">${k('Le débat')}${title}${c.positions.map(p =>
        `<div class="pos"><strong>${esc(p.who)}</strong><p>${inline(p.arg)}</p></div>`).join('')}</div>`);
    case 'vocab': return el(`<div class="card vocab">${k('Vocabulaire')}<h2>Les mots clés</h2><dl>${c.items.map(i =>
        `<dt>${esc(i.term)}</dt><dd>${inline(i.def)}</dd>`).join('')}</dl></div>`);
    case 'link': {
      const m = metaOf(c.day);
      const node = el(`<div class="card link">${k('Lien avec un autre sujet')}
        <div class="linked"><span class="e">${esc(m?.emoji || '🔗')}</span><span><b>${esc(m?.title || 'Sujet ' + c.day)}</b><small>${esc(m?.domain || '')}</small></span></div>
        ${body}${isDone(c.day) ? '<button class="btn ghost go">Revoir ce sujet ↓</button>' : ''}</div>`);
      node.querySelector('.go')?.addEventListener('click', () => document.getElementById('day-' + c.day)?.scrollIntoView({ behavior: 'smooth' }));
      return node;
    }
    default: return el(`<div class="card text">${k()}${title}${body}</div>`);
  }
}

function pretestCard(c) {
  const card = el(`<div class="card quiz pretest">
    <div class="card-kicker">Avant de commencer · devinez</div>
    <p class="q">${esc(c.q)}</p><div class="choices"></div>
    <p class="note">Pas de note ici : chercher la réponse avant de l'apprendre aide à la retenir.</p></div>`);
  const box = card.querySelector('.choices');
  shuffled(c.choices.map((ch, i) => ({ ch, i }))).forEach(({ ch, i }) => {
    const b = el(`<button class="choice">${esc(ch)}</button>`);
    b.dataset.i = i;
    b.addEventListener('click', () => {
      if (card.dataset.done) return;
      card.dataset.done = 1;
      box.querySelectorAll('.choice').forEach(x => { x.disabled = true; if (Number(x.dataset.i) === c.answer) x.classList.add('good'); });
      if (i !== c.answer) b.classList.add('bad');
      card.querySelector('.note').replaceWith(el(`<div class="explain">${inline(c.explain || '')}</div>`));
    });
    box.appendChild(b);
  });
  return card;
}

function recallCard(c, t) {
  const card = el(`<div class="card recall"><div class="card-kicker">À vous</div><h2>${esc(c.prompt)}</h2>
    <textarea rows="6" placeholder="Écrivez quelques phrases avec vos mots, sans regarder les cartes précédentes…"></textarea>
    <p class="note">Reformuler soi-même est l'un des meilleurs moyens de retenir. Votre texte reste sur ce téléphone.</p></div>`);
  const ta = card.querySelector('textarea');
  ta.value = state.notes[t.day] || '';
  ta.addEventListener('input', () => { state.notes[t.day] = ta.value; save(); });
  return card;
}

/* ---------- Questions (5 formats) ---------- */
// onAnswer(ok) est appelé une seule fois, quand la réponse est validée.
function questionCard(q, label, onAnswer) {
  const card = el(`<div class="card quiz"><div class="card-kicker">${esc(label)}</div>
    ${q.level ? `<div class="lvl">${['', 'L’essentiel', 'Le mécanisme', 'Appliquer · relier'][q.level]}</div>` : ''}
    <p class="q">${esc(q.q)}</p><div class="zone"></div></div>`);
  const zone = card.querySelector('.zone');
  let answered = false;
  const finish = (ok, extra = '') => {
    if (answered) return;
    answered = true;
    card.appendChild(el(`<div class="explain"><b class="${ok ? 'ok' : 'ko'}">${ok ? 'Bonne réponse.' : 'Pas tout à fait.'}</b> ${extra}${inline(q.explain || '')}</div>`));
    onAnswer(ok);
  };

  switch (q.type) {
    case 'tf': {
      zone.innerHTML = '<div class="choices two"><button class="choice" data-v="1">Vrai</button><button class="choice" data-v="0">Faux</button></div>';
      zone.querySelectorAll('.choice').forEach(b => b.addEventListener('click', () => {
        if (answered) return;
        const v = b.dataset.v === '1';
        zone.querySelectorAll('.choice').forEach(x => { x.disabled = true; if ((x.dataset.v === '1') === q.answer) x.classList.add('good'); });
        if (v !== q.answer) b.classList.add('bad');
        finish(v === q.answer);
      }));
      break;
    }
    case 'order': {
      let items = shuffled(q.items);
      if (items.every((x, i) => x === q.items[i])) items = items.reverse();
      const picked = [];
      zone.innerHTML = '<p class="hint">Touchez les éléments dans le bon ordre.</p><div class="choices order"></div><button class="btn ghost small reset">Recommencer</button>';
      const list = zone.querySelector('.order');
      items.forEach(it => {
        const b = el(`<button class="choice"><span class="num"></span>${esc(it)}</button>`);
        b.dataset.pos = q.items.indexOf(it);
        b.addEventListener('click', () => {
          if (answered || picked.includes(it)) return;
          picked.push(it);
          b.classList.add('picked'); b.querySelector('.num').textContent = picked.length;
          if (picked.length === q.items.length) {
            const ok = picked.every((x, i) => x === q.items[i]);
            list.querySelectorAll('.choice').forEach(x => x.disabled = true);
            zone.querySelector('.reset').remove();
            finish(ok, ok ? '' : `Le bon ordre : ${q.items.map((x, i) => `${i + 1}. ${esc(x)}`).join(' · ')}. `);
            list.querySelectorAll('.choice').forEach(x => {
              const pos = Number(x.dataset.pos);
              x.classList.add(picked.indexOf(q.items[pos]) === pos ? 'good' : 'bad');
            });
          }
        });
        list.appendChild(b);
      });
      zone.querySelector('.reset').addEventListener('click', () => {
        picked.length = 0;
        list.querySelectorAll('.choice').forEach(x => { x.classList.remove('picked'); x.querySelector('.num').textContent = ''; });
      });
      break;
    }
    case 'estimate': {
      const mid = q.min + Math.round((q.max - q.min) / 2 / q.step) * q.step;
      zone.innerHTML = `<div class="est"><output>${fmt(mid)}</output> <span>${esc(q.unit || '')}</span></div>
        <input type="range" min="${q.min}" max="${q.max}" step="${q.step}" value="${mid}">
        <div class="range-ends"><span>${fmt(q.min)}</span><span>${fmt(q.max)}</span></div>
        <button class="btn validate">Valider</button>`;
      const r = zone.querySelector('input'), o = zone.querySelector('output');
      r.addEventListener('input', () => { o.textContent = fmt(r.value); });
      zone.querySelector('.validate').addEventListener('click', e => {
        if (answered) return;
        r.disabled = true; e.target.remove();
        const v = Number(r.value);
        finish(Math.abs(v - q.answer) <= q.tolerance, `Réponse : <strong>${fmt(q.answer)} ${esc(q.unit || '')}</strong> (vous : ${fmt(v)}). `);
      });
      break;
    }
    case 'open': {
      zone.innerHTML = `<p class="hint">Répondez dans votre tête (ou à voix haute), puis comparez.</p>
        <button class="btn reveal">Voir la réponse</button>`;
      zone.querySelector('.reveal').addEventListener('click', e => {
        e.target.replaceWith(el(`<div><div class="model">${inline(q.answer)}</div>
          <p class="hint">Aviez-vous l'essentiel ?</p>
          <div class="choices two"><button class="choice" data-v="1">Oui</button><button class="choice" data-v="0">Non</button></div></div>`));
        zone.querySelectorAll('.choices .choice').forEach(b => b.addEventListener('click', () => {
          if (answered) return;
          zone.querySelectorAll('.choices .choice').forEach(x => x.disabled = true);
          b.classList.add(b.dataset.v === '1' ? 'good' : 'bad');
          answered = true;
          if (q.explain) card.appendChild(el(`<div class="explain">${inline(q.explain)}</div>`));
          onAnswer(b.dataset.v === '1');
        }));
      });
      break;
    }
    default: { // mcq
      zone.innerHTML = '<div class="choices"></div>';
      const box = zone.firstChild;
      shuffled(q.choices.map((ch, i) => ({ ch, i }))).forEach(({ ch, i }) => {
        const b = el(`<button class="choice">${esc(ch)}</button>`);
        b.dataset.i = i;
        b.addEventListener('click', () => {
          if (answered) return;
          box.querySelectorAll('.choice').forEach(x => { x.disabled = true; if (Number(x.dataset.i) === q.answer) x.classList.add('good'); });
          if (i !== q.answer) b.classList.add('bad');
          finish(i === q.answer);
        });
        box.appendChild(b);
      });
    }
  }
  return card;
}

/* ---------- Carrousel horizontal + barres de progression ---------- */
function buildCarousel(page, nodes) {
  const bars = el(`<div class="bars">${nodes.map(() => '<i></i>').join('')}</div>`);
  const car = el('<div class="carousel"></div>');
  nodes.forEach(n => { const s = el('<div class="slot"></div>'); s.appendChild(n); car.appendChild(s); });
  page.append(bars, car);
  const counter = page.querySelector('.counter');
  const update = () => {
    const i = car.clientWidth ? Math.round(car.scrollLeft / car.clientWidth) : 0;
    bars.querySelectorAll('i').forEach((b, j) => b.classList.toggle('on', j <= i));
    if (counter) counter.textContent = `${i + 1}/${nodes.length}`;
  };
  car.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  // Toucher le bord droit / gauche d'une carte = carte suivante / précédente (comme les stories)
  car.addEventListener('click', e => {
    if (e.target.closest('a, button, input, textarea, .quiz')) return;
    const r = car.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    if (x > 0.72) car.scrollBy({ left: car.clientWidth, behavior: 'smooth' });
    else if (x < 0.28) car.scrollBy({ left: -car.clientWidth, behavior: 'smooth' });
  });
  update();
  return car;
}

/* ---------- Avis de fin de sujet ---------- */
function feedbackHTML(day) {
  const f = state.feedback[day] || {};
  const row = (key, opts) => `<div class="fb" data-k="${key}">${opts.map(([v, l]) =>
    `<button class="pill${f[key] === v ? ' on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>`;
  return `<div class="small-title">Votre avis</div>
    ${row('diff', [['facile', 'Trop facile'], ['ok', 'Bien dosé'], ['dur', 'Trop dur']])}
    ${row('int', [['bof', 'Bof'], ['bien', 'Intéressant'], ['top', 'Passionnant']])}`;
}
function bindFeedback(root, day) {
  root.querySelectorAll('.fb .pill').forEach(b => b.addEventListener('click', () => {
    const k = b.closest('.fb').dataset.k;
    state.feedback[day] = { ...(state.feedback[day] || {}), [k]: b.dataset.v };
    save();
    b.parentElement.querySelectorAll('.pill').forEach(x => x.classList.toggle('on', x === b));
  }));
}

/* ---------- Page « sujet » ---------- */
async function topicPage(meta, mode) {
  const t = await loadDay(meta.day);
  const page = el(`<section class="page topic" id="day-${t.day}" style="--dc:${colorOf(t.domain)}">
    <div class="page-label"><span><b>${esc(t.domain)}</b> · Sujet ${t.day}${mode === 'new' ? ' · aujourd\'hui' : ''}</span><span class="counter"></span></div>
  </section>`);

  const quiz = mode === 'new' ? dayQuiz(t) : shuffled(t.bank).slice(0, 4);
  const cover = el(`<div class="card cover${t.cover ? ' photo' : ''}"${t.cover ? ` style="--img:url('${esc(t.cover)}')"` : ''}>
    <div class="emoji">${esc(t.emoji || '📘')}</div>
    <div class="meta"><span class="chip">${esc(t.domain)}</span><span class="chip">≈ ${meta.minutes || 15} min · ${t.cards.length} cartes</span>${isDone(t.day) ? '<span class="chip">✓ terminé</span>' : ''}</div>
    <h1>${esc(t.title)}</h1>
    <p class="sub">${esc(t.subtitle || '')}</p>
    <div class="swipe-hint">Glissez vers la gauche →</div>
    ${t.cover && t.coverCredit ? `<div class="cover-credit">Photo : ${esc(t.coverCredit)}</div>` : ''}
  </div>`);

  const answers = {};
  const end = el('<div class="card end"></div>');
  const renderEnd = () => {
    const total = quiz.length, answered = Object.keys(answers).length;
    const score = Object.values(answers).filter(Boolean).length;
    const done = state.completed[t.day];
    let head;
    if (mode === 'new' && answered < total) {
      head = `<div class="card-kicker">Presque fini</div><h2>Répondez au quiz pour valider le sujet</h2><p class="note">Encore ${total - answered} question${total - answered > 1 ? 's' : ''}.</p>`;
    } else if (mode === 'new') {
      head = `<div class="card-kicker">Sujet validé ✓</div><div class="score">${score}/${total}</div><h2>${score === total ? 'Parfait.' : score >= total * 0.6 ? 'Bien joué.' : 'Ça viendra en révision.'}</h2>
        <p class="note">Le sujet reviendra demain avec d'autres questions, puis dans 3, 7, 21 et 60 jours, de plus en plus exigeantes.</p>`;
    } else {
      head = `<div class="card-kicker">Relecture</div><h2>${esc(t.title)}</h2>${done ? `<p class="note">Validé le ${parse(done.date).toLocaleDateString('fr-FR')} · score ${done.score}/${done.total}</p>` : ''}`;
    }
    end.innerHTML = head + (isDone(t.day) ? feedbackHTML(t.day) : '') +
      `<div class="small-title">Sources</div><ul class="sources">${(t.sources || []).map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul>` +
      ((t.further || []).length ? `<div class="small-title">Pour aller plus loin</div><ul class="sources">${t.further.map(f => `<li>${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">` : ''}${esc(f.kind ? f.kind[0].toUpperCase() + f.kind.slice(1) + ' — ' : '')}${esc(f.label)}${f.url ? '</a>' : ''}</li>`).join('')}</ul>` : '');
    bindFeedback(end, t.day);
  };

  const quizNodes = quiz.map((q, i) => questionCard(q, `Quiz · ${i + 1}/${quiz.length}`, ok => {
    answers[q.id] = ok;
    if (mode === 'new') recordAnswer(t.day, q.id, ok);
    if (mode === 'new' && Object.keys(answers).length === quiz.length && !isDone(t.day)) completeTopic(t, answers, quiz.length);
    renderEnd();
  }));

  renderEnd();
  buildCarousel(page, [cover, ...t.cards.map(c => cardNode(c, t)), ...quizNodes, end]);
  return page;
}

function completeTopic(t, answers, total) {
  const score = Object.values(answers).filter(Boolean).length;
  state.completed[t.day] = { date: today(), score, total };
  state.topics[t.day] = { box: 0, due: addDays(today(), INTERVALS[0]) };
  save();
  markActivity();
}

/* ---------- Page « révisions » ---------- */
async function reviewPage(due) {
  const items = [];
  for (const d of due) {
    const t = await loadDay(d.day);
    for (const q of pickQuestions(t, QUESTIONS_PER_REVIEW, levelsFor(d.box))) items.push({ t, q });
  }
  const order = shuffled(items); // questions mélangées entre sujets : plus efficace pour la mémoire
  const page = el(`<section class="page review" style="--dc:#8b7bff">
    <div class="page-label"><span><b>Révisions</b> · ${due.length} sujet${due.length > 1 ? 's' : ''} · ${order.length} questions</span><span class="counter"></span></div>
  </section>`);
  const intro = el(`<div class="card cover" style="--dc:#8b7bff">
    <div class="emoji">🔁</div>
    <h1>Révisions du jour</h1>
    <p class="sub">${due.map(d => esc(metaOf(d.day)?.title || 'Sujet ' + d.day)).join(' · ')}</p>
    <p class="note">De nouvelles questions à chaque passage, de plus en plus exigeantes à mesure que le sujet s'ancre.</p>
    <div class="swipe-hint">Glissez vers la gauche →</div>
  </div>`);
  const results = {};
  const end = el('<div class="card end"></div>');
  const renderEnd = () => {
    const n = Object.keys(results).length, ok = Object.values(results).filter(r => r.ok).length;
    end.innerHTML = n < order.length
      ? `<div class="card-kicker">Révisions</div><h2>Encore ${order.length - n} question${order.length - n > 1 ? 's' : ''}</h2><p class="note">Un sujet bien révisé revient plus tard ; un sujet raté revient plus tôt.</p>`
      : `<div class="card-kicker">Révisions terminées ✓</div><div class="score">${ok}/${order.length}</div><h2>Bien.</h2><p class="note">Faites défiler vers le bas pour le sujet du jour ↓</p>`;
  };
  const nodes = order.map(({ t, q }) => {
    const node = questionCard(q, `${t.emoji || ''} ${t.title}`, ok => {
      results[qkey(t.day, q.id)] = { day: t.day, ok };
      recordAnswer(t.day, q.id, ok);
      const mine = Object.values(results).filter(r => r.day === t.day);
      const planned = order.filter(x => x.t.day === t.day).length;
      if (mine.length === planned) gradeTopic(t.day, mine.filter(r => r.ok).length / planned);
      if (Object.keys(results).length === order.length) markActivity();
      renderEnd();
    });
    node.style.setProperty('--dc', colorOf(t.domain));
    return node;
  });
  renderEnd();
  buildCarousel(page, [intro, ...nodes, end]);
  return page;
}

/* ---------- Page « statut » (fin du jour / stock) ---------- */
function statusPage() {
  const left = remaining();
  const next = nextTopic();
  let body;
  if (!INDEX.length) {
    body = `<div class="big">📭</div><h2>Aucun contenu</h2><p>Le fichier content/index.json est vide.</p>`;
  } else if (!next) {
    body = `<div class="big">🏁</div><h2>Tout est lu</h2><p>Les ${INDEX.length} sujets sont terminés. Les révisions continuent chaque jour.</p>
      <div class="warn">Pour recharger l'appli, demandez à Claude de nouveaux sujets (et envoyez-lui votre sauvegarde depuis le menu ☰ : elle contient vos avis).</div>`;
  } else if (!canStartNext()) {
    body = `<div class="big">🌙</div><h2>C'est tout pour aujourd'hui</h2><p>Le prochain sujet arrive demain. Laisser du temps entre deux sujets aide la mémoire à consolider.</p>
      <p>Plus bas : vos sujets déjà lus, à relire quand vous voulez ↓</p>`;
  } else {
    body = `<div class="big">↓</div><h2>Votre bibliothèque</h2><p>Plus bas : les sujets déjà lus, à relire quand vous voulez.</p>`;
  }
  const stock = next && left <= LOW_STOCK
    ? `<div class="warn">Plus que ${left} sujet${left > 1 ? 's' : ''} en stock. Pensez à demander à Claude de nouveaux sujets.</div>` : '';
  return el(`<section class="page status"><div class="message">${body}
    <div class="stats">
      <div class="stat"><b>${Object.keys(state.completed).length}</b><span>sujets</span></div>
      <div class="stat"><b>${streak()}</b><span>jours d'affilée</span></div>
      <div class="stat"><b>${anchored()}</b><span>sujets ancrés</span></div>
    </div>${stock}</div></section>`);
}

/* ---------- Fil principal ---------- */
let renderedOn = null;
async function render() {
  const feed = $('#feed');
  renderedOn = today();
  renderStreak();
  const pages = [];
  try {
    const due = dueTopics();
    if (due.length) pages.push(await reviewPage(due));
    const next = nextTopic();
    if (next && canStartNext()) pages.push(await topicPage(next, 'new'));
    pages.push(statusPage());
    const done = INDEX.filter(d => isDone(d.day)).sort((a, b) =>
      (state.completed[b.day].date + pad(b.day)).localeCompare(state.completed[a.day].date + pad(a.day)));
    for (const d of done) pages.push(await topicPage(d, 'reread'));
  } catch (e) {
    console.error(e);
    pages.push(el(`<section class="page"><div class="message"><div class="big">⚠️</div><h2>Impossible de charger le contenu</h2><p>${esc(e.message)}</p></div></section>`));
  }
  feed.replaceChildren(...pages);
  feed.scrollTop = 0;
}

/* ---------- Sauvegarde ---------- */
function exportState() {
  const blob = new Blob([JSON.stringify({ app: 'savoir-plus', exported: new Date().toISOString(), state }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `savoir-plus-sauvegarde-${today()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function importState(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const j = JSON.parse(r.result);
      if (j.app !== 'savoir-plus' || !j.state?.completed) throw new Error('format');
      if (!confirm('Remplacer la progression de ce téléphone par celle du fichier ?')) return;
      state = migrate(j.state); save(); closeSheet(); render();
    } catch (e) { alert("Ce fichier n'est pas une sauvegarde Savoir+ valide."); }
  };
  r.readAsText(file);
}

/* ---------- Menu / bibliothèque ---------- */
let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });

function openSheet() {
  const next = nextTopic();
  const domains = [...new Set(INDEX.map(d => d.domain))];
  $('#sheetContent').innerHTML = `
    <h3>Ma progression</h3>
    <div class="stats">
      <div class="stat"><b>${Object.keys(state.completed).length}/${INDEX.length}</b><span>sujets</span></div>
      <div class="stat"><b>${streak()}</b><span>jours d'affilée</span></div>
      <div class="stat"><b>${dueTopics().length}</b><span>révisions dues</span></div>
    </div>
    <div class="domains">${domains.map(d => `<span class="chip" style="color:${colorOf(d)}">${esc(d)}</span>`).join('')}</div>
    <h3>Tous les sujets</h3>
    <ul class="lib">${INDEX.map(d => {
      const c = state.completed[d.day];
      const isNext = next && next.day === d.day && canStartNext();
      const locked = !c && !isNext;
      return `<li class="${locked ? 'locked' : ''}" data-day="${d.day}" data-open="${locked ? '' : 1}">
        <span class="e">${esc(d.emoji || '📘')}</span>
        <span class="t"><b>${esc(d.title)}</b><span style="color:${colorOf(d.domain)}">${esc(d.domain)}</span></span>
        <span class="s">${c ? `✓ ${c.score}/${c.total}` : isNext ? 'aujourd\'hui' : '🔒'}</span></li>`;
    }).join('')}</ul>
    <div class="row-actions">
      ${next && !canStartNext() ? '<button class="btn ghost" id="moreBtn">Lire un sujet de plus aujourd\'hui</button>' : ''}
      ${installPrompt ? '<button class="btn" id="installBtn">Installer l\'appli</button>' : ''}
    </div>
    <h3>Sauvegarde</h3>
    <p class="note">La progression est enregistrée sur ce téléphone uniquement. Exportez-la de temps en temps : le fichier permet de la restaurer, et contient vos avis sur les sujets (utile pour que Claude prépare les suivants).</p>
    <div class="row-actions">
      <button class="btn ghost" id="exportBtn">Exporter ma progression</button>
      <button class="btn ghost" id="importBtn">Importer une sauvegarde</button>
    </div>
    <p class="note" style="margin-top:16px">Stock : ${remaining()} sujet${remaining() > 1 ? 's' : ''} non lu${remaining() > 1 ? 's' : ''}.</p>
    <div class="row-actions"><button class="btn ghost danger" id="resetBtn">Réinitialiser ma progression</button></div>`;
  $('#sheet').hidden = false; $('#sheetBackdrop').hidden = false;

  $('#sheetContent').querySelectorAll('.lib li[data-open="1"]').forEach(li => li.addEventListener('click', () => {
    closeSheet();
    document.getElementById('day-' + li.dataset.day)?.scrollIntoView({ behavior: 'smooth' });
  }));
  $('#moreBtn')?.addEventListener('click', () => {
    state.bonus[today()] = (state.bonus[today()] || 0) + 1; save(); closeSheet(); render();
  });
  $('#installBtn')?.addEventListener('click', () => { installPrompt.prompt(); installPrompt = null; closeSheet(); });
  $('#exportBtn').addEventListener('click', exportState);
  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#resetBtn').addEventListener('click', () => {
    if (confirm('Effacer toute votre progression (sujets lus, révisions, série, notes) ? Cette action est définitive.')) {
      state = freshState(); save(); closeSheet(); render();
    }
  });
}
function closeSheet() { $('#sheet').hidden = true; $('#sheetBackdrop').hidden = true; }

/* ---------- Démarrage ---------- */
async function start() {
  $('#menuBtn').addEventListener('click', openSheet);
  $('#sheetBackdrop').addEventListener('click', closeSheet);
  $('#importFile').addEventListener('change', e => { if (e.target.files[0]) importState(e.target.files[0]); e.target.value = ''; });
  // Si l'appli reste ouverte d'un jour à l'autre, on rafraîchit au retour.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && renderedOn !== today()) render();
  });
  save(); // enregistre tout de suite une éventuelle migration V1 → V2
  try { await loadIndex(); } catch (e) { INDEX = []; }
  await render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
