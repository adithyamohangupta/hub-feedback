// Made-up hubs with made-up people and made-up numbers. The same hub always gets the same data.
const NAMES = 'Lena,Omar,Mia,Jonas,Aylin,Tariq,Emma,Luca,Noor,Felix,Sara,Emre,Hanna,Ravi,Paul,Ines,Kofi,Marta,Leon,Priya,Finn,Zeynep,Tom,Amira,Nils,Chen,Clara,Yusuf,Ida,Mateo,Greta,Samir,Eva,Bilal,Lotte,Diego,Nina,Arjun,Max,Fatima,Ben,Olga,Karim,Julia,Anton,Mei,Elif,Oskar,Lina,David'.split(',');
function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const isoLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function lastWorkday() { const d = new Date(); do d.setDate(d.getDate() - 1); while (d.getDay() === 0); return isoLocal(d); }
const DEMO_DATE = lastWorkday();
const cache = {};
function demoHub(n) {
  if (cache[n]) return cache[n];
  const r = rng(n * 7919), team = n === 1 ? 20 : n === 2 ? 100 : n === 42 ? 46 : 20 + Math.floor(r() * 81);
  const status = n === 42 || n === 2 ? 'wait' : r() < .85 ? 'done' : r() < .7 ? 'wait' : 'none';
  const worked = Math.round(team * (.45 + r() * .15)), skill = .82 + r() * .3, people = [], names = {};
  const f = (a, b, d = 1) => (a + r() * (b - a)).toFixed(d);
  for (let i = 0; i < worked; i++) {
    const badge = String(90000000 + n * 1000 + i + 1), rider = i >= worked * .4, q = skill * (.85 + r() * .35), p = { badge, role: rider ? 'rider' : 'ops', k: {} };
    names[badge] = NAMES[(n * 13 + i) % 50] + (i >= 50 ? ' ' + 'ABCDEFGH'[i % 8] + '.' : '');
    p.orders = String(Math.round(rider ? 10 + r() * 24 : 14 + r() * 50));
    if (rider) p.k = { prep: (q * (.6 + r() * .65)).toFixed(1), cust: (q * (2.2 + r() * 1.3)).toFixed(1), rissue: r() < .72 ? '0.0%' : f(2, 9) + '%', diff: f(-8, 2).replace('-0.0', '0.0'), ride: f(5, 10) };
    else {
      const bad = r() < .35 ? 1 + Math.floor(r() * 2) : 0;
      p.k = { pick: (q * (7.5 + r() * 3)).toFixed(1), pack: (q * (9.3 + r() * 3.5)).toFixed(1), react: (q * (21.5 + r() * 11)).toFixed(1), missed: (r() < .7 ? r() * .9 : 1 + r() * 2).toFixed(2) + '%', issue: bad ? (bad / p.orders * 100).toFixed(1) + '%' : '0.0%', count: String(bad), ask: String(Math.floor(r() * 36)) };
    }
    people.push(p);
  }
  for (let i = worked; i < team; i++) names[90000000 + n * 1000 + i + 1] = NAMES[(n * 13 + i) % 50] + (i >= 50 ? ' ' + 'ABCDEFGH'[i % 8] + '.' : '');
  if (status !== 'done' && worked > 6) { // things a manager really meets
    delete names[people[2].badge];
    people[4].k.react = '500.0';
    people[worked - 2].k.diff = null;
  }
  return cache[n] = { n, title: 'Hub ' + String(n).padStart(3, '0'), team, status, date: DEMO_DATE, people, names, problems: [], checks: [] };
}
// the weeks before, so the example shows how progress looks
function demoDays(today, n = 290) {
  const r = rng(4711), out = [], d = new Date(today.date + 'T12:00:00');
  for (let i = 1; out.length < n; i++) { d.setDate(d.getDate() - 1); if (!d.getDay()) continue; const drop = v => Math.max(5, Math.min(100, Math.round(v - 24 * (1 - Math.exp(-out.length / 40)) - 3 + (r() - .5) * 13))); out.push({ date: isoLocal(d), worked: 22 + Math.floor(r() * 9), score: drop(today.score + 4), k: Object.fromEntries(Object.entries(today.k).map(([k, v]) => [k, drop(v + 2)])) }); }
  return out.reverse();
}
let year = null;
function demoHubDays() {
  if (year) return year; const r = rng(815), out = [], d = new Date(DEMO_DATE + 'T12:00:00');
  for (let i = 0; out.length < 290; i++) { const wd = d.getDay(); if (wd) { const a = Math.min(1, out.length / 260), w = x => x * (1 + (r() - .5) * .14); out.push({ date: isoLocal(d), v: { orders: Math.round((wd === 6 ? 300 : 205) * (1 - a * .2) * (1 + (r() - .5) * .16)), pick: +w(8.8 + a * 2.6).toFixed(1), react: +w(26 + a * 9).toFixed(1), prep: +w(.9 + a * .7).toFixed(1), cust: +w(3.1 - a * .5).toFixed(1), issue: +(r() < .3 ? 0 : r() * (1.2 + a * 1.8)).toFixed(1) } }); } d.setDate(d.getDate() - 1); }
  return year = out.reverse();
}
export { demoHub, demoDays, demoHubDays, DEMO_DATE };
