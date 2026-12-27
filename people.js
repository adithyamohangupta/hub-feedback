// Turns any list with people into a team: pasted text, CSV or Excel, columns in any order, with or without a header.
const SID = /\b[UW][A-Z0-9]{7,14}\b/g, clean = s => String(s == null ? '' : s).replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim();
export const slackIds = s => (String(s || '').toUpperCase().match(SID) || []).filter(x => /\d/.test(x));
// the same person, whatever the order, accents or capitals
export const sameName = s => clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^\p{L}\d]+/u).filter(Boolean).sort().join(' ');

function cells(text) {
  const first = text.split(/\r?\n/, 1)[0], sep = ['\t', ';', '|', ','].find(c => first.includes(c)) || ['\t', ';', '|', ','].find(c => text.includes(c)), rows = [[]]; let c = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const x = text[i];
    if (q) { if (x === '"' && text[i + 1] === '"') { c += '"'; i++; } else if (x === '"') q = false; else c += x; }
    else if (x === '"' && !clean(c)) { q = true; c = ''; } else if (x === sep) { rows[rows.length - 1].push(clean(c)); c = ''; }
    else if (x === '\n') { rows[rows.length - 1].push(clean(c)); c = ''; rows.push([]); } else if (x !== '\r') c += x;
  }
  rows[rows.length - 1].push(clean(c)); return rows.filter(r => r.some(Boolean));
}
const HEAD = { first: /^(first|given) ?name$|^vorname$/i, last: /^(last|sur|family) ?name$|^nachname$/i, name: /^(full ?name|name|employee( name)?|mitarbeiter(name)?|person)$/i, id: /^(badge( ?(number|no\.?|id))?|id|employee ?(id|number)|personalnummer|staff ?id)$/i, slack: /slack|^user ?id$|^member ?id$/i, status: /^status$/i };
const flip = n => /^[^,]+,\s*[^,]+$/.test(n) ? n.split(',').reverse().map(clean).join(' ') : n;
const NOT_NAME = /^(ops|rider|riders|picker|driver|onboarding rider|ops associate|shift lead|yes|no|active|member|name|badge|id|role|and)$|^[a-z]{2}_[a-z0-9_]+$|@|^https?:|^\W*$/i;

/** @returns {{people: {id, name, sid}[], slack: {name, sid}[], noId: number, twice: string[]}} slack: accounts without an ID, to be matched by full name; noId: rows with a name but no ID */
export function readList(text) {
  const rows = cells(String(text)), out = { people: [], slack: [], noId: 0, twice: [] }; if (!rows.length) return out;
  // the header can stand below a title line
  let col = {}, top = 0, head = false;
  for (let n = 0; n < Math.min(5, rows.length) && !head; n++) { col = {}; if (rows[n].length > 1) rows[n].forEach((h, i) => { for (const k in HEAD) if (col[k] == null && HEAD[k].test(h)) { col[k] = i; break; } }); head = (col.name != null || col.first != null || col.last != null) && Object.keys(col).length > 1; top = n + 1; }
  for (const r of head ? rows.slice(top) : rows) {
    if (col.status != null && head && /deactivat|bot/i.test(r[col.status] || '')) continue;
    const all = r.join(' '), sid = [...new Set(slackIds(head && col.slack != null ? r[col.slack] : all))].join(' ');
    let id = head && col.id != null ? (r[col.id].match(/^\d{4,12}$/) || [])[0] : (all.match(/(?<![\w.])\d{4,12}(?![\w.])/) || [])[0], name = '';
    if (head) name = col.name != null ? flip(r[col.name] || '') : clean([r[col.first], r[col.last]].filter(Boolean).join(' '));
    else name = r.map(c => flip(clean(c.replace(SID, m => /\d/.test(m) ? '' : m).replace(id || '\0', '').replace(/\S+@\S+/g, '').replace(/^[\s.:–-]+|[\s.:–-]+$/g, '')))).filter(c => c && !NOT_NAME.test(c) && /\p{L}/u.test(c)).slice(0, r.length > 2 ? 2 : 1).join(' ');
    name = name.slice(0, 80); if (!name) continue;
    if (id) out.people.push({ id, name, sid }); else if (sid) out.slack.push({ name, sid }); else if (head) out.noId++;
  }
  // one ID with two different names: nobody can tell which is right, so neither is used
  const names = {}; for (const p of out.people) (names[p.id] = names[p.id] || new Set()).add(sameName(p.name));
  out.twice = Object.keys(names).filter(id => names[id].size > 1); out.people = out.people.filter(p => !out.twice.includes(p.id));
  return out;
}

/** Adds a list to the team. A Slack account without an ID counts only when exactly one full name fits. */
export function addList(team, list) {
  const T = team.map(p => ({ ...p })); let names = 0, slack = 0;
  for (const p of list.people) { let t = T.find(x => x.id === p.id); if (!t) T.push(t = { id: p.id, name: '', sid: '' }); if (t.name !== p.name) { t.name = p.name; names++; } if (p.sid && t.sid !== p.sid) { t.sid = p.sid; slack++; } }
  const count = (l, n) => l.filter(x => sameName(x.name) === n).length;
  for (const s of list.slack) { const n = sameName(s.name); if (n && count(T, n) === 1 && count(list.slack, n) === 1) { const t = T.find(x => sameName(x.name) === n); if (t.sid !== s.sid) { t.sid = s.sid; slack++; } } }
  return { team: T, names, slack };
}

// first sheet of an Excel file as tab-separated text
export async function excelText(buffer) {
  const d = new DataView(buffer), b = new Uint8Array(buffer), T = new TextDecoder(), files = {}; let e = b.length - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('not a zip');
  for (let n = d.getUint16(e + 10, true), p = d.getUint32(e + 16, true); n--;) { const l = d.getUint16(p + 28, true); files[T.decode(b.subarray(p + 46, p + 46 + l))] = [d.getUint16(p + 10, true), d.getUint32(p + 20, true), d.getUint32(p + 42, true)]; p += 46 + l + d.getUint16(p + 30, true) + d.getUint16(p + 32, true); }
  const open = async n => { const f = files[n]; if (!f) return null; const [how, size, at] = f, s = at + 30 + d.getUint16(at + 26, true) + d.getUint16(at + 28, true), raw = b.slice(s, s + size); return new DOMParser().parseFromString(how ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : T.decode(raw), 'text/xml'); };
  const tags = (x, t) => [...x.getElementsByTagNameNS('*', t)], words = x => tags(x, 't').map(t => t.textContent).join(''), strings = await open('xl/sharedStrings.xml'), S = strings ? tags(strings, 'si').map(words) : [];
  const sheet = await open(Object.keys(files).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => a.length - b.length || (a < b ? -1 : 1))[0]);
  return tags(sheet, 'row').map(r => { const o = []; tags(r, 'c').forEach((c, i) => { const v = tags(c, 'v')[0], ref = (c.getAttribute('r') || '').replace(/\d/g, ''), at = ref ? [...ref].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1 : i; o[at] = c.getAttribute('t') === 's' ? S[+v.textContent] : c.getAttribute('t') === 'inlineStr' ? words(c) : v ? /^\d[\d.]*(E\+?\d+)?$/i.test(v.textContent) && c.getAttribute('t') !== 'str' ? String(+v.textContent) : v.textContent : ''; }); return Array.from(o, x => clean(x).replace(/\t/g, ' ')).join('\t'); }).join('\n');
}

// text of a CSV file, also when Excel saved it in the older Windows encoding
export function fileText(buffer) { try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); } catch (e) { return new TextDecoder('windows-1252').decode(buffer); } }

/** The employee list to fill in, as an Excel file. IDs from the cockpits are already there. */
export function employeeList(team) {
  const x = s => String(s || '').replace(/[\u0000-\u001f]/g, ' ').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cell = (at, v, s) => v ? /^[1-9]\d{0,14}$/.test(v) ? `<c r="${at}" s="${s}"><v>${v}</v></c>` : `<c r="${at}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>` : `<c r="${at}" s="${s}"/>`;
  const people = [...team].sort((a, b) => (a.role || 'z').localeCompare(b.role || 'z') || a.id.localeCompare(b.id, 'en', { numeric: true })), rows = [['Employee ID', 'Employee name', 'Slack member ID (optional)', 'Role'], ...people.map(p => [p.id, p.name, p.sid, p.role === 'ops' ? 'Ops associate' : p.role === 'rider' ? 'Rider' : '']), ...Array.from({ length: people.length ? 5 : 40 }, () => ['', '', '', ''])];
  const sheet = `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="16" customWidth="1"/><col min="2" max="3" width="32" customWidth="1"/><col min="4" max="4" width="18" customWidth="1"/></cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, n) => cell('ABCD'[n] + (i + 1), v, i ? n === 1 ? 2 : 0 : 1)).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', pack = 'http://schemas.openxmlformats.org/package/2006/', type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  return zip({
    '[Content_Types].xml': `<Types xmlns="${pack}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}styles+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${pack}relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Employees" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${pack}relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF451A3D"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDE7F0"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf xfId="0" fillId="3" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/worksheets/sheet1.xml': sheet
  });
}
function zip(files) {
  const E = new TextEncoder(), out = [], list = []; let at = 0;
  const crc = b => { let c = -1; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
  const pack = (n, f) => { const b = new Uint8Array(n), d = new DataView(b.buffer); f.forEach(([p, v, w]) => w === 4 ? d.setUint32(p, v, true) : d.setUint16(p, v, true)); return b; };
  for (const [name, text] of Object.entries(files)) {
    const n = E.encode(name), b = E.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + text), c = crc(b), l = b.length;
    out.push(pack(30, [[0, 0x04034b50, 4], [4, 20], [6, 0x800], [12, 0x21], [14, c, 4], [18, l, 4], [22, l, 4], [26, n.length]]), n, b);
    list.push(pack(46, [[0, 0x02014b50, 4], [4, 20], [6, 20], [8, 0x800], [14, 0x21], [16, c, 4], [20, l, 4], [24, l, 4], [28, n.length], [42, at, 4]]), n); at += 30 + n.length + l;
  }
  const size = list.reduce((a, b) => a + b.length, 0), n = Object.keys(files).length;
  return new Blob([...out, ...list, pack(22, [[0, 0x06054b50, 4], [8, n], [10, n], [12, size, 4], [16, at, 4]])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
