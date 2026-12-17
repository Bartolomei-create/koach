import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { PDFDocument, StandardFonts, rgb } = require("../vendor/pdf-lib.min.js");

const hier = dirname(fileURLToPath(import.meta.url));
const inkt = rgb(0.12, 0.12, 0.12);
const zacht = rgb(0.35, 0.35, 0.33);
const lijn = rgb(0.78, 0.78, 0.75);
const groen = rgb(0.58, 1, 0.73);

function kop(page, bold, font, titel, sub) {
  page.drawRectangle({ x: 56, y: 808, width: 64, height: 4, color: groen });
  page.drawText("Blikmeester", { x: 56, y: 786, size: 10, font, color: zacht });
  page.drawText(titel, { x: 56, y: 752, size: 20, font: bold, color: inkt });
  page.drawText(sub, { x: 56, y: 726, size: 13, font: bold, color: inkt });
  page.drawLine({
    start: { x: 56, y: 714 },
    end: { x: 539, y: 714 },
    thickness: 1,
    color: inkt,
  });
}

function vraag(page, font, tekst, y) {
  page.drawText(tekst, { x: 56, y, size: 12, font, color: inkt });
}

function lijnen(page, yStart, n) {
  let y = yStart;
  for (let i = 0; i < n; i++) {
    y -= 26;
    page.drawLine({
      start: { x: 56, y },
      end: { x: 539, y },
      thickness: 0.7,
      color: lijn,
    });
  }
  return y;
}

const doc = await PDFDocument.create();
const font = await doc.embedFont(StandardFonts.Helvetica);
const bold = await doc.embedFont(StandardFonts.HelveticaBold);
const pagina1 = doc.addPage([595.28, 841.89]);
const pagina2 = doc.addPage([595.28, 841.89]);

kop(pagina1, bold, font, "Onderdeel 1 Voor je naasten", "Oefening 1");
pagina1.drawText("Schrijf kort. Dit blad is van jou.", {
  x: 56, y: 688, size: 11, font, color: zacht,
});
vraag(pagina1, font, "Naam", 652);
lijnen(pagina1, 652, 2);
vraag(pagina1, font, "Wie staat je na?", 574);
lijnen(pagina1, 574, 4);
vraag(pagina1, font, "Wat wil je dat zij weten?", 444);
lijnen(pagina1, 444, 6);
pagina1.drawText("Onderdeel 1", { x: 56, y: 36, size: 10, font, color: zacht });

kop(pagina2, bold, font, "Speel het uit", "Oefening 2");
pagina2.drawText("Speel het uit, in je eigen woorden.", {
  x: 56, y: 688, size: 11, font, color: zacht,
});
vraag(pagina2, font, "De situatie", 652);
lijnen(pagina2, 652, 4);
vraag(pagina2, font, "Wat zeg je?", 522);
lijnen(pagina2, 522, 4);
vraag(pagina2, font, "Wat doe je daarna?", 392);
lijnen(pagina2, 392, 4);
pagina2.drawText("Onderdeel 1", { x: 56, y: 36, size: 10, font, color: zacht });

const bytes = await doc.save();
const opnieuw = await PDFDocument.load(bytes);
if (opnieuw.getForm().getFields().length !== 0) {
  throw new Error("Het voorbeeld mag geen formuliervelden hebben.");
}
if (opnieuw.getPageCount() !== 2) {
  throw new Error("Het voorbeeld moet twee pagina's hebben.");
}

const pad = join(hier, "onderdeel-1-voor-je-naasten.pdf");
writeFileSync(pad, bytes);
console.log(pad);
