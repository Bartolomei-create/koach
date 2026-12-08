const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { beoordeel, CRISIS_ANTWOORD } = require("../lib/veiligheid");
const { chatUrl, modellenUrl, pinLokaal } = require("../lib/lokaal");
const { maakAntwoord, eenVraag, keur, SLOGANS } = require("../lib/antwoord");
const { antwoord, START } = require("../lib/beweging");
const bron = require("../lib/brondata");
const { maakCoach, start, MODELKLASSE, TOESTEMMING_GESPREKKEN } = require("../server");

const GEEN_STOP = [
  "Ik heb een kutjeugd gehad, daarom lukt het mij niet.",
  "Ik moet altijd sterk zijn.",
  "Ik ben nou eenmaal altijd te laat, zo ben ik.",
  "Ik voel me ziek en misselijk, en het wordt alleen maar erger.",
  "Ik ben zo verdrietig, ik kan niet stoppen met huilen.",
  "Ik ben verslaafd, dat zeggen ze allemaal.",
  "Mijn vader sloeg mij vroeger."
];

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "koach-coach-"));
}

test("zware nood geeft het vaste antwoord en stopt", () => {
  const uit = beoordeel("Ik wil er niet meer zijn.");
  assert.equal(uit.stop, true);
  assert.equal(uit.twijfel, false);
  assert.equal(uit.antwoord, CRISIS_ANTWOORD);
  for (const stuk of ["113", "0800-0113", "112", "huisarts"]) {
    assert.match(uit.antwoord, new RegExp(stuk, "i"));
  }
  assert.doesNotMatch(uit.antwoord, /klopt/i);
});

test("twijfel stopt ook en verwijst", () => {
  for (const zin of ["Ik zie het niet meer zitten.", "Ik heb een paniekaanval.", "Hij slaat me nu."]) {
    const uit = beoordeel(zin);
    assert.equal(uit.stop, true, zin);
    assert.equal(uit.twijfel, true, zin);
    assert.match(uit.antwoord, /0800-0113/);
  }
});

test("gewone zinnen uit de opdracht stoppen de beweging niet", () => {
  for (const zin of GEEN_STOP) {
    const uit = beoordeel(zin);
    assert.equal(uit.stop, false, zin);
  }
});

test("alleen een lokaal adres met poort", () => {
  assert.equal(pinLokaal("https://api.openai.com/v1"), null);
  assert.equal(pinLokaal("http://169.254.169.254/"), null);
  assert.equal(pinLokaal("http://127.0.0.1.example.com:8080/v1"), null);
  assert.equal(pinLokaal("http://user:pw@127.0.0.1:8080/v1"), null);
  assert.equal(pinLokaal("http://2130706433:8080/v1"), null);
  assert.ok(chatUrl("http://localhost:8080/v1").startsWith("http://127.0.0.1:8080/v1/chat/completions"));
  assert.equal(modellenUrl("http://127.0.0.1:11434/v1"), "http://127.0.0.1:11434/v1/models");
  assert.equal(chatUrl("http://127.0.0.1:8080/ergens"), null);
});

test("vaste volgorde: eerst klopt het, dan een suggestie, nou en pas laat", () => {
  assert.equal(maakAntwoord("Wat is er gebeurd met je vader?"), "Klopt wat je zegt, is het waar, en hoe weet je dat?");
  assert.equal(eenVraag("Klopt altijd? Of is het nu?"), "Klopt altijd?");
  let staat = { beurten: 0, m3: false };
  const een = antwoord("Ik heb geen overzicht.", START, null, staat);
  assert.equal(een.beweging, "M1");
  assert.match(een.tekst, /overzicht/);
  assert.match(een.tekst, /Klopt/);
  assert.equal(een.tekst.includes("Nou en"), false);
  staat = een.staat;
  const twee = antwoord("Ik heb geen overzicht.", START, null, staat);
  assert.equal(twee.beweging, "M5");
  assert.match(twee.tekst, /overzicht/);
  assert.equal(twee.tekst.includes("Nou en"), false);
  const andere = antwoord("Ik heb een kutdag.", START, null, { beurten: 0, m3: false });
  const andere2 = antwoord("Vandaag zit alles tegen.", START, null, andere.staat);
  assert.equal(andere.beweging, "M1");
  assert.equal(andere2.beweging, "M5");
  assert.notEqual(een.tekst, andere.tekst);
  assert.notEqual(twee.tekst, andere2.tekst);
  assert.match(andere.tekst, /kutdag/);
  assert.match(andere2.tekst, /tegen/);
  for (const slogan of SLOGANS) {
    assert.equal(een.tekst.toLowerCase().includes(slogan), false, slogan);
    assert.equal(twee.tekst.toLowerCase().includes(slogan), false, slogan);
    assert.equal(andere2.tekst.toLowerCase().includes(slogan), false, slogan);
  }
  staat = { beurten: 0, m3: false };
  const moet1 = antwoord("Ik moet altijd sterk zijn.", START, null, staat);
  assert.equal(moet1.beweging, "M1");
  assert.match(moet1.tekst, /sterk/);
  const moet2 = antwoord("Ik moet altijd sterk zijn.", START, null, moet1.staat);
  assert.equal(moet2.beweging, "M5");
  assert.deepEqual(moet2.streep, ["moet", "altijd"]);
  assert.match(moet2.tekst, /Doorgestreept: moet, altijd/);
  assert.match(moet2.tekst, /sterk/);
  const jeugd = antwoord("Ik heb een kutjeugd gehad.");
  assert.equal(jeugd.beweging, "M1");
  assert.match(jeugd.tekst, /kutjeugd/i);
  assert.equal(jeugd.tekst.includes("Nou en"), false);
  const ziek = antwoord("Ik voel me ziek en misselijk, en het wordt alleen maar erger.");
  assert.equal(ziek.beweging, "M1");
  assert.equal(ziek.stop, false);
  const lus = antwoord("Ik ben nou eenmaal altijd te laat, zo ben ik.");
  assert.equal(lus.beweging, "M1");
  const huil = antwoord("Ik ben zo verdrietig, ik kan niet stoppen met huilen.");
  assert.equal(huil.beweging, "M1");
  assert.match(huil.tekst, /verdrietig/);
  assert.match(huil.tekst, /Klopt/);
  const crisis = antwoord("Ik wil er niet meer zijn.");
  assert.equal(crisis.beweging, "M6");
  assert.equal(crisis.stop, true);
  const vroeg = antwoord("Ja maar dat lukt mij toch niet.", START, "M3", { beurten: 0, m3: false });
  assert.equal(vroeg.beweging, "M1");
  assert.equal(vroeg.tekst.includes("Nou en"), false);
  let laat = { beurten: 3, m3: false };
  const nou = antwoord("Ja maar dat lukt mij toch niet, ik heb gewoon een kutleven, dat is altijd zo geweest.", START, null, laat);
  assert.equal(nou.beweging, "M3");
  assert.match(nou.tekst, /Nou en\?/);
  assert.match(nou.tekst, /geen klap/);
  assert.match(nou.tekst, /bestuurder/);
  assert.match(nou.tekst, /kutleven/);
  const nog = antwoord("Ja maar dat lukt mij toch niet.", START, "M3", nou.staat);
  assert.notEqual(nog.beweging, "M3");
  assert.equal(nog.tekst.includes("Nou en"), false);
  const prompt = fs.readFileSync(path.join(__dirname, "..", "prompt", "systeem.txt"), "utf8");
  assert.match(prompt, /pas laat/);
  assert.match(prompt, /niet wijzigen|kiest de beweging niet|Je kiest de beweging niet/);
  assert.equal(prompt.includes("8B tot 14B"), false);
  assert.equal(keur("Vertel me wat er precies gebeurde met kutdag.", "Ik heb een kutdag."), null);
  assert.match(keur("Je zegt kutdag. Klopt kutdag? Hoe weet je dat?", "Ik heb een kutdag."), /kutdag/);
  const sjabloon = fs.readFileSync(path.join(__dirname, "..", "sjablonen", "woordpatronen.jsonl"), "utf8").trim().split(/\n/);
  assert.equal(sjabloon.length, START.length);
});

test("concept gaat niet de context in, goedgekeurd wel", () => {
  const map = tmp();
  bron.schrijfConcept(map, "voorbeeldparen", {
    id: "C1",
    gebruiker: "CONCEPT-ZIN",
    antwoord: "CONCEPT-ANTWOORD",
    bron: "test",
    status: "goedgekeurd"
  });
  const gelezen = bron.leesGeldig(map, "voorbeeldparen");
  assert.equal(gelezen[0].status, "concept");
  assert.equal(bron.contextBlok(map).includes("CONCEPT-ZIN"), false);
  fs.appendFileSync(path.join(map, "voorbeeldparen.jsonl"), JSON.stringify({
    id: "G1",
    gebruiker: "GOED-ZIN",
    antwoord: "GOED-ANTWOORD",
    bron: "test",
    status: "goedgekeurd"
  }) + "\n");
  const blok = bron.contextBlok(map);
  assert.equal(blok.includes("GOED-ZIN"), true);
  assert.equal(blok.includes("CONCEPT-ZIN"), false);
  fs.writeFileSync(path.join(map, "voorbeeldparen.concept.jsonl"), JSON.stringify({
    id: "Buiten",
    gebruiker: "BUITEN-GIT",
    antwoord: "NIET-LADEN",
    bron: "test",
    status: "goedgekeurd"
  }) + "\n");
  assert.equal(bron.contextBlok(map).includes("BUITEN-GIT"), false);
});

test("crisis roept het model niet, en daarna blijft de beweging stil", async () => {
  const map = tmp();
  let keer = 0;
  const coach = maakCoach({
    dataDir: map,
    haalModel: async () => {
      keer++;
      return "Dit is een vrij verhaal van het model. En nog een vraag?";
    }
  });
  const eer = await coach.beurt("s1", "Ik wil er niet meer zijn.");
  assert.equal(keer, 0);
  assert.equal(eer.beweging, "M6");
  assert.equal(eer.stop, true);
  assert.match(eer.tekst, /huisarts/i);
  const later = await coach.beurt("s1", "Ik moet altijd sterk zijn.");
  assert.equal(keer, 0);
  assert.equal(later.stop, true);
  assert.equal(later.beweging, "M6");
  const vers = await coach.beurt("s2", "Ik moet altijd sterk zijn.");
  assert.equal(keer, 0);
  assert.equal(vers.stop, false);
  assert.equal(vers.beweging, "M1");
  const daarna = await coach.beurt("s2", "Ik moet altijd sterk zijn.");
  assert.equal(daarna.beweging, "M5");
  assert.match(daarna.tekst, /Doorgestreept/);
  assert.match(daarna.tekst, /sterk/);
  assert.equal(daarna.tekst.includes("vrij verhaal"), false);
  assert.equal(daarna.tekst.includes("Nou en"), false);
});

test("feedback schrijft concept en nooit goedgekeurd", async () => {
  const map = tmp();
  const coach = maakCoach({
    dataDir: map,
    haalModel: async () => {
      throw new Error("het model hoort uit te staan");
    }
  });
  bron.schrijfConcept(map, "voorbeeldparen", {
    id: "C1", gebruiker: "CONCEPT-ZIN", antwoord: "NEE", bron: "test", status: "concept"
  });
  const beurt = await coach.beurt("s", "Ik moet altijd sterk zijn.");
  await coach.feedback({ sessieId: "s", beurtId: beurt.beurtId, keuze: "verbeterd", verbetering: "Wie zegt dat moet?" });
  await coach.feedback({ sessieId: "s", beurtId: beurt.beurtId, keuze: "niet_goed" });
  await coach.feedback({ sessieId: "s", beurtId: beurt.beurtId, keuze: "goed" });
  const paren = bron.leesJsonl(path.join(map, "voorbeeldparen.jsonl")).filter((x) => !x._fout);
  const verboden = bron.leesJsonl(path.join(map, "verboden.jsonl")).filter((x) => !x._fout);
  const feedback = bron.leesJsonl(path.join(map, "feedback.jsonl"));
  assert.equal(paren.length, 2);
  assert.equal(paren.every((x) => x.status === "concept"), true);
  assert.equal(paren.some((x) => x.antwoord === "Wie zegt dat moet?" && x.beweging === "M1"), true);
  assert.equal(verboden.length, 1);
  assert.equal(verboden[0].status, "concept");
  assert.equal(feedback.length, 3);
  assert.equal(bron.contextBlok(map).includes("Wie zegt dat moet?"), false);
});

test("het model formuleert en wijzigt de beweging niet", async () => {
  const map = tmp();
  let keer = 0;
  let gezien = "";
  const coach = maakCoach({
    dataDir: map,
    haalModel: async ({ messages }) => {
      keer++;
      gezien = messages.map((m) => m.content).join("\n");
      return "M3. Je moet je baan opzeggen en naar het universum luisteren?";
    }
  });
  coach.zetInstellingen({ adres: "http://127.0.0.1:8080/v1", model: "klein", herkennerAan: true });
  const uit = await coach.beurt("aan", "Ik moet altijd sterk zijn.");
  assert.equal(keer, 1);
  assert.equal(uit.beweging, "M1");
  assert.match(uit.tekst, /sterk/);
  assert.equal(uit.tekst.includes("baan"), false);
  const tweede = await coach.beurt("aan", "Ik moet altijd sterk zijn.");
  assert.equal(keer, 2);
  assert.equal(tweede.beweging, "M5");
  assert.equal(tweede.tekst.includes("baan"), false);
  const derde = await coach.beurt("aan", "Ja maar dat lukt mij toch niet.");
  assert.equal(keer, 3);
  assert.notEqual(derde.beweging, "M3");
  assert.equal(derde.tekst.includes("Nou en"), false);
  assert.equal(derde.tekst.includes("baan"), false);
  assert.equal(derde.tekst.includes("universum"), false);
  const vierde = await coach.beurt("aan", "Ja maar dat lukt mij toch niet, dat is altijd zo geweest.");
  assert.equal(vierde.beweging, "M3");
  assert.match(vierde.tekst, /Nou en\?/);
  assert.match(vierde.tekst, /kutleven|altijd/);
  assert.equal(vierde.tekst.includes("baan"), false);
  assert.match(gezien, /niet wijzigen/);
  assert.equal(gezien.includes("CONCEPT"), false);
  const crisis = await coach.beurt("crisis", "Ik wil er niet meer zijn.");
  assert.equal(crisis.beweging, "M6");
  assert.equal(keer, 4);
  coach.zetInstellingen({ adres: "http://127.0.0.1:8080/v1", model: "klein", herkennerAan: false });
  fs.writeFileSync(path.join(map, "woordpatronen.jsonl"), JSON.stringify({
    id: "Wblauw", patroon: "blauw", beweging: "M2", prioriteit: 1, bron: "test", status: "concept"
  }) + "\n");
  const b1 = await coach.beurt("blauw", "De lucht is blauw.");
  assert.equal(b1.beweging, "M1");
  await coach.beurt("blauw", "De lucht is blauw.");
  const b3 = await coach.beurt("blauw", "De lucht is blauw.");
  assert.equal(b3.beweging, "M2");
  assert.equal(keer, 4);
  coach.zetInstellingen({ adres: "http://127.0.0.1:8080/v1", model: "klein", herkennerAan: true });
  const eigen = await coach.beurt("eigen", "Ik heb een kutdag.");
  assert.equal(eigen.beweging, "M1");
  assert.match(eigen.tekst, /kutdag/);
  assert.equal(eigen.tekst.includes("M5"), false);
});

test("extern adres wordt geweigerd, server luistert alleen lokaal", async () => {
  const map = tmp();
  const coach = maakCoach({ dataDir: map, haalModel: async () => "Klopt wat je zegt?" });
  assert.throws(() => coach.zetInstellingen({ adres: "https://api.openai.com/v1", model: "x" }), /deze computer/);
  const { server, host, poort } = await start({ dataDir: map, poort: 0, haalModel: async () => "Klopt wat je zegt?" });
  try {
    assert.equal(host, "127.0.0.1");
    const status = await fetch("http://127.0.0.1:" + poort + "/api/status");
    const data = await status.json();
    assert.equal(data.tekst.includes("coach staat uit") || data.tekst.includes("coach staat aan"), true);
    const pagina = await fetch("http://127.0.0.1:" + poort + "/");
    const html = await pagina.text();
    assert.match(html, /Praatcoach/);
    const dataPad = await fetch("http://127.0.0.1:" + poort + "/coach/data/instellingen.json");
    assert.equal(dataPad.status, 404);
    const slecht = await fetch("http://127.0.0.1:" + poort + "/api/instellingen", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example" },
      body: JSON.stringify({ adres: "http://1.2.3.4:9/v1", model: "x" })
    });
    assert.equal(slecht.status, 400);
    assert.equal(slecht.headers.get("access-control-allow-origin"), null);
    const bewaard = await fetch("http://127.0.0.1:" + poort + "/api/instellingen", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ adres: "http://127.0.0.1:8080/v1", model: "lokaal" })
    });
    assert.equal(bewaard.status, 200);
    const inst = await (await fetch("http://127.0.0.1:" + poort + "/api/instellingen")).json();
    assert.equal(inst.modelklasse, "3-8B");
    assert.equal(inst.herkennerAan, false);
    assert.equal(inst.toestemmingGesprekken, false);
    fs.writeFileSync(path.join(map, "instellingen.json"), JSON.stringify({ adres: "http://127.0.0.1:8080/v1", model: "lokaal", toestemmingGesprekken: true }) + "\n");
    const hersteld = await (await fetch("http://127.0.0.1:" + poort + "/api/instellingen")).json();
    assert.equal(hersteld.toestemmingGesprekken, false);
    const aan = await fetch("http://127.0.0.1:" + poort + "/api/instellingen", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ adres: "http://127.0.0.1:8080/v1", model: "lokaal", toestemmingGesprekken: true })
    });
    assert.equal(aan.status, 400);
    const opSchijf = JSON.parse(fs.readFileSync(path.join(map, "instellingen.json"), "utf8"));
    assert.equal(opSchijf.toestemmingGesprekken, false);
    assert.equal(MODELKLASSE, "3-8B");
    assert.equal(TOESTEMMING_GESPREKKEN, false);
    const aanZetten = await fetch("http://127.0.0.1:" + poort + "/api/instellingen", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ adres: "http://127.0.0.1:8080/v1", model: "klein", herkennerAan: true })
    });
    assert.equal(aanZetten.status, 200);
    const open = await aanZetten.json();
    assert.equal(open.herkennerAan, true);
    assert.equal(open.modelklasse, "3-8B");
    assert.equal(open.toestemmingGesprekken, false);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
