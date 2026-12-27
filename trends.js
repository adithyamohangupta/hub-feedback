// Week, month and year of the whole hub. Never a single person.
const DAY = 864e5, at = iso => Date.parse(iso + 'T12:00:00Z'), iso = t => new Date(t).toISOString().slice(0, 10);
const say = (t, o) => new Date(t).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
const monday = t => t - (new Date(t).getUTCDay() + 6) % 7 * DAY;
const mean = a => a.length ? a.reduce((n, x) => n + x, 0) / a.length : null;
export const RANGE = { week: 'Week', month: 'Month', year: 'Year' };

/** Groups days into the bars of one view: a week in days, a month in weeks, a year in months. days: {date, v: {kpi: number}}[] */
export function groups(days, range, end) {
  if (!days.length) return []; const last = at(end || days[days.length - 1].date), out = [], put = (key, label, long, d) => { let g = out.find(x => x.key === key); if (!g) out.push(g = { key, label, long, days: [] }); g.days.push(d); };
  const from = range === 'week' ? last - 6 * DAY : range === 'month' ? monday(last) - 28 * DAY : Date.UTC(new Date(last).getUTCFullYear(), new Date(last).getUTCMonth() - 11, 1);
  for (const d of days) {
    const t = at(d.date); if (t < from || t > last) continue;
    if (range === 'week') put(d.date, say(t, { weekday: 'short' }), say(t, { weekday: 'long', day: 'numeric', month: 'long' }), d);
    else if (range === 'month') { const m = monday(t); put(iso(m), say(m, { day: 'numeric', month: 'short' }), `Week of ${say(m, { day: 'numeric', month: 'long' })}`, d); }
    else put(d.date.slice(0, 7), say(t, { month: 'short' }), say(t, { month: 'long', year: 'numeric' }), d);
  }
  return out;
}
const round = (v, digits) => v == null ? null : +v.toFixed(digits);

/** One KPI in one view: a value for each bar, and the change between two spans that each hold enough days. low: smaller is better */
export function series(days, range, id, { digits = 1, low = true, end } = {}) {
  const have = days.filter(d => d.v[id] != null), avg = D => round(mean(D.map(d => d.v[id])), digits), bars = groups(have, range, end || (days.length ? days[days.length - 1].date : '')).map(g => ({ key: g.key, label: g.label, long: g.long, n: g.days.length, v: avg(g.days) }));
  let a = null, b = null, than = '', now = '';
  if (range === 'week' && bars.length) { // seven days against the seven before
    const last = at(end || days[days.length - 1].date), cur = have.filter(d => at(d.date) > last - 7 * DAY && at(d.date) <= last), old = have.filter(d => at(d.date) > last - 14 * DAY && at(d.date) <= last - 7 * DAY);
    if (cur.length > 2 && old.length > 2) { a = avg(old); b = avg(cur); than = 'the week before'; now = 'The last seven days'; }
  } else { const full = bars.filter(x => x.n >= (range === 'year' ? 6 : 3)); if (full.length > 1) { a = full[0].v; b = full[full.length - 1].v; than = range === 'year' ? full[0].long : full[0].long.replace('Week', 'the week'); now = full.length > 1 ? full[full.length - 1].long : ''; } }
  const diff = a == null ? null : round(b - a, digits);
  return { id, bars, avg: avg(have.filter(d => bars.length && groups([d], range, end || days[days.length - 1].date).length)), from: a, to: b, diff, than, now, good: !diff || Math.abs(diff) < a * .03 ? null : low ? diff < 0 : diff > 0 };
}

/** The day table of the hub's "KPI Cockpit" PDF. Only these six columns are read; money columns are skipped. */
export function parseHub(items) {
  const head = items.find(i => i.s === 'Business Overview'); if (!head) return null;
  const all = items.map(i => i.s).join(' '), code = (all.match(/Hub Code is ([a-z]{2}_[a-z0-9_]+)(?=\s|$)/) || [])[1];
  if (!code) return { error: 'This KPI Cockpit covers more than one hub. Please export it for your hub only.' };
  if (!/Date Granularity is Day\b/.test(all)) return { error: 'This KPI Cockpit does not show single days. Please export it with "Day".' };
  const day = i => i.x < .06 && /^\d{4}-\d\d-\d\d$/.test(i.s), stop = Math.min(...items.filter(i => i.y > head.y && /^(Area Manager KPI|Hub KPI)$/.test(i.s)).map(i => i.y), Infinity), dates = items.filter(i => day(i) && i.y > head.y && i.y < stop);
  if (!dates.length) return { error: 'No days were found in this KPI Cockpit.' };
  const top = Math.min(...dates.map(i => i.y)), H = items.filter(i => i.y > head.y + 2 && i.y < top - 2), col = {}, lefts = H.map(i => i.x);
  for (const [k, word] of Object.entries({ orders: '# Orders', issue: 'Issues', pick: 'Picking', react: 'Reaction', prep: 'Trip', cust: 'Customer' })) { const h = H.filter(i => i.s === word); if (h.length !== 1) return { error: 'The day table in this KPI Cockpit looks different, so nothing was read.' }; col[k] = [h[0].x, Math.min(1, ...lefts.filter(x => x > h[0].x + .02))]; }
  const days = [...new Map(dates.map(d => { const row = items.filter(i => Math.abs(i.y - d.y) < 2.5), v = {}; for (const k in col) { const c = row.filter(i => i.x >= col[k][0] && i.x < col[k][1]), t = c.length === 1 ? c[0].s.replace(/,/g, '') : ''; v[k] = /^\d+(\.\d+)?%?$/.test(t) && t.endsWith('%') === (k === 'issue') ? parseFloat(t) : null; } return [d.s, { date: d.s, v }]; })).values()].filter(d => d.v.orders > 0);
  return { code, days: days.sort((a, b) => a.date < b.date ? -1 : 1) };
}
