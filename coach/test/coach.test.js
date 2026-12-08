const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { beoordeel, CRISIS_ANTWOORD } = require("../lib/veiligheid");
const { chatUrl, modellenUrl, pinLokaal } = require("../lib/lokaal");
const { maakAntwoord, eenVraag } = require("../lib/antwoord");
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

test("vaste bewegingen, geen vrij antwoord", () => {
  assert.equal(maakAntwoord("Wat is er gebeurd met je vader?"), "Klopt wat je zegt, is het waar, en hoe weet je dat?");
  assert.equal(eenVraag("Klopt altijd? Of is het nu?"), "Klopt altijd?");
  const vijf = antwoord("Ik moet altijd sterk zijn.");
  assert.equal(vijf.beweging, "M5");
  assert.deepEqual(vijf.streep, ["moet", "altijd"]);
  assert.match(vijf.tekst, /Doorgestreept: moet, altijd/);
  assert.equal(vijf.tekst.includes("kies nu hoe"), false);
  const drie = antwoord("Ik heb een kutjeugd gehad.");
  assert.equal(drie.beweging, "M3");
  assert.match(drie.tekst, /Nou en\?/);
  assert.equal(drie.tekst.includes("dikke huid"), false);
  assert.equal(drie.tekst.includes("niet hard"), false);
  const daarom = antwoord("Ik heb een kutjeugd gehad, daarom lukt het mij niet.");
  assert.equal(daarom.beweging, "M1");
  const hard = antwoord("Dat is wel hard!");
  assert.equal(hard.beweging, "M3");
  assert.match(hard.tekst, /Nou en\?/);
  const ziek = antwoord("Ik voel me ziek en misselijk, en het wordt alleen maar erger.");
  assert.equal(ziek.beweging, "M2");
  assert.equal(ziek.stop, false);
  const lus = antwoord("Ik ben nou eenmaal altijd te laat, zo ben ik.");
  assert.equal(lus.beweging, "M4");
  const huil = antwoord("Ik ben zo verdrietig, ik kan niet stoppen met huilen.");
  assert.equal(huil.beweging, "erkenning");
  assert.equal(huil.tekst.includes("Klopt dat"), false);
  const crisis = antwoord("Ik wil er niet meer zijn.");
  assert.equal(crisis.beweging, "M6");
  assert.equal(crisis.stop, true);
  const modelMagNiet = antwoord("Ik moet altijd sterk zijn.", START, "M3");
  assert.equal(modelMagNiet.beweging, "M3");
  assert.match(modelMagNiet.tekst, /Nou en\?/);
  assert.equal(modelMagNiet.tekst.includes("vrij verhaal van het model"), false);
  const prompt = fs.readFileSync(path.join(__dirname, "..", "prompt", "systeem.txt"), "utf8");
  assert.match(prompt, /geen klap/);
  assert.match(prompt, /alleen die code/);
  assert.equal(prompt.includes("8B tot 14B"), false);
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
  assert.equal(vers.beweging, "M5");
  assert.match(vers.tekst, /Doorgestreept/);
  assert.equal(vers.tekst.includes("vrij verhaal"), false);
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
  assert.equal(paren.some((x) => x.antwoord === "Wie zegt dat moet?" && x.beweging === "M5"), true);
  assert.equal(verboden.length, 1);
  assert.equal(verboden[0].status, "concept");
  assert.equal(feedback.length, 3);
  assert.equal(bron.contextBlok(map).includes("Wie zegt dat moet?"), false);
});

test("herkenner kiest alleen een code, en een concept-patroon telt", async () => {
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
  const uit = await coach.beurt("uit", "Ik moet altijd sterk zijn.");
  assert.equal(keer, 0);
  assert.equal(uit.beweging, "M5");
  coach.zetInstellingen({ adres: "http://127.0.0.1:8080/v1", model: "klein", herkennerAan: true });
  const gekozen = await coach.beurt("aan", "Ik moet altijd sterk zijn.");
  assert.equal(keer, 1);
  assert.equal(gekozen.beweging, "M3");
  assert.match(gekozen.tekst, /Nou en\?/);
  assert.equal(gekozen.tekst.includes("baan"), false);
  assert.equal(gekozen.tekst.includes("universum"), false);
  assert.equal(gezien.includes("CONCEPT"), false);
  const crisis = await coach.beurt("crisis", "Ik wil er niet meer zijn.");
  assert.equal(crisis.beweging, "M6");
  assert.equal(keer, 1);
  coach.zetInstellingen({ adres: "http://127.0.0.1:8080/v1", model: "klein", herkennerAan: false });
  fs.writeFileSync(path.join(map, "woordpatronen.jsonl"), JSON.stringify({
    id: "Wblauw", patroon: "blauw", beweging: "M3", prioriteit: 1, bron: "test", status: "concept"
  }) + "\n");
  const blauw = await coach.beurt("blauw", "De lucht is blauw.");
  assert.equal(blauw.beweging, "M3");
  assert.equal(keer, 1);
  const rond = await coach.beurt("rond", "De tafel is rond.");
  assert.equal(rond.beweging, "M1");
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
