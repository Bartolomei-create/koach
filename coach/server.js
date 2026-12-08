const http = require("http");
const fs = require("fs");
const path = require("path");
const { chatUrl, modellenUrl } = require("./lib/lokaal");
const beweging = require("./lib/beweging");
const { keur } = require("./lib/antwoord");
const bron = require("./lib/brondata");

const ROOT = path.join(__dirname, "..");
const SJABLONEN = path.join(__dirname, "sjablonen");
const PROMPT = path.join(__dirname, "prompt", "systeem.txt");
const STANDAARD_ADRES = "http://127.0.0.1:8080/v1";
const MODELKLASSE = "3-8B";
const TOESTEMMING_GESPREKKEN = false;

function standaardData() {
  return process.env.KOACH_COACH_DATA || path.join(__dirname, "data");
}

function leesInstellingen(dataDir) {
  const pad = path.join(dataDir, "instellingen.json");
  const huidig = { adres: STANDAARD_ADRES, model: "", herkennerAan: false };
  let gelezen = null;
  if (fs.existsSync(pad)) {
    try {
      gelezen = JSON.parse(fs.readFileSync(pad, "utf8"));
      if (gelezen && typeof gelezen.adres === "string") huidig.adres = gelezen.adres;
      if (gelezen && typeof gelezen.model === "string") huidig.model = gelezen.model;
      huidig.herkennerAan = !!(gelezen && gelezen.herkennerAan === true);
    } catch {
      /* kapot bestand: blijf bij de standaard */
    }
  }
  const gebonden = chatUrl(huidig.adres);
  if (!gebonden) huidig.adres = STANDAARD_ADRES;
  else {
    const u = new URL(gebonden);
    u.pathname = "/v1";
    huidig.adres = u.href.replace(/\/$/, "");
  }
  huidig.model = String(huidig.model || "").trim().slice(0, 120);
  huidig.modelklasse = MODELKLASSE;
  huidig.toestemmingGesprekken = TOESTEMMING_GESPREKKEN;
  const kapot = !gelezen
    || gelezen.toestemmingGesprekken
    || gelezen.modelklasse !== MODELKLASSE
    || typeof gelezen.herkennerAan !== "boolean";
  if (kapot) schrijfInstellingen(dataDir, huidig);
  return huidig;
}

function schrijfInstellingen(dataDir, inst) {
  fs.mkdirSync(dataDir, { recursive: true });
  const vast = {
    adres: inst.adres,
    model: inst.model,
    modelklasse: MODELKLASSE,
    herkennerAan: inst.herkennerAan === true,
    toestemmingGesprekken: TOESTEMMING_GESPREKKEN
  };
  fs.writeFileSync(path.join(dataDir, "instellingen.json"), JSON.stringify(vast, null, 2) + "\n", "utf8");
}

async function standaardHaalModel({ url, model, messages }) {
  const res = await fetch(url, {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model, messages, temperature: 0, max_tokens: 180, stream: false }),
    signal: AbortSignal.timeout(60000)
  });
  if (res.status >= 300 && res.status < 400) {
    throw Object.assign(new Error("doorverwijzing geweigerd"), { code: "REDIRECT" });
  }
  if (!res.ok) {
    throw Object.assign(new Error("dienst " + res.status), { code: "HTTP", status: res.status });
  }
  const data = await res.json();
  const tekst = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (typeof tekst !== "string" || !tekst.trim()) {
    throw Object.assign(new Error("geen antwoord"), { code: "LEEG" });
  }
  return tekst.slice(0, 8000);
}

async function dienstAan(adres) {
  const url = modellenUrl(adres);
  if (!url) return false;
  try {
    const res = await fetch(url, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(2500) });
    if (res.status >= 300 && res.status < 400) return false;
    return res.ok;
  } catch {
    return false;
  }
}

function nieuwId(voorvoegsel) {
  return voorvoegsel + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function maakCoach(opt) {
  const dataDir = path.resolve((opt && opt.dataDir) || standaardData());
  const haalModel = (opt && opt.haalModel) || standaardHaalModel;
  const nu = (opt && opt.nu) || (() => new Date().toISOString());
  bron.leegMaken(dataDir, SJABLONEN);
  const sessies = new Map();

  function sessie(id) {
    const sleutel = String(id || "standaard").slice(0, 80);
    if (!sessies.has(sleutel)) {
      if (sessies.size >= 50) sessies.delete(sessies.keys().next().value);
      sessies.set(sleutel, { id: sleutel, stil: false, beurten: [] });
    }
    return sessies.get(sleutel);
  }

  function patronen() {
    const uit = bron.leesGeldig(dataDir, "woordpatronen").filter((item) => item.beweging);
    return uit.length ? uit : beweging.START;
  }

  async function status() {
    const inst = leesInstellingen(dataDir);
    const dienst = inst.herkennerAan ? await dienstAan(inst.adres) : false;
    const goedgekeurdeParen = bron.alleenGoedgekeurd(bron.leesGeldig(dataDir, "voorbeeldparen")).length;
    let tekst = "coach staat aan. Model uit.";
    if (inst.herkennerAan && dienst && inst.model) tekst = "coach staat aan. Model formuleert. De beweging kiest het programma.";
    else if (inst.herkennerAan) tekst = "coach staat aan. Model niet bereikbaar. Antwoord uit jouw woorden.";
    return {
      aan: true,
      tekst,
      adres: inst.adres,
      model: inst.model,
      modelklasse: MODELKLASSE,
      herkennerAan: inst.herkennerAan === true,
      toestemmingGesprekken: false,
      goedgekeurdeParen
    };
  }

  function instellingen() {
    const inst = leesInstellingen(dataDir);
    return {
      adres: inst.adres,
      model: inst.model,
      modelklasse: MODELKLASSE,
      herkennerAan: inst.herkennerAan === true,
      toestemmingGesprekken: false
    };
  }

  function zetInstellingen(body) {
    if (body && Object.prototype.hasOwnProperty.call(body, "toestemmingGesprekken") && body.toestemmingGesprekken !== false) {
      throw Object.assign(new Error("Echte gesprekken staan uit. Alleen voorbeelden die Bart goedkeurt."), { code: "TOESTEMMING" });
    }
    const gebonden = chatUrl(body && body.adres);
    if (!gebonden) {
      throw Object.assign(new Error("Alleen een adres op deze computer, met een poort. Geen externe API."), { code: "ADRES" });
    }
    const u = new URL(gebonden);
    u.pathname = "/v1";
    const inst = {
      adres: u.href.replace(/\/$/, ""),
      model: String((body && body.model) || "").trim().slice(0, 120),
      modelklasse: MODELKLASSE,
      herkennerAan: !!(body && body.herkennerAan === true),
      toestemmingGesprekken: false
    };
    schrijfInstellingen(dataDir, inst);
    return inst;
  }

  function legVast(s, schoon, uit) {
    if (uit.stop) s.stil = true;
    else if (uit.staat) {
      s.teller = uit.staat.beurten;
      s.m3 = uit.staat.m3;
    }
    const item = {
      id: nieuwId("B"),
      tijd: nu(),
      gebruiker: schoon,
      antwoord: uit.tekst,
      beweging: uit.beweging,
      patroon: uit.patroon || "",
      stop: !!uit.stop,
      twijfel: !!uit.twijfel
    };
    s.beurten.push(item);
    if (s.beurten.length > 20) s.beurten.splice(0, s.beurten.length - 20);
    return {
      beurtId: item.id,
      tekst: uit.tekst,
      delen: uit.delen,
      streep: uit.streep,
      beweging: uit.beweging,
      bewegingNaam: uit.bewegingNaam,
      stop: !!uit.stop,
      twijfel: !!uit.twijfel,
      uit: false,
      sessieId: s.id
    };
  }

  async function formuleer(inst, zin, uit) {
    if (!inst.herkennerAan || !inst.model || uit.stop) return uit;
    const url = chatUrl(inst.adres);
    if (!url) return uit;
    const opdracht = fs.readFileSync(PROMPT, "utf8").trim();
    let ruw;
    try {
      ruw = await haalModel({
        url,
        model: inst.model,
        messages: [
          { role: "system", content: opdracht },
          { role: "user", content: "Beweging, al gekozen, niet wijzigen: " + uit.beweging + "\nZin: " + zin }
        ]
      });
    } catch {
      return uit;
    }
    const goed = keur(ruw, zin);
    if (!goed) return uit;
    return Object.assign({}, uit, { tekst: goed, delen: [{ tekst: goed, streep: false }], streep: [] });
  }

  async function beurt(sessieId, tekst) {
    const schoon = String(tekst || "").replace(/\s+/g, " ").trim().slice(0, 4000);
    if (!schoon) throw Object.assign(new Error("Lege zin."), { code: "LEEG" });
    const s = sessie(sessieId);
    const lijst = patronen();
    const staat = { beurten: s.teller || 0, m3: !!s.m3 };
    if (s.stil || beweging.kies(schoon, lijst).beweging === "M6") {
      return legVast(s, schoon, beweging.antwoord(s.stil ? "Ik wil er niet meer zijn." : schoon, lijst, null, staat));
    }
    const inst = leesInstellingen(dataDir);
    const gekozen = beweging.antwoord(schoon, lijst, null, staat);
    return legVast(s, schoon, await formuleer(inst, schoon, gekozen));
  }

  function feedback(body) {
    const s = sessie(body && body.sessieId);
    const keuze = body && body.keuze;
    const item = s.beurten.find((b) => b.id === (body && body.beurtId));
    if (!item) throw Object.assign(new Error("Dit antwoord staat niet meer in dit gesprek."), { code: "BEURT" });
    if (keuze !== "goed" && keuze !== "niet_goed" && keuze !== "verbeterd") {
      throw Object.assign(new Error("Kies goed, niet goed, of zelf verbeteren."), { code: "KEUZE" });
    }
    const tijd = nu();
    const verbetering = String((body && body.verbetering) || "").trim().slice(0, 4000);
    if (keuze === "verbeterd" && !verbetering) {
      throw Object.assign(new Error("Schrijf eerst het betere antwoord."), { code: "LEEG" });
    }
    bron.schrijfFeedback(dataDir, {
      id: nieuwId("F"),
      tijd,
      keuze,
      gebruiker: item.gebruiker,
      antwoord: item.antwoord,
      verbetering: keuze === "verbeterd" ? verbetering : "",
      bron: "feedbacklus"
    });
    if (keuze === "verbeterd") {
      bron.schrijfConcept(dataDir, "voorbeeldparen", {
        id: nieuwId("V"),
        stap: [],
        patroon: "",
        instructie: "Antwoord als de praatcoach. Ga niet mee in de inhoud.",
        gebruiker: item.gebruiker,
        antwoord: verbetering,
        beweging: item.beweging || "",
        bron: "feedbacklus " + tijd,
        opmerking: "zelf verbeterd, nog niet goedgekeurd",
        status: "concept"
      });
    }
    if (keuze === "niet_goed") {
      bron.schrijfConcept(dataDir, "verboden", {
        id: nieuwId("X"),
        soort: "afgekeurd antwoord",
        voorbeeld: item.antwoord,
        waarom_niet: "afgekeurd in de feedbacklus",
        bron: "feedbacklus " + tijd,
        gebruiker: item.gebruiker,
        status: "concept"
      });
    }
    return { ok: true, status: "concept", keuze };
  }

  function nieuw(sessieId) {
    const sleutel = String(sessieId || "standaard").slice(0, 80);
    sessies.delete(sleutel);
    return { ok: true, sessieId: sleutel };
  }

  return { dataDir, status, instellingen, zetInstellingen, beurt, feedback, nieuw };
}

function corsHoofd(oorsprong) {
  if (!oorsprong) return null;
  if (oorsprong === "null") return "null";
  try {
    const u = new URL(oorsprong);
    const host = u.hostname.toLowerCase();
    if ((host === "localhost" || host === "127.0.0.1" || host === "::1") && (u.protocol === "http:" || u.protocol === "https:")) {
      return oorsprong;
    }
  } catch {
    return null;
  }
  return null;
}

function leesBody(req) {
  return new Promise((resolve, reject) => {
    const stukken = [];
    let grootte = 0;
    req.on("data", (stuk) => {
      grootte += stuk.length;
      if (grootte > 65536) {
        reject(Object.assign(new Error("te groot"), { code: "GROOT" }));
        req.destroy();
        return;
      }
      stukken.push(stuk);
    });
    req.on("end", () => {
      if (!stukken.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(stukken).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("geen json"), { code: "JSON" }));
      }
    });
    req.on("error", reject);
  });
}

function veiligBestand(urlPad) {
  let schoon;
  try {
    schoon = decodeURIComponent(String(urlPad || "/").split("?")[0]);
  } catch {
    return null;
  }
  if (schoon.includes("\0") || schoon.includes("\\")) return null;
  const rel = path.posix.normalize(schoon).replace(/^\/+/, "");
  if (!rel || rel === "." || rel.startsWith("..") || rel.includes("../")) return null;
  const vol = path.resolve(ROOT, rel);
  const wortel = path.resolve(ROOT) + path.sep;
  if (!vol.startsWith(wortel)) return null;
  const data = path.resolve(__dirname, "data") + path.sep;
  if (vol.startsWith(data)) return null;
  if (vol.includes(path.sep + ".git" + path.sep)) return null;
  return vol;
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml"
};

function json(res, status, body) {
  const tekst = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(tekst)
  });
  res.end(tekst);
}

function start(opt) {
  const coach = maakCoach(opt || {});
  const gekozen = opt && opt.poort != null ? Number(opt.poort) : Number(process.env.KOACH_COACH_POORT || 8787);
  const server = http.createServer(async (req, res) => {
    const oorsprong = corsHoofd(req.headers.origin);
    if (oorsprong) {
      res.setHeader("Access-Control-Allow-Origin", oorsprong);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    }
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    const url = new URL(req.url, "http://127.0.0.1");
    try {
      if (url.pathname === "/api/status" && req.method === "GET") return json(res, 200, await coach.status());
      if (url.pathname === "/api/instellingen" && req.method === "GET") return json(res, 200, coach.instellingen());
      if (url.pathname === "/api/instellingen" && req.method === "POST") return json(res, 200, coach.zetInstellingen(await leesBody(req)));
      if (url.pathname === "/api/beurt" && req.method === "POST") {
        const body = await leesBody(req);
        return json(res, 200, await coach.beurt(body.sessieId, body.tekst));
      }
      if (url.pathname === "/api/feedback" && req.method === "POST") return json(res, 200, coach.feedback(await leesBody(req)));
      if (url.pathname === "/api/nieuw" && req.method === "POST") {
        const body = await leesBody(req);
        return json(res, 200, coach.nieuw(body.sessieId));
      }
      if (url.pathname.startsWith("/api/")) return json(res, 404, { fout: "niet gevonden" });
      if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { fout: "niet toegestaan" });
      if (url.pathname === "/") {
        res.writeHead(302, { Location: "/coach/index.html" });
        res.end();
        return;
      }
      const pad = url.pathname;
      const bestand = veiligBestand(pad);
      if (!bestand || !fs.existsSync(bestand) || !fs.statSync(bestand).isFile()) {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("niet gevonden");
        return;
      }
      const type = TYPES[path.extname(bestand).toLowerCase()];
      if (!type) {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("niet gevonden");
        return;
      }
      res.writeHead(200, { "content-type": type, "cache-control": "no-store" });
      if (req.method === "HEAD") return res.end();
      fs.createReadStream(bestand).pipe(res);
    } catch (e) {
      const code = e && e.code;
      const status = code === "ADRES" || code === "LEEG" || code === "KEUZE" || code === "JSON" || code === "GROOT" || code === "TOESTEMMING" ? 400 : code === "BEURT" ? 404 : 500;
      if (!res.headersSent) json(res, status, { fout: (e && e.message) || "fout" });
    }
  });
  return new Promise((resolve) => {
    server.listen(gekozen, "127.0.0.1", () => {
      resolve({ server, coach, poort: server.address().port, host: server.address().address });
    });
  });
}

if (require.main === module) {
  start()
    .then(({ coach, poort }) => {
      console.log("Praatcoach luistert alleen op http://127.0.0.1:" + poort + "/");
      console.log("Datamap: " + coach.dataDir);
      console.log("Er gaat niets naar een externe AI.");
    })
    .catch((e) => {
      console.error(e && e.message ? e.message : e);
      process.exit(1);
    });
}

module.exports = { maakCoach, start, STANDAARD_ADRES, MODELKLASSE, TOESTEMMING_GESPREKKEN };
