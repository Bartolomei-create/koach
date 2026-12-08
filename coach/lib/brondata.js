const fs = require("fs");
const path = require("path");

const NAMEN = ["principes", "woordpatronen", "voorbeeldparen", "verboden", "eval"];

const VERPLICHT = {
  principes: ["id", "tekst", "bron", "status"],
  woordpatronen: ["id", "patroon", "bron", "status"],
  voorbeeldparen: ["id", "gebruiker", "antwoord", "bron", "status"],
  verboden: ["id", "soort", "voorbeeld", "waarom_niet", "bron", "status"],
  eval: ["id", "gebruiker", "bron", "status", "moet_bevatten", "mag_niet_bevatten"]
};

function mapData(dataDir) {
  return path.resolve(dataDir);
}

function padVan(dataDir, naam) {
  if (!NAMEN.includes(naam)) throw new Error("onbekend bestand");
  return path.join(mapData(dataDir), naam + ".jsonl");
}

function leesJsonl(bestand) {
  if (!fs.existsSync(bestand)) return [];
  const ruw = fs.readFileSync(bestand, "utf8");
  const uit = [];
  const regels = ruw.split(/\r?\n/);
  for (let i = 0; i < regels.length; i++) {
    const regel = regels[i].trim();
    if (!regel) continue;
    try {
      uit.push(JSON.parse(regel));
    } catch {
      uit.push({ _fout: true, _regel: i + 1 });
    }
  }
  return uit;
}

function geldig(naam, item) {
  if (!item || typeof item !== "object" || item._fout) return false;
  const velden = VERPLICHT[naam];
  if (!velden) return false;
  for (const veld of velden) {
    const waarde = item[veld];
    if (waarde == null || waarde === "") return false;
    if (veld === "status" && waarde !== "concept" && waarde !== "goedgekeurd") return false;
    if ((veld === "moet_bevatten" || veld === "mag_niet_bevatten") && !Array.isArray(waarde)) return false;
  }
  return true;
}

function leesGeldig(dataDir, naam) {
  return leesJsonl(padVan(dataDir, naam)).filter((item) => geldig(naam, item));
}

function alleenGoedgekeurd(items) {
  return items.filter((item) => item.status === "goedgekeurd");
}

function kort(waarde, max) {
  return String(waarde == null ? "" : waarde).replace(/\s+/g, " ").trim().slice(0, max);
}

function contextBlok(dataDir) {
  const principes = alleenGoedgekeurd(leesGeldig(dataDir, "principes")).slice(0, 12);
  const patronen = alleenGoedgekeurd(leesGeldig(dataDir, "woordpatronen")).slice(0, 12);
  const paren = alleenGoedgekeurd(leesGeldig(dataDir, "voorbeeldparen")).slice(0, 8);
  const verboden = alleenGoedgekeurd(leesGeldig(dataDir, "verboden")).slice(0, 12);
  const regels = [];
  if (!principes.length && !patronen.length && !paren.length && !verboden.length) {
    return "Er zijn nog geen goedgekeurde items. Verzin geen voorbeeldgesprek.";
  }
  if (principes.length) {
    regels.push("Goedgekeurde principes:");
    for (const item of principes) regels.push("- " + kort(item.id, 40) + ": " + kort(item.tekst, 400));
  }
  if (patronen.length) {
    regels.push("Goedgekeurde woordpatronen:");
    for (const item of patronen) {
      regels.push("- " + kort(item.patroon, 120) + " → " + kort(item.vraag_terug || item.wat_het_doet || "", 200));
    }
  }
  if (paren.length) {
    regels.push("Goedgekeurde voorbeeldparen:");
    for (const item of paren) {
      regels.push("Gebruiker: " + kort(item.gebruiker, 400));
      regels.push("Coach: " + kort(item.antwoord, 400));
    }
  }
  if (verboden.length) {
    regels.push("Goedgekeurde verboden reacties, deze mag je nooit geven:");
    for (const item of verboden) regels.push("- " + kort(item.voorbeeld, 300));
  }
  return regels.join("\n");
}

function schrijfConcept(dataDir, naam, item) {
  if (!item || typeof item !== "object") throw new Error("leeg item");
  const kopie = Object.assign({}, item, { status: "concept" });
  if (kopie.status !== "concept") throw new Error("alleen concept");
  if (!geldig(naam, kopie)) throw new Error("item mist verplichte velden");
  const bestand = padVan(dataDir, naam);
  fs.mkdirSync(path.dirname(bestand), { recursive: true });
  fs.appendFileSync(bestand, JSON.stringify(kopie) + "\n", "utf8");
  return kopie;
}

function schrijfFeedback(dataDir, item) {
  const bestand = path.join(mapData(dataDir), "feedback.jsonl");
  fs.mkdirSync(path.dirname(bestand), { recursive: true });
  fs.appendFileSync(bestand, JSON.stringify(item) + "\n", "utf8");
}

function leegMaken(dataDir, sjablonenDir) {
  fs.mkdirSync(mapData(dataDir), { recursive: true });
  for (const naam of NAMEN) {
    const doel = padVan(dataDir, naam);
    if (!fs.existsSync(doel)) {
      const bron = path.join(sjablonenDir, naam + ".jsonl");
      if (fs.existsSync(bron)) fs.copyFileSync(bron, doel);
      else fs.writeFileSync(doel, "", "utf8");
    }
  }
}

module.exports = {
  NAMEN,
  VERPLICHT,
  padVan,
  leesJsonl,
  geldig,
  leesGeldig,
  alleenGoedgekeurd,
  contextBlok,
  schrijfConcept,
  schrijfFeedback,
  leegMaken
};
