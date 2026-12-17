/* Klantreis op het bord. Zes vaste stappen, alleen als label.
   Per stap één plek. Die mag leeg zijn.
   Blijft het daar hangen, dan de markering "blijft hangen".
   Geen klantnaam, geen klantinhoud in wat het bord toont.
   Een veld dat hier niet bekend is, blijft bij het inlezen staan. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Klantreis = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const STAPPEN = [
    { id: "binnenkomst", label: "Binnenkomst", bij: "Cal.com, WhatsApp, telefoon of mail" },
    { id: "dossier", label: "Dossier", bij: "Cirqll-kaart en Box-map" },
    { id: "opdracht", label: "Opdracht", bij: "als Cirqll-taak" },
    { id: "reactie", label: "Reactie", bij: "gekoppeld aan het dossier" },
    { id: "fase", label: "Fase", bij: "" },
    { id: "concept", label: "Concept", bij: "klaar voor Barts akkoord" }
  ];
  const STAP_IDS = STAPPEN.map(s => s.id);
  const TEKST = { leeg: "leeg", staat: "staat hier", hangt: "blijft hangen" };

  function tekst(v) { return v == null ? "" : String(v); }
  function kopie(o) {
    if (!o || typeof o !== "object" || Array.isArray(o)) return {};
    const x = {};
    for (const k of Object.keys(o)) x[k] = o[k];
    return x;
  }
  function lijst(v) { return Array.isArray(v) ? v : []; }

  function normPlek(v) {
    if (v == null || v === false || v === "") return null;
    if (typeof v !== "object" || Array.isArray(v)) return null;
    const x = kopie(v);
    const hangt = v.hangt === true;
    if (v.bezet === false && !hangt) return null;
    x.bezet = true;
    x.hangt = hangt;
    return x;
  }

  function normReis(raw) {
    const bron = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const x = kopie(bron);
    const per = new Map();
    const onbekend = [];
    for (const s of lijst(bron.stappen)) {
      if (!s || typeof s !== "object" || Array.isArray(s)) continue;
      const id = tekst(s.id);
      if (STAP_IDS.includes(id)) per.set(id, s);
      else onbekend.push(kopie(s));
    }
    x.schema = tekst(bron.schema) || "klantreis/1";
    x.stappen = STAPPEN.map(def => {
      const s = per.get(def.id) || {};
      const stap = kopie(s);
      stap.id = def.id;
      stap.label = def.label;
      stap.bij = def.bij;
      stap.plek = normPlek(s.plek);
      return stap;
    });
    if (onbekend.length) x.stappenOnbekend = onbekend.concat(lijst(bron.stappenOnbekend));
    return x;
  }

  function zichtStap(stap) {
    const leeg = !stap.plek;
    const hangt = !leeg && stap.plek.hangt === true;
    return {
      id: stap.id,
      label: stap.label,
      bij: stap.bij,
      leeg: leeg,
      hangt: hangt,
      plekTekst: hangt ? TEKST.hangt : (leeg ? TEKST.leeg : TEKST.staat)
    };
  }

  function zicht(reis) {
    return normReis(reis).stappen.map(zichtStap);
  }

  return { STAPPEN: STAPPEN, TEKST: TEKST, normReis: normReis, zicht: zicht, zichtStap: zichtStap };
});
