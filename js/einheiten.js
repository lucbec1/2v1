// Reiter „Einheiten“ (Anforderungen v2, Abschnitt 8): Einheit auf Vorrat planen. Rahmen → vier Blöcke → Formen wählen oder bauen. Export als PDF.
import { getCtx, esc, toast, saveFile } from './ctx.js';
import { icon } from './icons.js';
import { extraIcon, teilKachel } from './piktos.js';
import { subscribe } from './db.js';
import { diagramSVG, hasDiagram } from './pitchdraw.js';
import { GOALS, METH, TF_PARTS, partName } from './konst.js';
import { BLOCKS, newUnit, unitMin, blockMin, unitCount, addToBlock, moveItem, pickScore } from './einheit-logik.js';
import { statusOf } from './bibliothek.js';
import { loadOf } from './formdaten.js';
import { unitPdf, dateiname } from './export.js';
import { heute, istGelaufen, rueckblickOffen, rueckblickFertig, setzeBewertung, wendeRueckblickAn } from './rueckblick.js';

let root = null, UNITS = [], DRILLS = [], REIHEN = [], U = null, PICK = null, saveT = null, armed = false, busy = false;
const drillOf = (id) => DRILLS.find((d) => d.id === id);
const goalName = (id) => (GOALS.find((g) => g[0] === id) || [, ''])[1];
const partPath = (id) => (TF_PARTS.find((p) => p.id === id) || {}).path || '';
const bars = (id) => `<span class="load">${[1, 2, 3].map((k) => `<i class="${k <= ({ gering: 1, mittel: 2, hoch: 3 }[id] || 0) ? 'on' : ''}"></i>`).join('')}</span>`;
const pic = (d) => (d && hasDiagram(d) ? diagramSVG(d.diagram, 'dg-mini') : '<span class="noimg"></span>');
const loadId = (d) => (loadOf(d) || {}).id || null;
const DAUMEN = '<path d="M7 11v9H4v-9zM7 11l4-7c1.5 0 2.5 1 2.2 2.6L12.6 10H19a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7"/>';
const deDatum = (iso) => { if (!iso) return ''; const d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }); };

/* ---------- Speichern ---------- */
function persist(now) {
  if (!U) return;
  clearTimeout(saveT);
  const run = async () => {
    const { db } = await getCtx(); if (!db || !U) return;
    const { ...doc } = U; doc.updatedAt = Date.now();
    try { await db.collection('einheiten').doc(U.id).set(doc); } catch (e) { toast('Speichern hat nicht geklappt'); }
  };
  if (now) return run();
  saveT = setTimeout(run, 700);
}

/* ---------- Liste ---------- */
function listHtml() {
  const list = [...UNITS].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const offen = UNITS.filter(rueckblickOffen).length;
  return `<div class="head"><h1>Einheiten</h1>${offen ? `<span class="tag r" data-tipkey="rueckblick">${offen} Rückblick offen</span>` : ''}<div class="acts" style="margin:0"><button type="button" class="go narrow" data-e="neu">+ Neue Einheit</button></div></div>
    ${list.length ? `<div class="ugrid">${list.map(cardHtml).join('')}</div>` : '<div class="empty">Noch keine Einheit. Rahmen festlegen, vier Blöcke füllen, als PDF weitergeben.</div>'}`;
}
function cardHtml(u) {
  const m = unitMin(u, drillOf), n = unitCount(u);
  const thumbs = BLOCKS.map((b, i) => { const it = ((u.blocks || [])[i] || { items: [] }).items.find((x) => drillOf(x.drillId)); return `<span class="uth2" title="${esc(b.name)}">${it ? pic(drillOf(it.drillId)) : ''}</span>`; }).join('');
  return `<button type="button" class="ucard" data-e-open="${esc(u.id)}"><div class="ud"><b>${esc(u.titel || goalName(u.wozu) || 'Einheit')}</b>${istGelaufen(u) ? `<i data-tipkey="gelaufen">${esc(deDatum(u.gelaufenAm))}</i>` : ''}${rueckblickOffen(u) ? '<i class="rb-offen" data-tipkey="rueckblick">Rückblick offen</i>' : rueckblickFertig(u) ? '<i data-tipkey="rueckblick">Rückblick fertig</i>' : ''}</div>
    <span class="ut">${esc(goalName(u.wozu))}</span>
    <span class="um"><span class="th">${icon('<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.8.3 5 2.6 5 5.8"/>', 16)} ${u.spieler} + ${u.tw}</span><span>${m}′ von ${u.dauer}′</span><span>${n} ${n === 1 ? 'Form' : 'Formen'}</span></span>
    <div class="ubar"><i style="width:${Math.min(100, Math.round((m / Math.max(1, u.dauer)) * 100))}%"></i></div><div class="uthumbs">${thumbs}</div></button>`;
}

/* ---------- Editor ---------- */
function stepHtml(label, key, val, d) { return `<div class="step"><span class="nm">${label}</span><button type="button" data-e-inc="${key}:${-d}" aria-label="weniger">−</button><span class="n">${val}${key === 'dauer' ? '′' : ''}</span><button type="button" data-e-inc="${key}:${d}" aria-label="mehr">+</button></div>`; }
function editorHtml() {
  const u = U, m = unitMin(u, drillOf);
  return `<div class="head"><button type="button" class="ghost" data-e="back">← Einheiten</button>
    <div class="acts" style="margin:0"><button type="button" class="ghost" data-e="pdf" ${unitCount(u) && !busy ? '' : 'disabled'}>${busy ? 'Erstelle PDF …' : 'Als PDF'}</button><button type="button" class="ghost ibtn" data-e="dup" aria-label="Duplizieren" title="Duplizieren">${extraIcon('kopie', 20)}</button>${armed ? '<button type="button" class="ghost ibtn armed" data-e="del" aria-label="Wirklich löschen?" title="Wirklich löschen? Nochmal klicken zum Bestätigen">' + extraIcon('loeschen', 20) + '<span>Wirklich?</span></button>' : `<button type="button" class="ghost ibtn" data-e="del" aria-label="Löschen" title="Löschen">${extraIcon('loeschen', 20)}</button>`}</div></div>
  <div class="ws"><div class="panel">
    <input type="text" id="e-titel" placeholder="Titel (optional)" value="${esc(u.titel)}" aria-label="Titel">
    <div class="grp"><div class="lbl">Rahmen</div>${stepHtml('Feldspieler', 'spieler', u.spieler, 1)}${stepHtml('Torhüter', 'tw', u.tw, 1)}${stepHtml('Dauer', 'dauer', u.dauer, 5)}</div>
    <div class="grp"><div class="lbl">Wozu</div><div class="row">${GOALS.map((g) => `<button type="button" class="chip${u.wozu === g[0] ? ' on' : ''}" data-e-wozu="${g[0]}" aria-pressed="${u.wozu === g[0]}">${esc(g[1])}</button>`).join('')}</div></div>
    ${gelaufenHtml(u)}
    <textarea id="e-notiz" rows="3" placeholder="Notiz">${esc(u.notiz)}</textarea></div>
  <div><div class="tline"><div class="tbar"><i style="width:${Math.min(100, Math.round((m / Math.max(1, u.dauer)) * 100))}%" class="${m > u.dauer ? 'over' : ''}"></i></div><b>${m}′</b><span>/ ${u.dauer}′</span></div>
    ${BLOCKS.map((b, bi) => blockHtml(b, bi)).join('')}${istGelaufen(u) ? rueckblickHtml(u) : ''}</div></div>`;
}
function gelaufenHtml(u) {
  if (!istGelaufen(u)) return `<div class="grp"><button type="button" class="ghost ibtn" data-e="gelaufen" data-tipkey="gelaufen" ${unitCount(u) ? '' : 'disabled title="Erst Formen einplanen"'}>${extraIcon('gelaufen', 20)}<span>Als gelaufen markieren</span></button></div>`;
  const fertig = rueckblickFertig(u);
  return `<div class="grp"><div class="lbl" data-tipkey="gelaufen">Gelaufen am</div><div class="row"><input type="date" id="e-gdatum" value="${esc(u.gelaufenAm)}" aria-label="Datum der Einheit" style="max-width:200px">${fertig ? '' : '<button type="button" class="ghost sm" data-e="gelaufen-weg">Zurücknehmen</button>'}</div></div>`;
}
const vbtn = (id, v, on) => `<button type="button" class="vbtn${on ? ' on' : ''}${v === 'down' ? ' down' : ''}" data-e-vote="${esc(id)}:${v}" data-tipkey="vote:${v}" aria-pressed="${on}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${v === 'down' ? 'style="transform:rotate(180deg)"' : ''}>${DAUMEN}</svg></button>`;
function rueckblickHtml(u) {
  const rb = u.rueckblick || { items: {} }, ids = [...new Set(u.blocks.flatMap((b) => b.items.map((i) => i.drillId)))].filter(drillOf);
  const rows = ids.map((id) => { const d = drillOf(id), v = (rb.items || {})[id] || {}; return `<div class="rb-row"><div class="uth">${pic(d)}</div><b>${esc(d.title)}</b>${vbtn(id, 'up', v.vote === 'up')}${vbtn(id, 'down', v.vote === 'down')}<input type="text" data-e-vtext="${esc(id)}" value="${esc(v.text || '')}" placeholder="${v.vote === 'down' ? 'Was hat nicht funktioniert?' : 'Ein Satz dazu (optional)'}" aria-label="Satz zur Form"></div>`; }).join('');
  return `<div class="ublock rev"><div class="ubh"><h3 data-tipkey="rueckblick">Rückblick</h3>${rb.done ? '<span class="tag ok">abgeschlossen</span>' : ''}</div>${rows || '<p class="note">Keine Formen in dieser Einheit.</p>'}
    <textarea id="e-rbtext" rows="2" placeholder="Ein Satz zur ganzen Einheit">${esc(rb.text || '')}</textarea>
    <button type="button" class="go" data-e="rb-abschluss" ${busy ? 'disabled' : ''}>${rb.done ? 'Rückblick erneut abschließen' : 'Rückblick abschließen'}</button>
    <p class="note">👍 macht einen Entwurf zu erprobt. 👎 setzt die Form auf Nacharbeit, mit deinem Satz als Grund.</p></div>`;
}
function blockHtml(b, bi) {
  const blk = U.blocks[bi];
  return `<div class="ublock"><div class="ubh">${teilKachel(b.part, 'gr')}<h3>${b.name}</h3><span>${blockMin(blk, drillOf)}′</span><button type="button" class="ghost sm" data-e-add="${bi}">+ Form</button></div>
    ${blk.items.map((it, ii) => itemHtml(it, bi, ii, blk.items.length)).join('')}
    ${PICK && PICK.bi === bi ? pickerHtml(bi) : ''}</div>`;
}
function itemHtml(it, bi, ii, n) {
  const d = drillOf(it.drillId);
  const st = d ? statusOf(d) : null;
  return `<div class="uitem"><div class="uth">${pic(d)}</div><div class="uinf"><b>${esc(d ? d.title : '(Form gelöscht)')}</b>
    <span class="ui2">${d ? `${teilKachel(d.part)} ${esc(partName(d.part))} ${loadId(d) ? bars(loadId(d)) : ''} ${(d.methods || []).map((x) => esc((METH.find((m) => m.id === x) || {}).name || x)).join(' · ')}${st === 'erprobt' ? ' · erprobt' : ''}` : ''}</span></div>
    <div class="umin"><input type="number" min="0" max="120" value="${+it.min || 0}" data-e-min="${bi}:${ii}" aria-label="Minuten"><span>′</span></div>
    <div class="umv"><button type="button" data-e-mv="${bi}:${ii}:-1" aria-label="hoch" ${ii ? '' : 'disabled'}>↑</button><button type="button" data-e-mv="${bi}:${ii}:1" aria-label="runter" ${ii < n - 1 ? '' : 'disabled'}>↓</button><button type="button" data-e-rm="${bi}:${ii}" aria-label="Entfernen">×</button></div></div>`;
}

/* ---------- Wähler ---------- */
function pickList(bi) {
  const q = (PICK.q || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (PICK.meth === 'reihen') {
    const rs = REIHEN.filter((r) => q.every((t) => (r.title || '').toLowerCase().includes(t)));
    return rs.map((r) => `<button type="button" class="pcard" data-e-reihe="${esc(r.id)}">${pic(drillOf((r.drillIds || [])[0]))}<span><b>${esc(r.title || 'Reihe')}</b><small>${(r.drillIds || []).length} Stufen</small></span></button>`).join('') || '<p class="note">Keine Reihe gefunden.</p>';
  }
  const used = new Set(U.blocks.flatMap((b) => b.items.map((i) => i.drillId)));
  const l = DRILLS.filter((d) => !d.archived && !used.has(d.id) && (PICK.meth === 'alle' || (d.methods || []).includes(PICK.meth)) && q.every((t) => `${d.title} ${d.author} ${d.description}`.toLowerCase().includes(t)))
    .map((d) => [d, pickScore(d, U, bi, { loadOf, statusOf })]).sort((a, b) => b[1] - a[1]).slice(0, 24);
  return l.map(([d]) => `<button type="button" class="pcard" data-e-pick="${esc(d.id)}">${pic(d)}<span><b>${esc(d.title)}</b><small>${teilKachel(d.part)} ${(d.methods || []).map((x) => esc((METH.find((m) => m.id === x) || {}).name || x)).join(' · ')} ${loadId(d) ? bars(loadId(d)) : ''}</small></span></button>`).join('') || '<p class="note">Nichts gefunden.</p>';
}
function pickerHtml(bi) {
  const meths = [{ id: 'alle', name: 'Alle' }, ...METH, { id: 'reihen', name: 'Reihen' }];
  return `<div class="picker"><div class="row"><input type="text" id="pick-q" placeholder="Suchen" value="${esc(PICK.q || '')}" style="max-width:220px" aria-label="Form suchen">
    ${meths.map((m) => `<button type="button" class="chip${PICK.meth === m.id ? ' on' : ''}" data-e-meth="${m.id}">${esc(m.name)}</button>`).join('')}
    <button type="button" class="go narrow" data-e-build="${bi}" style="margin-left:auto" title="Neue Form bauen, sie landet direkt in diesem Block">Neu bauen</button>
    <button type="button" class="ghost sm" data-e="pick-close">Schließen</button></div><div class="plist" id="pick-list">${pickList(bi)}</div></div>`;
}

/* ---------- Darstellung ---------- */
function render() {
  if (!root) return;
  root.innerHTML = U ? editorHtml() : listHtml();
  bind();
}
function bind() {
  if (!U) return;
  [['e-titel', 'titel'], ['e-notiz', 'notiz']].forEach(([id, k]) => { const i = root.querySelector('#' + id); if (i) i.oninput = (e) => { U[k] = e.target.value; persist(); }; });
  const gd = root.querySelector('#e-gdatum'); if (gd) gd.onchange = (e) => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { U.gelaufenAm = e.target.value; persist(); } };
  const rt = root.querySelector('#e-rbtext'); if (rt) rt.oninput = (e) => { U.rueckblick = U.rueckblick || { done: false, text: '', items: {} }; U.rueckblick.text = e.target.value; persist(); };
  root.querySelectorAll('[data-e-vtext]').forEach((i) => { i.oninput = (e) => { const id = i.dataset.eVtext; const cur = ((U.rueckblick || {}).items || {})[id]; if (cur && cur.vote) { cur.text = e.target.value; persist(); } }; });
  const pq = root.querySelector('#pick-q'); if (pq) pq.oninput = (e) => { PICK.q = e.target.value; root.querySelector('#pick-list').innerHTML = pickList(PICK.bi); };
  root.querySelectorAll('[data-e-min]').forEach((i) => { i.oninput = (e) => { const [bi, ii] = i.dataset.eMin.split(':').map(Number); U.blocks[bi].items[ii].min = Math.max(0, Math.min(120, +e.target.value || 0)); persist(); updateTimes(); }; });
}
function updateTimes() {
  const m = unitMin(U, drillOf), t = root.querySelector('.tline'); if (!t) return;
  t.querySelector('i').style.width = Math.min(100, Math.round((m / Math.max(1, U.dauer)) * 100)) + '%';
  t.querySelector('i').className = m > U.dauer ? 'over' : ''; t.querySelector('b').textContent = m + '′';
  root.querySelectorAll('.ubh').forEach((h, bi) => { h.children[2].textContent = blockMin(U.blocks[bi], drillOf) + '′'; });
}
const open = (u) => { U = JSON.parse(JSON.stringify(u)); U.blocks = BLOCKS.map((b, i) => (U.blocks || [])[i] || { id: b.id, items: [] }); PICK = null; armed = false; render(); };

async function onClick(e) {
  const t = (s) => e.target.closest(s); let x;
  if ((x = t('[data-e]'))) {
    const a = x.dataset.e;
    if (a === 'neu') { U = newUnit(); persist(true); PICK = null; render(); window.scrollTo(0, 0); }
    else if (a === 'back') { clearTimeout(saveT); await persist(true); U = null; PICK = null; render(); }
    else if (a === 'dup') { const c = JSON.parse(JSON.stringify(U)); const n = newUnit(); Object.assign(c, { id: n.id, titel: (U.titel || goalName(U.wozu) || 'Einheit') + ' (Kopie)', createdAt: n.createdAt, updatedAt: n.updatedAt }); await persist(true); U = c; await persist(true); toast('Dupliziert'); render(); }
    else if (a === 'del') {
      if (!armed) { armed = true; render(); setTimeout(() => { if (armed) { armed = false; if (U) render(); } }, 2500); return; }
      try { const { db } = await getCtx(); clearTimeout(saveT); await db.collection('einheiten').doc(U.id).delete(); } catch (err) { toast('Löschen hat nicht geklappt'); }
      U = null; armed = false; PICK = null; render();
    }
    else if (a === 'pick-close') { PICK = null; render(); }
    else if (a === 'gelaufen') { U.gelaufenAm = heute(); U.rueckblick = U.rueckblick || { done: false, text: '', items: {} }; persist(true); render(); }
    else if (a === 'gelaufen-weg') { if (!rueckblickFertig(U)) { U.gelaufenAm = null; U.rueckblick = null; persist(true); render(); } }
    else if (a === 'rb-abschluss') {
      if (busy) return; busy = true; render();
      try {
        const { db } = await getCtx(); const patches = wendeRueckblickAn(U, drillOf);
        for (const p of patches) await db.collection('drills').doc(p.id).update(p.patch);
        U.rueckblick = { ...(U.rueckblick || { items: {} }), done: true, at: Date.now() }; await persist(true);
        const erp = patches.filter((p) => p.patch.status === 'erprobt').length, nach = patches.filter((p) => (p.patch.nacharbeit || []).some((r) => r.startsWith('rueckblick:'))).length;
        toast(`Rückblick gespeichert${erp ? ' · ' + erp + ' erprobt' : ''}${nach ? ' · ' + nach + ' Nacharbeit' : ''}`);
      } catch (err) { toast('Speichern hat nicht geklappt'); }
      busy = false; render();
    }
    else if (a === 'pdf') {
      if (busy) return; busy = true; render();
      try { const blob = await unitPdf(U, drillOf); await saveFile(dateiname(U.titel || goalName(U.wozu) || 'einheit', 'pdf'), blob); } catch (err) { toast('PDF hat nicht geklappt'); }
      busy = false; render();
    }
    return;
  }
  if ((x = t('[data-e-open]'))) { const u = UNITS.find((y) => y.id === x.dataset.eOpen); if (u) open(u); return; }
  if ((x = t('[data-e-inc]'))) { const [k, d] = x.dataset.eInc.split(':'); const lim = { spieler: [1, 30], tw: [0, 4], dauer: [10, 240] }[k]; U[k] = Math.max(lim[0], Math.min(lim[1], U[k] + +d)); persist(); render(); return; }
  if ((x = t('[data-e-wozu]'))) { U.wozu = x.dataset.eWozu; persist(); render(); return; }
  if ((x = t('[data-e-add]'))) { const bi = +x.dataset.eAdd; PICK = PICK && PICK.bi === bi ? null : { bi, q: '', meth: 'alle' }; render(); return; }
  if ((x = t('[data-e-meth]'))) { PICK.meth = x.dataset.eMeth; render(); return; }
  if ((x = t('[data-e-pick]'))) { addToBlock(U, [x.dataset.ePick], PICK.bi, drillOf); persist(true); render(); return; }
  if ((x = t('[data-e-reihe]'))) { const r = REIHEN.find((y) => y.id === x.dataset.eReihe); if (r) { addToBlock(U, (r.drillIds || []).filter(drillOf), PICK.bi, drillOf); persist(true); render(); } return; }
  if ((x = t('[data-e-vote]'))) { const [id, v] = x.dataset.eVote.split(':'); const cur = ((U.rueckblick || {}).items || {})[id]; const text = cur ? cur.text : ''; setzeBewertung(U, id, cur && cur.vote === v ? null : v, text); persist(); render(); return; }
  if ((x = t('[data-e-mv]'))) { const [bi, ii, d] = x.dataset.eMv.split(':').map(Number); if (moveItem(U, bi, ii, d)) { persist(); render(); } return; }
  if ((x = t('[data-e-rm]'))) { const [bi, ii] = x.dataset.eRm.split(':').map(Number); U.blocks[bi].items.splice(ii, 1); persist(true); render(); return; }
  if ((x = t('[data-e-build]'))) {
    const bi = +x.dataset.eBuild;
    await persist(true);
    window.__ws.openBauen({ teil: BLOCKS[bi].part, feld: U.spieler, tw: U.tw, zurueck: { label: 'Zur Einheit', fn: () => { location.hash = 'einheiten'; } },
      onSaved: (ids) => { if (U) { addToBlock(U, ids, bi, drillOf); persist(true); render(); } toast('In die Einheit gelegt'); } });
    PICK = null; location.hash = 'bauen';
  }
}

export function mountEinheiten(host) {
  root = host;
  root.addEventListener('click', onClick);
  window.addEventListener('hashchange', () => { if (location.hash === '#einheiten') render(); });
  subscribe('einheiten', (l) => { UNITS = l; if (!U) render(); });
  subscribe('drills', (l) => { DRILLS = l; if (U && !armed) render(); else if (!U) render(); });
  subscribe('reihen', (l) => { REIHEN = l.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); });
  render();
}
export const aktuelleEinheit = () => U;
