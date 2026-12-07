// Vérifie que les liens des sources répondent.
// Usage : node tools/check-urls.js 22 23 24   (sans argument : tous les sujets)
// 403/429 = site qui bloque les robots (souvent normal) ; 404 ou erreur réseau = lien à corriger.
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'content', 'days');
const only = process.argv.slice(2).map(Number);

(async () => {
  const jobs = [];
  for (const f of fs.readdirSync(dir).filter(f => /^day-\d+\.json$/.test(f)).sort()) {
    const t = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (only.length && !only.includes(t.day)) continue;
    const urls = [...(t.sources || []), ...(t.further || [])].map(s => s.url)
      .concat((t.cards || []).filter(c => c.type === 'image').map(c => c.source)).filter(Boolean);
    for (const u of urls) jobs.push([f, u]);
  }
  const res = await Promise.all(jobs.map(async ([f, u]) => {
    try {
      const r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0' } });
      return [f, u, r.status];
    } catch (e) { return [f, u, 'ERR ' + (e.cause?.code || e.name)]; }
  }));
  console.log(`${res.length} liens testés.`);
  const bad = res.filter(r => r[2] !== 200);
  bad.forEach(r => console.log(r.join('  ')));
  if (!bad.length) console.log('Tous répondent.');
})();
