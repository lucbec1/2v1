// Einstieg der Module: Bauen und Bibliothek einhängen, Brücken für main.js (Einheiten, Wissen) bereitstellen.
import { mountBauen, openBauen, openBauenAusSzene } from './bauen.js';
import { mountBibliothek, sucheBibliothek, formTreffer, oeffneForm, zeichnung } from './bibliothek.js';
import { initSuche } from './suche.js';
import { mountEinheiten } from './einheiten.js';
import { mountWissen, zeigeWissen } from './wissen.js';
import { initShell } from './shell.js';
import { initTooltips } from './tooltip.js';
import { initSicherung } from './sicherung.js';
import { mountSelbst, zeigeModus, selbstRahmen, oeffneSelbst, oeffneSelbstMit, modusJetzt } from './selbstbauen.js';
import { mountSzene, zeigeSzene, addBild, reiheAusForm, szeneRahmen } from './szene.js';

// Selbst bauen (10.12.): Aufruf aus Einheiten öffnet „Mit KI bauen“, der Rahmen gilt auch beim Wechsel auf „Selbst bauen“
// Luca 11.12.: „Mit KI bauen“ ist raus. Aufruf aus Einheiten öffnet „Szene nachzeichnen“; der Rahmen (Teil, Spieler, onSaved, zurück) gilt für Selbst bauen und die Peters-Reihe
let rahmenJetzt = null;
const oeffneBauen = (r = {}) => { selbstRahmen(r); rahmenJetzt = r && (r.onSaved || r.zurueck) ? r : null; szeneRahmen(r); void openBauen; location.hash = 'bauen'; zeigeModus('szene'); };
// Szene nachzeichnen (11.12.): Screenshot geht in die Szene, wenn sie gerade offen ist, sonst wie bisher in „Mit KI bauen“
window.__ws = {
  openBauen: oeffneBauen,
  // Luca 11.12.: Screenshots gehen immer in „Szene nachzeichnen“, die KI liest keine Bilder mehr
  addShots: (f) => { const b = [...(f || [])].find((x) => x && x.type && x.type.startsWith('image/')); location.hash = 'bauen'; zeigeModus('szene'); if (b) addBild(b); },
  suche: sucheBibliothek, selbst: () => oeffneSelbst(), selbstAus: (d) => oeffneSelbst(d),
  szene: () => { location.hash = 'bauen'; zeigeModus('szene'); window.scrollTo(0, 0); },
  zeigeSzene,
  nachzeichnen: (x) => { location.hash = 'bauen'; zeigeModus('szene'); addBild(x); },
  selbstMit: (v) => oeffneSelbstMit(v),
  reiheAus: (p) => { location.hash = 'bauen'; zeigeModus('ki'); const r = rahmenJetzt; rahmenJetzt = null; openBauenAusSzene({ ...(r ? { onSaved: r.onSaved, zurueck: r.zurueck } : {}), ...p }); },
  reiheAusForm,
};

mountBauen(document.getElementById('bauen-root'));
mountSelbst(document.getElementById('v-bauen'));
mountSzene(document.getElementById('v-bauen'));
zeigeModus(modusJetzt());
mountBibliothek(document.getElementById('bib-root'));
mountEinheiten(document.getElementById('v-einheiten'));
mountWissen(document.getElementById('v-wissen'));
initShell({ addShots: window.__ws.addShots });
initSuche({
  formTreffer, zeichnung, zeigeWissen,
  openBibliothek: (q) => { location.hash = 'bibliothek'; sucheBibliothek(q); },
  openForm: (id) => { location.hash = 'bibliothek'; oeffneForm(id); },
});
initTooltips();
initSicherung(document.getElementById('gsave'));
