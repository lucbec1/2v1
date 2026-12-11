// Feldschema: 5 Spuren × 3 Drittel zum Anklicken. Liefert { spuren, drittel } wie raum in Schema 2.
// Zeile oben = Torerzielungsdrittel (Angriffsrichtung nach oben, wie in der Zeichnung).
import { SPUREN, DRITTEL } from './schema.js';

export const SPUR_INFO = {
  'fluegel-l': { kurz: 'F', label: 'Flügel links' },
  'halbraum-l': { kurz: 'H', label: 'Halbraum links' },
  zentrum: { kurz: 'Z', label: 'Zentrum' },
  'halbraum-r': { kurz: 'H', label: 'Halbraum rechts' },
  'fluegel-r': { kurz: 'F', label: 'Flügel rechts' },
};
export const DRITTEL_INFO = {
  tor: { label: 'Torerzielungsdrittel' },
  uebergang: { label: 'Übergangsdrittel' },
  aufbau: { label: 'Aufbaudrittel' },
};
const ROWS = ['tor', 'uebergang', 'aufbau'];

/** Lesbarer Text, z. B. „rechter Halbraum + rechter Flügel, Übergangs- bis Torerzielungsdrittel“. */
export function raumText({ spuren = [], drittel = [] } = {}) {
  if (!spuren.length || !drittel.length) return 'Raum noch offen';
  const sp = SPUREN.filter((s) => spuren.includes(s)).map((s) => SPUR_INFO[s].label);
  const ord = ['aufbau', 'uebergang', 'tor'].filter((d) => drittel.includes(d));
  const name = (d) => DRITTEL_INFO[d].label;
  const dt = ord.length === 1 ? name(ord[0]) : `${name(ord[0]).replace('drittel', '')}- bis ${name(ord[ord.length - 1])}`;
  return `${sp.join(' + ')}, ${dt}`;
}

/** Baut das klickbare Schema in host. onChange({spuren, drittel}) bei jeder Änderung. Gibt { get, set } zurück. */
export function mountFeldschema(host, value = {}, onChange = () => {}) {
  const st = { spuren: new Set(value.spuren || []), drittel: new Set(value.drittel || []) };
  host.classList.add('fs');
  const cols = SPUREN.map((s) => `<button type="button" class="fs-h" data-s="${s}" data-tipkey="spur:${s}">${SPUR_INFO[s].kurz}</button>`).join('');
  const rows = ROWS.map((d) => `<button type="button" class="fs-h fs-r" data-d="${d}" data-tipkey="drittel:${d}"><span>${d === 'tor' ? 'Tor' : d === 'aufbau' ? 'Aufb.' : 'Mitte'}</span></button>${SPUREN.map((s) => `<i class="fs-c" data-s="${s}" data-d="${d}"></i>`).join('')}`).join('');
  host.innerHTML = `<div class="fs-grid"><span></span>${cols}${rows}</div><div class="fs-t note"></div>`;
  const paint = () => {
    host.querySelectorAll('.fs-h[data-s]').forEach((b) => b.classList.toggle('on', st.spuren.has(b.dataset.s)));
    host.querySelectorAll('.fs-h[data-d]').forEach((b) => b.classList.toggle('on', st.drittel.has(b.dataset.d)));
    host.querySelectorAll('.fs-c').forEach((c) => c.classList.toggle('on', st.spuren.has(c.dataset.s) && st.drittel.has(c.dataset.d)));
    host.querySelector('.fs-t').textContent = raumText(get());
  };
  const get = () => ({ spuren: SPUREN.filter((s) => st.spuren.has(s)), drittel: DRITTEL.filter((d) => st.drittel.has(d)) });
  const flip = (set, k) => (set.has(k) ? set.delete(k) : set.add(k));
  host.addEventListener('click', (e) => {
    const t = e.target.closest('[data-s],[data-d]');
    if (!t || !host.contains(t)) return;
    if (t.classList.contains('fs-c')) { // Zelle: Spur und Drittel gemeinsam an
      const on = st.spuren.has(t.dataset.s) && st.drittel.has(t.dataset.d);
      if (on) { flip(st.spuren, t.dataset.s); } else { st.spuren.add(t.dataset.s); st.drittel.add(t.dataset.d); }
    } else if (t.dataset.s) flip(st.spuren, t.dataset.s);
    else flip(st.drittel, t.dataset.d);
    paint(); onChange(get());
  });
  paint();
  return { get, set: (v) => { st.spuren = new Set(v?.spuren || []); st.drittel = new Set(v?.drittel || []); paint(); } };
}
