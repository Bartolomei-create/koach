/* Tekent het Vastgoed-bord. Documenten staan hier niet: alleen links uit het JSON-bestand. */
(function () {
  const V = window.Vastgoed;
  const werk = document.getElementById("werk");
  const lagenVak = document.getElementById("lagen");
  const SYNC_SLEUTEL = "koach.sync";
  const DATA_REPO = "Bartolomei-create/koach-data";
  const DATA_PAD = "vastgoed/lennepstraat.json";
  const DATA_TAK = "main";
  const BORD_SLEUTEL = "koach.v2";
  const STAAT_SLEUTEL = "koach.vastgoed.kaart";
  let bord = null;
  let open = null;
  let voorbeeld = false;
  let bron = "leeg";
  let staat = leesStaatOpslag();
  let openOnderdeel = null;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function leesStaatOpslag() {
    try { return V.leesStaat(JSON.parse(localStorage.getItem(STAAT_SLEUTEL) || "null")); }
    catch (e) { return V.leesStaat(null); }
  }
  function bewaarStaat() {
    localStorage.setItem(STAAT_SLEUTEL, JSON.stringify(staat));
  }
  function htmlTekst(s) {
    return V.delenVanTekst(s).map(d => d.soort === "link"
      ? `<a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${esc(d.tekst)}</a>`
      : esc(d.tekst)).join("");
  }
  function herinneringKlein(id) {
    return staat.herinnering[id] ? `<span class="herinnering-klein">Herinnering: nog niet af</span>` : "";
  }
  function lagenAan() {
    return new Set([...lagenVak.querySelectorAll("input:checked")].map(i => i.dataset.laag));
  }
  function eenhedenVan(objectId) {
    return bord.eenheden.filter(e => e.objectId === objectId);
  }

  function legenda() {
    lagenVak.innerHTML = V.LAGEN.map(l =>
      `<label class="laag"><input type="checkbox" data-laag="${esc(l.id)}"><span><span class="laag-rij"><i class="swatch" style="background:${esc(l.kleur)}" aria-hidden="true"></i><span class="laag-naam">${esc(l.naam)}</span></span></span></label>`
    ).join("");
  }

  function kaartenHtml() {
    if (!bord.objecten.length) {
      const extra = bron === "geweigerd" ? " De sleutel van het bord is geweigerd." : bron === "fout" ? " Het bestand in koach-data kon niet worden gelezen." : " Koppel het bord, dan komt de kaart uit dezelfde repository.";
      return `<p class="leeg">Nog geen objecten. Dit sjabloon is leeg. Echte gegevens horen in koach-data.${extra}</p><p><a class="btn" href="?voorbeeld=1">Leeg voorbeeld bekijken</a></p>`;
    }
    return `<div class="kaarten">${bord.objecten.map(o => {
      const eenheden = eenhedenVan(o.id);
      const aan = open && open.soort === "object" && open.id === o.id;
      const eenheidHtml = eenheden.length ? `<div class="eenheden">${eenheden.map(e => {
        const eAan = open && open.soort === "eenheid" && open.id === e.id;
        return `<button type="button" class="eenheidkaart${eAan ? " on" : ""}" data-open="eenheid:${esc(e.id)}" aria-pressed="${eAan ? "true" : "false"}"><span class="lbl">Eenheid</span><span class="kaartnaam">${esc(e.naam)}</span>${herinneringKlein(e.id)}</button>`;
      }).join("")}</div>` : "";
      const aantalLinks = (o.links || []).length;
      return `<section class="groep"><button type="button" class="objectkaart${aan ? " on" : ""}" data-open="object:${esc(o.id)}" aria-pressed="${aan ? "true" : "false"}"><span class="kaartnaam">${esc(o.naam)}</span><span class="kaartadres">${esc(o.adres)}</span><span class="kaartmeta">${eenheden.length ? eenheden.length + (eenheden.length === 1 ? " eenheid" : " eenheden") : "geen eenheden"}${aantalLinks ? " · " + aantalLinks + (aantalLinks === 1 ? " link" : " links") : ""}</span>${herinneringKlein(o.id)}</button>${eenheidHtml}</section>`;
    }).join("")}</div>`;
  }

  function rijHtml(r) {
    const plek = V.PLEKKEN.includes(r.plek) ? r.plek : (r.plek || "—");
    const titel = r.href
      ? `<a href="${esc(r.href)}" target="_blank" rel="noopener noreferrer">${esc(r.label)}</a>`
      : htmlTekst(r.label);
    const datum = Object.prototype.hasOwnProperty.call(r, "datum")
      ? `<span class="meta">datum: ${r.datum ? esc(r.datum) : "nog leeg"}</span>`
      : "";
    return `<div class="rij" data-verwijzing="${esc(r.id)}"><span class="plek">${esc(plek)}</span><div><div class="rijkop">${titel}<span class="status">${esc(r.status)}</span></div><p class="meta">bijgewerkt op: ${r.bijgewerkt ? esc(r.bijgewerkt) : "nog leeg"}${datum ? " · " + datum : ""}</p></div></div>`;
  }

  function dektHtml(g) {
    const huidig = open && open.soort === "eenheid"
      ? (V.vindEenheid(bord, open.id) || {}).objectId
      : (open ? open.id : "");
    return g.objectIds.map(id => {
      const o = V.vindObject(bord, id);
      const naam = o ? o.naam : id;
      if (id === huidig) return `<span>${esc(naam)}</span>`;
      return `<button type="button" class="tekstknop" data-open="object:${esc(id)}">${esc(naam)}</button>`;
    }).join('<span class="meta">, </span>');
  }

  function gedeeldHtml(items, soort) {
    if (!items.length) return "";
    const verzameling = soort === "financiering" ? "financieringen" : soort === "polis" ? "polissen" : "aanslagen";
    return items.map(g =>
      `<div class="gedeeld" data-gedeeld="${esc(g.id)}" data-soort="${esc(soort)}"><p class="gedeeld-kop">Verwijzing naar ${htmlTekst(g.label)}</p><p class="meta">Staat één keer bij de ${esc(verzameling)}. Niet gekopieerd. Dekt: ${dektHtml(g)}</p>${linksHtml(g.links, true)}</div>`
    ).join("");
  }

  function groepen(plaat, laagId) {
    const rijen = plaat.verwijzingen.filter(v => v.laag === laagId);
    const volgorde = ["Het pand"].concat((plaat.eenheden || []).map(e => e.naam));
    const namen = [];
    for (const r of rijen) if (!namen.includes(r.van)) namen.push(r.van);
    namen.sort((a, b) => {
      const ia = volgorde.indexOf(a), ib = volgorde.indexOf(b);
      if (ia === -1 && ib === -1) return a < b ? -1 : 1;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
    return namen.map(naam => ({ naam, rijen: rijen.filter(r => r.van === naam) }));
  }

  function plaatHtml() {
    if (!open) return `<p class="hint">Klik een pand of een eenheid.</p>`;
    const plaat = V.plaatVoor(bord, open);
    const aan = lagenAan();
    const sub = open.soort === "eenheid"
      ? `Eenheid van ${esc(plaat.objectNaam)}${plaat.adres ? " · " + esc(plaat.adres) : ""}`
      : esc(plaat.adres);
    const gekozen = aan;
    const rijen = (plaat.onderdelen || []).filter(o => !gekozen.size || gekozen.has(o.laag));
    const afNamen = rijen.filter(onderdeelAf).map(o => o.onderdeel);
    const overzicht = afNamen.length
      ? `Afgevinkt: ${afNamen.map(esc).join(", ")}.`
      : "Afgevinkt: niets.";
    const regels = rijen.length
      ? rijen.map(onderdeelHtml).join("")
      : `<p class="hint">Nog geen onderdelen. Per onderdeel hoort één map, geen bestanden.</p>`;
    const herinnering = staat.herinnering[open.id]
      ? `<p class="herinnering">Herinnering. Dit kaartje is nog niet af. Het blijft staan tot je het afvinkt.</p>`
      : "";
    return `<article class="plaat uitvergroot" id="plaat"><div class="plaatkop"><div><p class="lbl">${open.soort === "eenheid" ? "Eenheid" : "Pand"} · praatstuk</p><h2>${esc(plaat.titel)}</h2><p class="kaartadres">${sub}</p><p class="praat">Dit is het praatstuk.</p></div><button type="button" class="sluit" data-sluit>Sluit</button></div>${herinnering}<p class="overzicht">${overzicht} Alleen jij vinkt af.</p><div class="onderdelen">${regels}</div><p class="noot">Eén map per onderdeel. Geen losse bestanden. Het alarm zit op het onderdeel. In de map kijk je zelf welk stuk het nieuwste is.</p></article>`;
  }

  function leesKoach() {
    try { return JSON.parse(localStorage.getItem(BORD_SLEUTEL) || "null"); }
    catch (e) { return null; }
  }
  function herinneringDatumVan(o) {
    return V.planDatum(leesKoach(), o.id) || o.herinneringDatum || "";
  }
  function onderdeelAf(o) {
    const sleutel = open.id + ":" + o.id;
    if (staat.vink && Object.prototype.hasOwnProperty.call(staat.vink, sleutel)) return !!staat.vink[sleutel];
    return !!o.afgevinkt;
  }
  function toelichting(laag) {
    if (laag === "financiering") return "Toelichting. Bijvoorbeeld ruim voor de einddatum. Hier is ruimte voor een later signaal, zoals een rentebeweging. Dat signaal is nog niet gebouwd.";
    if (laag === "contracten") return "Toelichting. Bijvoorbeeld bij indexering, of als het contract afloopt.";
    return "Toelichting. De herinnering zit op dit onderdeel, niet op een bestand.";
  }
  function onderdeelHtml(o) {
    const openNu = openOnderdeel === o.id;
    const href = o.href
      ? `<a href="${esc(o.href)}" target="_blank" rel="noopener noreferrer">Map</a>`
      : `<span class="status">Map nog leeg</span>`;
    const datum = herinneringDatumVan(o);
    const datumTekst = datum ? esc(datum) : "nog leeg";
    const extra = openNu
      ? `<div class="onderdeel-open"><label class="meta">Herinnering <input type="date" data-plan="${esc(o.id)}" value="${esc(datum)}" aria-label="Herinnering"></label>${o.notitie ? `<p class="meta">Notitie: ${esc(o.notitie)}</p>` : `<p class="meta">Notitie: nog leeg</p>`}<p class="hint">${esc(toelichting(o.laag))} Dit gebruikt hetzelfde tijdblok als Plan op een kaartje. Er gaat niets vanzelf naar een agenda.</p></div>`
      : `<p class="meta">Herinnering: ${datumTekst}</p>`;
    return `<section class="onderdeel${openNu ? " open" : ""}" data-onderdeel="${esc(o.id)}"><div class="onderdeel-rij"><button type="button" class="klap" data-klap="${esc(o.id)}" aria-expanded="${openNu ? "true" : "false"}">${esc(o.onderdeel)}</button><label class="afvink"><input type="checkbox" data-vink="${esc(o.id)}" ${onderdeelAf(o) ? "checked" : ""}> Af</label>${href}</div>${extra}</section>`;
  }

  function linksHtml(links, compact) {
    const lijst = (links || []).filter(l => l && (l.label || l.url));
    if (!lijst.length) return "";
    const items = lijst.map(l => {
      const href = V.heleUrl(l.url || l.href || "");
      const naam = l.label || href || "Link";
      if (!href) return `<li class="kaartlink"><span class="rijnaam">${htmlTekst(naam)}</span> <span class="status">nog leeg</span></li>`;
      return `<li class="kaartlink"><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(l.label || href)}</a>${compact ? "" : `<p class="meta">${esc(href)}</p>`}</li>`;
    }).join("");
    return `<section class="kaartlinks"><h3>Links</h3><ul>${items}</ul></section>`;
  }

  function teken() {
    const banner = voorbeeld
      ? `<p class="banner">Leeg voorbeeld. Geen echt pand, geen huur, geen bedrag, geen document. De plek is nog onbekend. <a href="./">Terug naar het lege sjabloon</a></p>`
      : "";
    werk.classList.toggle("praat", !!open);
    werk.innerHTML = banner + kaartenHtml() + (bord.objecten.length ? plaatHtml() : "");
  }

  function kies(openSleutel) {
    const [soort, id] = openSleutel.split(":");
    if (soort !== "object" && soort !== "eenheid") return;
    if (open && open.soort === soort && open.id === id) return;
    if (open) sluitZonderTekenen();
    openOnderdeel = null;
    open = { soort, id };
    bewaarStaat();
    teken();
    const plaat = document.getElementById("plaat");
    if (plaat) plaat.scrollIntoView({ block: "nearest" });
  }
  function allesAf() {
    const plaat = V.plaatVoor(bord, open);
    if (!plaat.onderdelen.length) return !!staat.af[open.id];
    return plaat.onderdelen.every(onderdeelAf);
  }
  function sluitZonderTekenen() {
    if (!open) return;
    if (allesAf()) staat = V.vinkAf(staat, open.id);
    else {
      staat = V.haalAf(staat, open.id);
      staat = V.naSluiten(staat, open.id);
    }
    open = null;
    openOnderdeel = null;
    bewaarStaat();
  }
  function sluit() {
    sluitZonderTekenen();
    teken();
  }

  lagenVak.addEventListener("change", teken);
  werk.addEventListener("click", e => {
    if (e.target.closest("a")) return;
    if (e.target.closest("[data-sluit]")) { sluit(); return; }
    const klap = e.target.closest("[data-klap]");
    if (klap && werk.contains(klap)) {
      openOnderdeel = openOnderdeel === klap.dataset.klap ? null : klap.dataset.klap;
      teken();
      return;
    }
    const knop = e.target.closest("[data-open]");
    if (!knop || !werk.contains(knop)) return;
    kies(knop.dataset.open);
  });
  werk.addEventListener("change", e => {
    if (e.target.matches("[data-plan]") && open) {
      const plaat = V.plaatVoor(bord, open);
      const onderdeel = (plaat.onderdelen || []).find(o => o.id === e.target.dataset.plan);
      if (!onderdeel) return;
      const titel = (plaat.titel ? plaat.titel + " · " : "") + onderdeel.onderdeel;
      const volgend = V.agendeer(leesKoach(), onderdeel, titel, e.target.value);
      localStorage.setItem(BORD_SLEUTEL, JSON.stringify(volgend));
      teken();
      return;
    }
    if (e.target.matches("[data-vink]") && open) {
      staat = V.zetVink(staat, open.id + ":" + e.target.dataset.vink, e.target.checked);
      bewaarStaat();
      teken();
      return;
    }
    if (!e.target.matches("[data-af]") || !open) return;
    staat = e.target.checked ? V.vinkAf(staat, open.id) : V.haalAf(staat, open.id);
    bewaarStaat();
    teken();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && open) sluit();
  });

  function leesKoppeling() {
  try {
    const c = JSON.parse(localStorage.getItem(SYNC_SLEUTEL) || "null");
    if (c && c.token && (c.repo || DATA_REPO)) return c;
  } catch (e) {}
  return null;
}
function b64d(s) {
  const bin = atob(String(s).replace(/\s/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
async function ghGetJson(cfg, pad, ref) {
  const api = String(cfg.api || "https://api.github.com").replace(/\/+$/, "");
  const repo = String(cfg.repo || DATA_REPO).split("/").map(encodeURIComponent).join("/");
  const stuk = String(pad).split("/").map(encodeURIComponent).join("/");
  const q = ["t=" + Date.now()];
  if (ref) q.push("ref=" + encodeURIComponent(ref));
  const r = await fetch(api + "/repos/" + repo + "/contents/" + stuk + "?" + q.join("&"), {
    headers: {
      Authorization: "Bearer " + cfg.token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    },
    cache: "no-store"
  });
  if (r.status === 404) return null;
  if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), { status: r.status });
  const j = await r.json();
  return JSON.parse(b64d(j.content || "") || "{}");
}
async function laadLokaal(bestand) {
  const r = await fetch(bestand, { cache: "no-store" });
  if (!r.ok) throw new Error(String(r.status));
  bord = V.normBord(await r.json());
  teken();
}
async function start() {
  voorbeeld = new URLSearchParams(location.search).get("voorbeeld") === "1";
  if (voorbeeld) {
    bron = "voorbeeld";
    try { await laadLokaal("voorbeeld.json"); }
    catch (e) { werk.innerHTML = `<p class="fout">Het lege voorbeeld kon niet worden gelezen. Open deze map via een webserver op deze computer.</p>`; }
    return;
  }
  const cfg = leesKoppeling();
  if (cfg) {
    try {
      let data = await ghGetJson(cfg, DATA_PAD, DATA_TAK);
      if (!data) data = await ghGetJson(cfg, DATA_PAD, "");
      if (data) {
        bord = V.normBord(data);
        bron = "data";
        teken();
        return;
      }
    } catch (e) {
      bron = e.status === 401 || e.status === 403 ? "geweigerd" : "fout";
    }
  }
  try { await laadLokaal("objecten.json"); }
  catch (e) { werk.innerHTML = `<p class="fout">Het sjabloon kon niet worden gelezen. Open deze map via een webserver op deze computer.</p>`; }
}

legenda();
start();
})();
