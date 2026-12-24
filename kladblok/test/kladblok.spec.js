const { test, expect } = require("@playwright/test");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ART = "/opt/cursor/artifacts";
const VOORBEELD = path.join(__dirname, "../voorbeeld/onderdeel-1-voor-je-naasten.pdf");
const PRIVACY = "Je blad blijft op je eigen computer. Wij slaan niets op en je hebt geen account nodig.";
const MAP = "01 — Erfgenamen en verbindingen";

const TEKSTEN = [
  ["1", 0.22, 0.4, "KLAD-NAAM-ADA"],
  ["1", 0.22, 0.55, "KLAD-WIE-NAAST"],
  ["1", 0.22, 0.7, "KLAD-WAT-WETEN"],
  ["2", 0.22, 0.38, "KLAD-SITUATIE"],
  ["2", 0.22, 0.55, "KLAD-ZEG-HET"],
  ["2", 0.22, 0.72, "KLAD-DAARNA"],
];

function letOp(context) {
  const extern = [];
  context.on("request", function (req) {
    const url = req.url();
    if (url.startsWith("blob:") || url.startsWith("data:")) return;
    let host = "";
    try {
      host = new URL(url).hostname;
    } catch (e) {
      extern.push(url);
      return;
    }
    if (host !== "127.0.0.1" && host !== "localhost") extern.push(url);
  });
  return extern;
}

async function klikOpBlad(page, nummer, xFrac, yFrac) {
  const laag = page.locator('.blad[data-pagina="' + nummer + '"] .laag');
  const box = await laag.boundingBox();
  if (!box) throw new Error("geen pagina " + nummer);
  await laag.click({ position: { x: box.width * xFrac, y: box.height * yFrac } });
}

async function wachtOpBlad(page) {
  await expect(page.locator("#bestandsnaam")).toBeVisible();
  await expect(page.locator("#melding")).not.toContainText("Bezig");
  await page.waitForFunction(function () {
    const c = document.querySelector("canvas");
    return c && c.getBoundingClientRect().width > 200;
  });
}

async function leesPdf(page, bytes) {
  const controle = await page.context().newPage();
  await controle.goto("/");
  const uit = await controle.evaluate(async function (lijst) {
    const data = new Uint8Array(lijst);
    const doc = await pdfjsLib.getDocument({
      data: data,
      cMapUrl: new URL("vendor/pdfjs/cmaps/", document.baseURI).href,
      cMapPacked: true,
      standardFontDataUrl: new URL("vendor/pdfjs/standard_fonts/", document.baseURI).href,
      disableRange: true,
      disableStream: true,
      verbosity: 0,
    }).promise;
    const host = document.createElement("div");
    host.id = "controle-pdf";
    document.body.appendChild(host);
    const teksten = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const pdfPage = await doc.getPage(i);
      const vp = pdfPage.getViewport({ scale: 1.2 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      canvas.dataset.pagina = String(i);
      host.appendChild(canvas);
      await pdfPage.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
      const inhoud = await pdfPage.getTextContent();
      teksten.push(inhoud.items.map(function (item) { return item.str; }).join(" "));
    }
    const bijlagen = await doc.getAttachments();
    let json = "";
    let bronIsPdf = false;
    if (bijlagen) {
      const jsonItem = bijlagen["kladblok.json"];
      const bronItem = bijlagen["kladblok-bron.pdf"];
      if (jsonItem && jsonItem.content) json = new TextDecoder().decode(new Uint8Array(jsonItem.content));
      if (bronItem && bronItem.content) {
        var bronBytes = new Uint8Array(bronItem.content);
        bronIsPdf = bronBytes[0] === 0x25;
      }
    }
    return { teksten: teksten, json: json, bronIsPdf: bronIsPdf, sleutels: bijlagen ? Object.keys(bijlagen) : [] };
  }, Array.from(bytes));
  return { controle: controle, uit: uit };
}

function aantal(tekst, stuk) {
  return tekst.split(stuk).length - 1;
}

test.beforeAll(function () {
  fs.mkdirSync(ART, { recursive: true });
});

test("blad invullen, opslaan en opnieuw openen", async function ({ page, context }) {
  const extern = letOp(context);
  const fouten = [];
  page.on("pageerror", function (err) { fouten.push(String(err)); });
  await page.addInitScript(function () {
    window.__schrijf = [];
    const oorspronkelijk = Storage.prototype.setItem;
    Storage.prototype.setItem = function (sleutel, waarde) {
      window.__schrijf.push(String(sleutel));
      return oorspronkelijk.apply(this, arguments);
    };
  });

  await page.goto("/");
  await expect(page.locator("body")).toContainText(PRIVACY);
  await expect(page.locator("body")).toContainText(MAP);
  const verboden = ["gr", "atis"].join("");
  await expect(page.locator("body")).not.toContainText(new RegExp(verboden, "i"));
  await page.screenshot({ path: path.join(ART, "kladblok_leeg.png") });

  await page.locator("#bestand").setInputFiles(VOORBEELD);
  await wachtOpBlad(page);
  await expect(page.locator(".blad")).toHaveCount(2);
  await expect(page.locator("#start")).toBeHidden();

  for (const [nummer, x, y, tekst] of TEKSTEN) {
    await klikOpBlad(page, nummer, x, y);
    await page.locator(".vak textarea").last().fill(tekst);
  }
  await expect(page.locator('.blad[data-pagina="1"] .vak')).toHaveCount(3);
  await expect(page.locator('.blad[data-pagina="2"] .vak')).toHaveCount(3);

  const eerste = page.locator('.blad[data-pagina="1"] .vak').first();
  await eerste.locator("textarea").click();
  const voor = await eerste.boundingBox();
  const greep = await eerste.locator(".sleep").boundingBox();
  await page.mouse.move(greep.x + greep.width / 2, greep.y + greep.height / 2);
  await page.mouse.down();
  await page.mouse.move(greep.x + greep.width / 2 + 70, greep.y + greep.height / 2 + 36, { steps: 8 });
  await page.mouse.up();
  const na = await eerste.boundingBox();
  expect(Math.abs(na.x - voor.x) + Math.abs(na.y - voor.y)).toBeGreaterThan(20);

  const tweede = page.locator('.blad[data-pagina="1"] .vak').nth(1);
  await tweede.locator("textarea").click();
  for (let i = 0; i < 6; i++) await tweede.locator(".groter").click();
  await expect(tweede).toHaveAttribute("data-letter", "20");

  await page.keyboard.press("Escape");
  await page.locator('.blad[data-pagina="1"]').screenshot({ path: path.join(ART, "kladblok_pagina_1.png") });
  await page.locator('.blad[data-pagina="2"]').screenshot({ path: path.join(ART, "kladblok_pagina_2.png") });

  const downloadBelofte = page.waitForEvent("download");
  await page.locator("#opslaan").click();
  const download = await downloadBelofte;
  expect(download.suggestedFilename()).toBe("onderdeel-1-voor-je-naasten-ingevuld.pdf");
  const opgeslagen = path.join(os.tmpdir(), download.suggestedFilename());
  fs.copyFileSync(await download.path(), opgeslagen);
  const bytes = fs.readFileSync(opgeslagen);

  const gelezen = await leesPdf(page, bytes);
  const alles = gelezen.uit.teksten.join("\n");
  expect(gelezen.uit.teksten[0]).toContain("Onderdeel 1 Voor je naasten");
  expect(gelezen.uit.teksten[0]).toContain("Oefening 1");
  expect(gelezen.uit.teksten[1]).toContain("Speel het uit");
  expect(gelezen.uit.teksten[1]).toContain("Oefening 2");
  for (const tekst of ["KLAD-NAAM-ADA", "KLAD-WIE-NAAST", "KLAD-WAT-WETEN", "KLAD-SITUATIE", "KLAD-ZEG-HET", "KLAD-DAARNA"]) {
    expect(aantal(alles, tekst), tekst).toBe(1);
  }
  expect(gelezen.uit.json).toContain("KLAD-NAAM-ADA");
  expect(gelezen.uit.bronIsPdf).toBe(true);
  await gelezen.controle.locator('#controle-pdf canvas[data-pagina="1"]').screenshot({
    path: path.join(ART, "kladblok_pdf_pagina_1.png"),
  });
  await gelezen.controle.locator('#controle-pdf canvas[data-pagina="2"]').screenshot({
    path: path.join(ART, "kladblok_pdf_pagina_2.png"),
  });
  await gelezen.controle.close();

  await page.locator("#bestand").setInputFiles(opgeslagen);
  await wachtOpBlad(page);
  const verwacht = ["KLAD-NAAM-ADA", "KLAD-WIE-NAAST", "KLAD-WAT-WETEN", "KLAD-SITUATIE", "KLAD-ZEG-HET", "KLAD-DAARNA"];
  for (let i = 0; i < verwacht.length; i++) {
    await expect(page.locator(".vak textarea").nth(i)).toHaveValue(verwacht[i]);
  }
  const hersteld = page.locator(".vak textarea").first();
  await hersteld.fill("KLAD-NAAM-NIEUW");
  await expect(hersteld).toHaveValue("KLAD-NAAM-NIEUW");
  await hersteld.fill("KLAD-NAAM-ADA");
  await page.keyboard.press("Escape");
  await page.locator("#werk").screenshot({ path: path.join(ART, "kladblok_opnieuw.png") });

  await page.locator(".vak textarea").last().click();
  await page.locator(".vak.aan .weg").click();
  await expect(page.locator(".vak")).toHaveCount(5);
  await page.locator(".vak textarea").first().fill("KLAD-NAAM-NIEUW");

  const nogmaalsBelofte = page.waitForEvent("download");
  await page.locator("#opslaan").click();
  const nogmaals = await nogmaalsBelofte;
  expect(nogmaals.suggestedFilename()).toBe("onderdeel-1-voor-je-naasten-ingevuld.pdf");
  const bytes2 = fs.readFileSync(await nogmaals.path());
  const gelezen2 = await leesPdf(page, bytes2);
  const alles2 = gelezen2.uit.teksten.join("\n");
  expect(aantal(alles2, "KLAD-NAAM-NIEUW")).toBe(1);
  expect(aantal(alles2, "KLAD-NAAM-ADA")).toBe(0);
  expect(aantal(alles2, "KLAD-DAARNA")).toBe(0);
  for (const tekst of ["KLAD-WIE-NAAST", "KLAD-WAT-WETEN", "KLAD-SITUATIE", "KLAD-ZEG-HET"]) {
    expect(aantal(alles2, tekst), tekst).toBe(1);
  }
  await gelezen2.controle.close();

  expect(await page.evaluate(function () { return window.__schrijf; })).toEqual([]);
  expect(await page.evaluate(function () { return localStorage.length + sessionStorage.length; })).toBe(0);
  expect(await page.evaluate(function () { return document.cookie; })).toBe("");
  expect(extern, extern.join("\n")).toEqual([]);
  expect(fouten, fouten.join("\n")).toEqual([]);
});

test("invulvelden blijven bewerkbaar", async function ({ page }) {
  const { PDFDocument } = require("../vendor/pdf-lib.min.js");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont("Helvetica");
  const blad = doc.addPage([595.28, 841.89]);
  blad.drawText("Formulier", { x: 56, y: 780, size: 18, font: font });
  const form = doc.getForm();
  const naam = form.createTextField("Naam");
  naam.addToPage(blad, { x: 160, y: 720, width: 240, height: 22, borderWidth: 0.5 });
  naam.setFontSize(12);
  const klaar = form.createCheckBox("Klaar");
  klaar.addToPage(blad, { x: 160, y: 680, width: 18, height: 18 });
  const keuze = form.createDropdown("Keuze");
  keuze.addOptions(["Een", "Twee", "Drie"]);
  keuze.addToPage(blad, { x: 160, y: 630, width: 160, height: 22, borderWidth: 0.5 });
  const pad = path.join(os.tmpdir(), "kladblok-formulier.pdf");
  fs.writeFileSync(pad, await doc.save());

  await page.goto("/");
  await page.locator("#bestand").setInputFiles(pad);
  await wachtOpBlad(page);
  await expect(page.locator("#melding")).toContainText("invulvelden");
  await page.locator('.veld-tekst[data-naam="Naam"]').fill("Ada");
  await page.locator('.veld-vink[data-naam="Klaar"] input').check();
  await page.locator('.veld-keuze[data-naam="Keuze"]').selectOption("Twee");
  await klikOpBlad(page, "1", 0.22, 0.62);
  await page.locator(".vak textarea").fill("VRIJE-ZIN");

  const downloadBelofte = page.waitForEvent("download");
  await page.locator("#opslaan").click();
  const download = await downloadBelofte;
  const opgeslagen = await download.path();
  const terug = await PDFDocument.load(fs.readFileSync(opgeslagen));
  expect(terug.getForm().getTextField("Naam").getText()).toBe("Ada");
  expect(terug.getForm().getCheckBox("Klaar").isChecked()).toBe(true);
  expect(terug.getForm().getDropdown("Keuze").getSelected()).toEqual(["Twee"]);

  await page.locator("#bestand").setInputFiles(opgeslagen);
  await wachtOpBlad(page);
  await expect(page.locator('.veld-tekst[data-naam="Naam"]')).toHaveValue("Ada");
  await expect(page.locator('.veld-vink[data-naam="Klaar"] input')).toBeChecked();
  await expect(page.locator('.veld-keuze[data-naam="Keuze"]')).toHaveValue("Twee");
  await expect(page.locator(".vak textarea")).toHaveValue("VRIJE-ZIN");
  await page.locator(".vak textarea").fill("VRIJE-ZIN-2");
  await expect(page.locator(".vak textarea")).toHaveValue("VRIJE-ZIN-2");
});

test("past op een smal scherm", async function ({ page }) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator("body")).toContainText(PRIVACY);
  await page.locator("#bestand").setInputFiles(VOORBEELD);
  await wachtOpBlad(page);
  const breedte = await page.locator("canvas").first().evaluate(function (el) {
    return el.getBoundingClientRect().width;
  });
  expect(breedte).toBeLessThanOrEqual(390);
  expect(breedte).toBeGreaterThan(280);
  const over = await page.evaluate(function () {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(over).toBeLessThanOrEqual(2);
  await klikOpBlad(page, "1", 0.2, 0.45);
  await page.locator(".vak textarea").fill("Op de telefoon");
  await expect(page.locator(".vak textarea")).toHaveValue("Op de telefoon");
  await page.keyboard.press("Escape");
  await page.screenshot({ path: path.join(ART, "kladblok_telefoon.png") });
});
