/* Tekent het Vastgoed-bord. Documenten staan hier niet: alleen links uit het JSON-bestand. */
(function () {
  const V = window.Vastgoed;
  const werk = document.getElementById("werk");
  const lagenVak = document.getElementById("lagen");
  const SYNC_SLEUTEL = "koach.sync";
  const DATA_REPO = "Bartolomei-create/koach-data";
  const DATA_PAD = "vastgoed/lennepstraat.json";
  const DATA_TAK = "cursor/lennepstraat-vastgoed-414e";
  let bord = null;
  let open = null;
  let voorbeeld = false;
  let bron = "leeg";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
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
        return `<button type="button" class="eenheidkaart${eAan ? " on" : ""}" data-open="eenheid:${esc(e.id)}" aria-pressed="${eAan ? "true" : "false"}"><span class="lbl">Eenheid</span><span class="kaartnaam">${esc(e.naam)}</span></button>`;
      }).join("")}</div>` : "";
      return `<section class="groep"><button type="button" class="objectkaart${aan ? " on" : ""}" data-open="object:${esc(o.id)}" aria-pressed="${aan ? "true" : "false"}"><span class="kaartnaam">${esc(o.naam)}</span><span class="kaartadres">${esc(o.adres)}</span><span class="kaartmeta">${eenheden.length ? eenheden.length + (eenheden.length === 1 ? " eenheid" : " eenheden") : "geen eenheden"}</span></button>${eenheidHtml}</section>`;
    }).join("")}</div>`;
  }

  function rijHtml(r) {
    const plek = V.PLEKKEN.includes(r.plek) ? r.plek : (r.plek || "—");
    const titel = r.href
      ? `<a href="${esc(r.href)}" rel="noopener noreferrer">${esc(r.label)}</a>`
      : `<span class="rijnaam">${esc(r.label)}</span>`;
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
      `<div class="gedeeld" data-gedeeld="${esc(g.id)}" data-soort="${esc(soort)}"><p class="gedeeld-kop">Verwijzing naar ${esc(g.label)}</p><p class="meta">Staat één keer bij de ${esc(verzameling)}. Niet gekopieerd. Dekt: ${dektHtml(g)}</p></div>`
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
    const blokken = V.LAGEN.filter(l => aan.has(l.id)).map(l => {
      const gs = groepen(plaat, l.id);
      const gedeeld = l.id === "financiering" ? plaat.gedeeld.financieringen
        : l.id === "verzekering" ? plaat.gedeeld.polissen
        : l.id === "belastingen" ? plaat.gedeeld.aanslagen
        : [];
      const soort = l.id === "financiering" ? "financiering" : l.id === "verzekering" ? "polis" : "aanslag";
      const leeg = !gs.length && !gedeeld.length;
      const binnen = leeg
        ? `<p class="hint">Nog niets in deze laag.</p>`
        : gs.map(g => `<div class="groepje"><h4>${esc(g.naam)}</h4>${g.rijen.map(rijHtml).join("")}</div>`).join("") + gedeeldHtml(gedeeld, soort);
      return `<section class="laagblok" data-laag="${esc(l.id)}" style="--c:${esc(l.kleur)}"><h3><i class="swatch" style="background:${esc(l.kleur)}" aria-hidden="true"></i>${esc(l.naam)}</h3>${binnen}</section>`;
    }).join("");
    const lagenTekst = aan.size
      ? blokken
      : `<p class="hint">Zet in de legenda een laag aan. Dan komen de regels en de links.</p>`;
    return `<article class="plaat" id="plaat"><div class="plaatkop"><div><p class="lbl">${open.soort === "eenheid" ? "Eenheid" : "Pand"}</p><h2>${esc(plaat.titel)}</h2><p class="kaartadres">${sub}</p></div><button type="button" class="sluit" data-sluit>Sluit</button></div>${lagenTekst}<p class="noot">Op deze kaart staan geen documenten, alleen links. Een stuk vervangen is de link vervangen. Wijst de link naar een map, dan blijft die plek kloppen.</p></article>`;
  }

  function teken() {
    const banner = voorbeeld
      ? `<p class="banner">Leeg voorbeeld. Geen echt pand, geen huur, geen bedrag, geen document. De plek is nog onbekend. <a href="./">Terug naar het lege sjabloon</a></p>`
      : "";
    werk.innerHTML = banner + kaartenHtml() + (bord.objecten.length ? plaatHtml() : "");
  }

  function kies(openSleutel) {
    const [soort, id] = openSleutel.split(":");
    if (soort !== "object" && soort !== "eenheid") return;
    open = { soort, id };
    teken();
    const plaat = document.getElementById("plaat");
    if (plaat) plaat.scrollIntoView({ block: "nearest" });
  }

  lagenVak.addEventListener("change", teken);
  werk.addEventListener("click", e => {
    const sluit = e.target.closest("[data-sluit]");
    if (sluit) { open = null; teken(); return; }
    const knop = e.target.closest("[data-open]");
    if (!knop || !werk.contains(knop)) return;
    kies(knop.dataset.open);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && open) { open = null; teken(); }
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
