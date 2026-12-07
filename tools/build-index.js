// Régénère content/index.json à partir des fichiers content/days/day-XX.json
// et vérifie que chaque sujet respecte le format (voir CONTENT_GUIDE.md).
// Usage : node tools/build-index.js            (tous les sujets)
//         node tools/build-index.js 22 23      (affiche seulement les problèmes de ces sujets)
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'content', 'days');
const only = process.argv.slice(2).map(Number);
const files = fs.readdirSync(dir).filter(f => /^day-\d+\.json$/.test(f)).sort();

const CARD_TYPES = ['pretest', 'hook', 'text', 'figure', 'quote', 'image', 'chart', 'timeline', 'flow',
  'case', 'myth', 'debate', 'vocab', 'france', 'link', 'recall', 'takeaways'];
const VISUAL = ['image', 'chart', 'timeline', 'flow'];
const Q_TYPES = ['mcq', 'tf', 'order', 'estimate', 'open'];
const LEGACY_LAST = 21; // les sujets 1 à 21 datent de la V1 (format enrichi, plus souple)

const words = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const imgOk = (src, p) => {
  if (!src) return p('image sans "src"');
  const f = path.join(root, src);
  if (!fs.existsSync(f)) return p(`image introuvable sur le disque : ${src}`);
  const kb = fs.statSync(f).size / 1024;
  if (kb < 10 || kb > 400) p(`image ${src} : ${Math.round(kb)} Ko (attendu 10 à 400)`);
};

const days = [];
const problems = [];
for (const f of files) {
  let t;
  try { t = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); }
  catch (e) { problems.push(`${f}: JSON invalide (${e.message})`); continue; }

  const p = msg => { if (!only.length || only.includes(t.day)) problems.push(`${f}: ${msg}`); };
  const isNew = t.day > LEGACY_LAST;
  if (`day-${String(t.day).padStart(2, '0')}.json` !== f) p(`le champ "day" (${t.day}) ne correspond pas au nom du fichier`);
  for (const k of ['domain', 'title', 'subtitle', 'emoji']) if (!t[k]) p(`champ "${k}" manquant`);
  if (t.cover) { imgOk(t.cover, p); if (!t.coverCredit) p('"cover" sans "coverCredit"'); }

  // ---- Cartes
  const cards = t.cards || [];
  const n = type => cards.filter(c => c.type === type).length;
  const [minC, maxC] = isNew ? [16, 19] : [11, 20];
  if (cards.length < minC || cards.length > maxC) p(`${cards.length} cartes (attendu ${minC} à ${maxC})`);
  if (cards.at(-1)?.type !== 'takeaways' || cards.at(-1)?.items?.length !== 3) p('la dernière carte doit être "takeaways" avec 3 items');
  if (!n('france')) p('carte "france" manquante');
  const visuals = cards.filter(c => VISUAL.includes(c.type)).length;
  if (isNew) {
    if (cards[0]?.type !== 'pretest') p('la 1re carte doit être "pretest"');
    if (cards[1]?.type !== 'hook') p('la 2e carte doit être "hook"');
    if (visuals < 4) p(`${visuals} cartes visuelles (attendu ≥ 4)`);
    if (n('image') < 2) p(`${n('image')} image(s) (attendu ≥ 2)`);
    if (n('figure') < 2) p(`${n('figure')} figure(s) (attendu ≥ 2)`);
    for (const k of ['case', 'myth', 'vocab', 'recall']) if (n(k) !== 1) p(`il faut exactement 1 carte "${k}" (${n(k)})`);
  } else {
    if (visuals < 2) p(`${visuals} cartes visuelles (attendu ≥ 2 pour un sujet enrichi)`);
    if (n('image') < 1) p('au moins 1 image attendue');
  }
  cards.forEach((c, i) => {
    const at = `carte ${i + 1} (${c.type})`;
    if (!CARD_TYPES.includes(c.type)) return p(`${at}: type inconnu`);
    switch (c.type) {
      case 'pretest': if (c.choices?.length !== 4 || !(c.answer >= 0 && c.answer <= 3)) p(`${at}: 4 choix et "answer" 0–3 requis`); break;
      case 'figure': if (!c.value || !c.label) p(`${at}: value/label manquant`); break;
      case 'quote': if (!c.quote || !c.author) p(`${at}: citation sans auteur`); break;
      case 'image': imgOk(c.src, p); if (!c.alt || !c.credit || !/^https:\/\/commons\.wikimedia\.org\//.test(c.source || '')) p(`${at}: alt, credit et source Commons requis`); break;
      case 'chart':
        if (!['bar', 'line'].includes(c.kind)) p(`${at}: kind doit être bar ou line`);
        if (!(c.data?.length >= 3 && c.data.length <= 10) || c.data.some(d => typeof d.value !== 'number' || !d.label)) p(`${at}: 3 à 10 points {label, value numérique}`);
        if (!c.note) p(`${at}: "note" (source) manquante`); break;
      case 'timeline': if (!(c.items?.length >= 4 && c.items.length <= 7)) p(`${at}: 4 à 7 items`); break;
      case 'flow': if (!(c.steps?.length >= 3 && c.steps.length <= 6)) p(`${at}: 3 à 6 étapes`); break;
      case 'myth': if (!c.claim || !['Faux', 'Vrai', 'Nuancé'].includes(c.verdict) || !c.body) p(`${at}: claim, verdict (Faux/Vrai/Nuancé) et body requis`); break;
      case 'debate': if (!(c.positions?.length >= 2 && c.positions.length <= 3)) p(`${at}: 2 à 3 positions`); break;
      case 'vocab': if (!(c.items?.length >= 3 && c.items.length <= 5)) p(`${at}: 3 à 5 termes`); break;
      case 'link': if (!c.day || !files.includes(`day-${String(c.day).padStart(2, '0')}.json`)) p(`${at}: "day" doit viser un sujet existant`); break;
      case 'recall': if (!c.prompt) p(`${at}: prompt manquant`); break;
      case 'hook': case 'text': case 'france': case 'case': if (!c.body) p(`${at}: body vide`); break;
    }
  });

  // ---- Banque de questions
  const bank = t.bank || [];
  if (bank.length !== 15) p(`${bank.length} questions dans "bank" (attendu 15)`);
  const ids = new Set();
  const lv = [0, 0, 0, 0];
  const ty = {};
  bank.forEach((q, i) => {
    const at = `question ${q.id || i + 1}`;
    if (!q.id || ids.has(q.id)) p(`${at}: id manquant ou en double`); ids.add(q.id);
    if (![1, 2, 3].includes(q.level)) p(`${at}: level 1, 2 ou 3`); else lv[q.level]++;
    if (!Q_TYPES.includes(q.type)) return p(`${at}: type inconnu "${q.type}"`);
    ty[q.type] = (ty[q.type] || 0) + 1;
    if (!q.q || !q.explain) p(`${at}: "q" et "explain" requis`);
    switch (q.type) {
      case 'mcq': {
        if (q.choices?.length !== 4 || !(q.answer >= 0 && q.answer <= 3)) { p(`${at}: 4 choix et answer 0–3`); break; }
        const len = q.choices.map(c => c.length);
        const others = len.filter((_, j) => j !== q.answer);
        if (len[q.answer] > Math.max(...others) * 1.3 && len[q.answer] - Math.max(...others) > 15) p(`${at}: la bonne réponse est nettement la plus longue (biais à corriger)`);
        break;
      }
      case 'tf': if (typeof q.answer !== 'boolean') p(`${at}: answer doit être true/false`); break;
      case 'order': if (!(q.items?.length >= 3 && q.items.length <= 5)) p(`${at}: 3 à 5 items`); break;
      case 'estimate':
        if ([q.answer, q.min, q.max, q.step, q.tolerance].some(v => typeof v !== 'number')) { p(`${at}: answer/min/max/step/tolerance numériques`); break; }
        if (q.answer < q.min || q.answer > q.max) p(`${at}: answer hors de [min, max]`); break;
      case 'open': if (!q.answer) p(`${at}: réponse modèle manquante`); break;
    }
  });
  if (bank.length === 15) {
    if (lv[1] !== 5 || lv[2] !== 6 || lv[3] !== 4) p(`niveaux ${lv[1]}/${lv[2]}/${lv[3]} (attendu 5/6/4)`);
    const need = { mcq: 6, tf: 2, order: 1, estimate: 1, open: 2 };
    for (const [k, v] of Object.entries(need)) if ((ty[k] || 0) < v) p(`${ty[k] || 0} question(s) "${k}" (attendu ≥ ${v})`);
    const tfs = bank.filter(q => q.type === 'tf');
    if (tfs.length && tfs.filter(q => q.answer === false).length < tfs.length / 2) p('au moins la moitié des "tf" doivent être fausses');
  }

  // ---- Sources
  if (!(t.sources?.length >= (isNew ? 4 : 3))) p('pas assez de sources');
  (t.sources || []).forEach((s, i) => { if (!/^https?:\/\//.test(s.url || '')) p(`source ${i + 1}: URL invalide`); });

  const minutes = Math.round((cards.reduce((a, c) => a + words(c.body) + words(c.caption) + words(c.quote) + words(c.claim)
    + (c.items || []).map(x => words(typeof x === 'string' ? x : (x.label || '') + ' ' + (x.def || '') + ' ' + (x.term || ''))).reduce((s, v) => s + v, 0)
    + (c.steps || []).map(x => words(x.label + ' ' + x.detail)).reduce((s, v) => s + v, 0)
    + (c.positions || []).map(x => words(x.arg)).reduce((s, v) => s + v, 0), 0) / 200) // lecture
    + 6 * 0.8                                                  // quiz du jour
    + (cards.some(c => c.type === 'recall') ? 2 : 0)           // résumé « À vous »
    + cards.filter(c => c.type === 'image' || c.type === 'pretest').length * 0.4);

  days.push({ day: t.day, domain: t.domain, title: t.title, subtitle: t.subtitle, emoji: t.emoji, minutes });
}

days.sort((a, b) => a.day - b.day);
fs.writeFileSync(path.join(root, 'content', 'index.json'),
  JSON.stringify({ generated: new Date().toISOString(), count: days.length, days }, null, 2) + '\n');

console.log(`${days.length} sujets indexés.`);
if (problems.length) { console.log(`\n${problems.length} problème(s) :\n- ` + problems.join('\n- ')); process.exitCode = 1; }
else console.log('Aucun problème.');
