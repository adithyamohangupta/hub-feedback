// What the numbers mean for today: the daily highlight, three good conversations and the shift briefing. Fixed rules, no AI service.
import { KPI, TIPS, judge, val, show, longDate } from './messages.js';
import { stats } from './assistant.js';
const low = id => KPI[id].en.toLowerCase(), goal = (id, T) => (id === 'rissue' ? '' : 'under ') + show(id, T[id]), tip = id => TIPS.en[id === 'rissue' ? 'care' : id], pts = n => `${Math.abs(n)} ${Math.abs(n) === 1 ? 'point' : 'points'}`;
export const score = bars => { const a = bars.reduce((n, x) => n + x.met, 0), b = bars.reduce((n, x) => n + x.all, 0); return b ? Math.round(a / b * 100) : 0; };
// one day in numbers for the whole hub, without names
export const dayOf = (run, T) => { const b = stats(run, T); return { date: run.date, score: score(b), worked: run.messages.length, k: Object.fromEntries(b.map(x => [x.id, x.pct])) }; };
export const before = (history, date) => (history || []).filter(d => d.date < date).pop() || null;
// 0 is far from the target, .5 is the target, 1 is the best possible
export function place(id, raw, T) { const v = val(raw); if (!isFinite(v)) return null; if (id === 'rissue') return v <= T[id] ? .78 : Math.max(0, .42 - v / 24); return Math.max(0, Math.min(1, 1 - v / T[id] / 2)); }
const near = (m, id, T) => id !== 'rissue' && val(m.data.k[id]) <= T[id] * 1.15;

export function highlight(run, T, history) {
  const b = stats(run, T).filter(x => x.id !== 'rissue'), w = b[0]; if (!w) return null;
  if (w.pct === 100) return { id: w.id, title: 'Every target met by everyone', text: 'A rare day. Say thank you at the start of the shift.' };
  const close = run.messages.filter(m => judge(m.data, T).missed.includes(w.id) && near(m, w.id, T)).length, last = before(history, run.date), was = last && last.k[w.id], up = was == null ? null : w.pct - was;
  return { id: w.id, title: `${KPI[w.id].en} is today's biggest chance`, text: `${w.met} of ${w.all} met it${close ? `, and ${close} more ${close === 1 ? 'was' : 'were'} very close` : ''}.${up ? ` That is ${pts(up)} ${up > 0 ? 'better' : 'lower'} than the day before.` : ''} ${tip(w.id)}` };
}
// praise, almost there, and a listening ear: never a ranking
export function talks(run, T) {
  const L = run.messages.filter(m => m.name && m.state !== 'held' && m.state !== 'skip').map(m => ({ m, j: judge(m.data, T) })).filter(x => x.j.met.length + x.j.missed.length), used = new Set(), out = [];
  const add = (kind, x, why, say) => { if (x) { used.add(x.m.id); out.push({ kind, m: x.m, why, say }); } }, first = x => x.m.name.split(/\s+/)[0];
  const star = L.filter(x => !x.j.missed.length).sort((a, b) => b.j.met.length - a.j.met.length || val(b.m.data.orders) - val(a.m.data.orders))[0];
  if (star) add('Say thank you', star, `Met all ${star.j.met.length} targets with ${star.m.data.orders} orders.`, `${first(star)}, everything on target. What helped you most?`);
  const gap = (x, id) => val(x.m.data.k[id]) / T[id], almost = L.filter(x => !used.has(x.m.id) && x.j.missed.length && x.j.missed.length < 3 && x.j.focus && near(x.m, x.j.focus, T)).sort((a, b) => a.j.missed.length - b.j.missed.length || gap(a, a.j.focus) - gap(b, b.j.focus))[0];
  if (almost) { const f = almost.j.focus; add('Almost there', almost, `${KPI[f].en}: ${show(f, almost.m.data.k[f])}, target ${goal(f, T)}.`, `You are very close on ${low(f)}. ${tip(f)}`); }
  const help = L.filter(x => !used.has(x.m.id) && x.j.missed.length > 1).sort((a, b) => b.j.missed.length - a.j.missed.length)[0];
  if (help) add('Listen first', help, `${help.j.missed.length} targets not met. One day is only a snapshot.`, `${first(help)}, how was the shift? Did anything slow you down?`);
  return out;
}
// the shift briefing never shows a name, and skips a KPI with fewer than three people
export function slides(run, T, history) {
  const b = stats(run, T).filter(x => x.all > 2), best = [...b].reverse()[0], worst = b.find(x => x.pct < 100 && x !== best), days = (history || []).filter(d => d.date <= run.date).slice(-10), out = [];
  out.push({ kind: 'hello', small: longDate(run.date, 'en'), big: 'Thank you, team', text: `${run.messages.length} of you made this day work.` });
  if (best) out.push({ kind: 'dots', good: true, small: 'This went best', big: KPI[best.id].en, text: `${best.met} of ${best.all} met the target, ${goal(best.id, T)}.`, met: best.met, all: best.all });
  if (worst) { out.push({ kind: 'dots', small: 'Our focus today', big: KPI[worst.id].en, text: `${worst.met} of ${worst.all} met the target, ${goal(worst.id, T)}.`, met: worst.met, all: worst.all }); out.push({ kind: 'tip', small: 'How we get there', big: tip(worst.id) }); }
  if (days.length > 1) out.push({ kind: 'line', small: 'Targets met, all together', big: `${days[days.length - 1].score}%`, text: `${days.length} working days`, days });
  out.push({ kind: 'end', small: 'Questions? Ideas?', big: 'Have a good shift', text: 'Tell us what would make your work easier.' });
  return out;
}
