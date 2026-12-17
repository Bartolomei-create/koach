"use strict";
const fs = require("fs");
const path = require("path");
const K = require("./model.js");

let n = 0;
function eq(a, b, msg) {
  n++;
  const ja = JSON.stringify(a), jb = JSON.stringify(b);
  if (ja !== jb) {
    console.error("FOUT:", msg || "", "\n", ja, "\n", jb);
    process.exit(1);
  }
}
function ok(cond, msg) {
  n++;
  if (!cond) {
    console.error("FOUT:", msg || "verwacht waar");
    process.exit(1);
  }
}

eq(K.STAPPEN.map(s => s.id), ["binnenkomst", "dossier", "opdracht", "reactie", "fase", "concept"], "zes stappen, in deze volgorde");
eq(K.STAPPEN.map(s => s.label), ["Binnenkomst", "Dossier", "Opdracht", "Reactie", "Fase", "Concept"], "labels");
eq(K.STAPPEN[0].bij, "Cal.com, WhatsApp, telefoon of mail", "binnenkomst noemt de vier deuren");
eq(K.STAPPEN[1].bij, "Cirqll-kaart en Box-map", "dossier");
eq(K.STAPPEN[2].bij, "als Cirqll-taak", "opdracht");
eq(K.STAPPEN[3].bij, "gekoppeld aan het dossier", "reactie");
eq(K.STAPPEN[4].bij, "", "fase heeft geen extra zin");
eq(K.STAPPEN[5].bij, "klaar voor Barts akkoord", "concept wacht op akkoord");

const leegBestand = JSON.parse(fs.readFileSync(path.join(__dirname, "reis.json"), "utf8"));
const leeg = K.zicht(leegBestand);
eq(leeg.map(s => s.plekTekst), ["leeg", "leeg", "leeg", "leeg", "leeg", "leeg"], "elke plek mag leeg zijn");
ok(leeg.every(s => s.leeg && !s.hangt), "lege reis hangt nergens");
eq(K.normReis(leegBestand).schema, "klantreis/1", "schema blijft staan");

const niets = K.zicht(null);
eq(niets.map(s => s.id), K.STAPPEN.map(s => s.id), "zonder gegevens blijven de zes stappen");

const vol = K.normReis({
  schema: "klantreis/1",
  herkomst: "test",
  stappen: [
    { id: "concept", plek: { bezet: true, hangt: false, noot: "bewaar" }, extra: "blijft" },
    { id: "fase", plek: { hangt: true, naam: "niet-tonen" } },
    { id: "onbekend", titel: "andere stap", plek: { bezet: true } }
  ]
});
eq(vol.herkomst, "test", "onbekend veld op de reis blijft");
eq(vol.stappen.find(s => s.id === "concept").extra, "blijft", "onbekend veld op een stap blijft");
eq(vol.stappen.find(s => s.id === "concept").plek.noot, "bewaar", "onbekend veld op een plek blijft");
eq(vol.stappen.map(s => s.id), K.STAPPEN.map(s => s.id), "volgorde blijft de zes labels");
eq(vol.stappenOnbekend.map(s => s.id), ["onbekend"], "een andere stap blijft bewaard en wordt geen label");
eq(vol.stappen.find(s => s.id === "fase").label, "Fase", "label komt niet uit de invoer");

const z = K.zicht(vol);
eq(z.find(s => s.id === "fase").hangt, true, "fase blijft hangen");
eq(z.find(s => s.id === "fase").plekTekst, "blijft hangen", "markering");
eq(z.find(s => s.id === "fase").leeg, false, "hangen vult de plek, zonder naam");
eq(z.find(s => s.id === "concept").plekTekst, "staat hier", "bezet zonder hangen");
eq(z.find(s => s.id === "concept").hangt, false, "concept hangt niet");
ok(z.filter(s => s.id !== "fase" && s.id !== "concept").every(s => s.leeg && !s.hangt), "de andere plekken blijven leeg");
ok(!JSON.stringify(z).includes("niet-tonen"), "zicht toont geen naam");
ok(!JSON.stringify(z).includes("andere stap"), "zicht toont geen onbekende stap");

const leegHang = K.zicht({ stappen: [{ id: "reactie", plek: { bezet: false, hangt: false } }] });
eq(leegHang.find(s => s.id === "reactie").leeg, true, "expliciet leeg blijft leeg");
eq(leegHang.find(s => s.id === "reactie").hangt, false, "lege plek krijgt geen markering");

const geschud = K.zicht({ stappen: [{ id: "concept", plek: null }, { id: "binnenkomst", plek: { bezet: true } }] });
eq(geschud[0].id, "binnenkomst", "binnenkomst blijft de eerste stap");
eq(geschud[0].plekTekst, "staat hier", "binnenkomst kan bezet zijn");
eq(geschud[5].id, "concept", "concept blijft de laatste stap");

const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
const blok = html.slice(html.indexOf('id="klantreis"'), html.indexOf('aria-label="Lijnenkaart"'));
ok(blok.length > 80, "de klantreis staat op het bord, vóór de lijnenkaart");
for (const s of K.STAPPEN) {
  ok(blok.includes('data-stap="' + s.id + '"'), "stap " + s.id + " staat op het bord");
  ok(blok.includes(s.label), "label " + s.label + " staat op het bord");
  if (s.bij) ok(blok.includes(s.bij), "bijzin van " + s.id + " staat op het bord");
}
eq((blok.match(/data-plek="leeg"/g) || []).length, 6, "zes lege plekken");
ok(blok.includes("blijft hangen"), "de markering is benoemd");
ok(!/mailto:|verstuur|naam=|@/.test(blok), "de strook stuurt niets en noemt geen adres");
ok(!/igsa-20261217-mailmotor-strak/.test(blok), "de klantreis is niet het mailmotor-kaartje");

ok(html.includes('id="plan"'), "plan blijft");
ok(html.includes('id="lnkArch"'), "archief blijft");
ok(html.includes('id="dlgBlad"'), "focus blijft");
ok(html.includes('class="bladfocus"'), "focusblad blijft");
ok(fs.existsSync(path.join(__dirname, "../vastgoed/index.html")), "vastgoedbord blijft");
ok(fs.existsSync(path.join(__dirname, "../vastgoed/model.js")), "vastgoedmodel blijft");
ok(html.includes('id="tbSkelet"') && html.includes('id="tbKaartje"'), "bestaande knoppen blijven");

const reisTekst = fs.readFileSync(path.join(__dirname, "reis.json"), "utf8");
ok(!/naam|@|lennep|jan |piet /i.test(reisTekst), "sjabloon heeft geen klantinhoud");

console.log("ok", n);
