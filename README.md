# Koach

Koach is het bord. In deze repository staat alleen de pagina. Geen gegevens.

Bovenaan staan twee knoppen, ook als het scherm smal is.

**Memento & skelet** opent een blad. Bovenaan een knop naar het Memento. Daaronder I GroBot als aanspreekpunt, en daarna de onderdelen, van boven naar beneden, elk uit te klappen. Tekst en links komen uit `board.json` in koach-data, de velden `memento` en `skelet`. Staan die er niet, dan werkt de Memento-knop nog en blijft de rest leeg. Een veld dat dit bord niet kent, blijft bij het bewaren staan. `?voorbeeld=1` toont verzonnen namen en voorbeeldlinks. Die worden niet opgeslagen.

**+ Kaartje** (uit chat) zet direct een kaartje op het bord: titel, korte notitie, lijn, een optionele link en een optionele datum bij de aanvulling. Lokaal, en via de bestaande koppeling ook in `board.json`. Alleen Bart vinkt af. Niets wordt verwijderd.

Een kaartje toont een titel, een korte tekst, één aanvulling (datum en tekst), afvinken en één stand: **in de fik**, **wacht** of **op de rails**. In de fik staat bovenaan en valt op. Op de rails gaat het kaartje van het bord af. Het veld `terug_op` is de dag dat het terugkomt, bovenaan zijn bord. Tot die dag staat het alleen in de ingeklapte lijst Op de rails. Afvinken blijft klaar. Plan, Op stapel, Kies een stapel en Bovenop staan niet meer op het kaartje. De oude velden in `board.json` blijven staan. Het archief blijft.

Op de startpagina staat per bord hoeveel kaartjes open zijn, hoeveel er in de fik staan, hoeveel er op Bart wachten, en een link naar het bord. Bij Administratie staat ook de stand van n8n en de MSI-keten, uit `status.json` in koach-data. Ontbreekt dat bestand, dan staat er onbekend. De vorm is `{"n8n":"korte stand","msi":"korte stand"}`.

De vorm, met verzonnen inhoud:

```json
{
  "memento": { "titel": "GroBot Memento — lees dit eerst", "url": "https://example.com/memento" },
  "skelet": {
    "aanspreekpunt": { "naam": "I GroBot", "rol": "Aanspreekpunt", "tekst": "Eerst het Memento.", "url": "" },
    "onderdelen": [
      {
        "naam": "Voorbeeldonderdeel",
        "tekst": "Korte zin. Geen klant.",
        "links": [
          { "label": "Mastertekst", "url": "https://example.com/mastertekst" },
          { "label": "Huisstijl", "url": "https://example.com/huisstijl" },
          { "label": "Look & feel", "url": "https://example.com/look" },
          { "label": "Kernpagina", "url": "https://example.com/kern" }
        ]
      }
    ]
  }
}
```

## Bovenste laag

Bovenaan de pagina, boven de lijnenkaart, zit een doorklik. Eerst Laag 0, dan de printplaat, dan de cellen. Alleen verwijzingen naar bestanden in koach-data. De tekst van die bestanden staat niet in deze repository.

Elke cel en elke BV wijst naar dezelfde Laag 0 (`laag0/dna.yaml`) en dezelfde Laag 1 (`laag1/box-administratie.yaml` en `laag1/bandbreedtes.yaml`). De namen op het bord zijn Blouwdruk, Blikmeester, Administratie en Privé, en de BV's Square Knot B.V., Bernhard Beheer B.V., Zandlooper B.V. en Bankiert Vast Goed.

## Vastgoed

De map `vastgoed` is het bord met objectkaarten.

Elk pand heeft een kaart. Heeft een pand meerdere eenheden, dan heeft elke eenheid ook een kaart. Een klik opent wat erbij hoort: taxatierapport, huurcontract, de taak indexering met een datum, huur en resterende looptijd, betalingen door de verhuurder (waterschapsbelasting, OZB, verzekering) en de financiering.

Op een kaart staan geen documenten en geen lijst met losse bestanden. Per onderdeel één regel, met één link naar de map. Het alarm zit op dat onderdeel, niet op een bestand. In de map kijk je zelf welk stuk het nieuwste is. De herinneringsdatum mag leeg zijn. Een voorbeeld in de toelichting is geen ingevulde datum. Een later signaal, zoals een rentebeweging, heeft ruimte maar is niet gebouwd.

Een lening, een polis of een aanslag die meerdere panden dekt, staat één keer in de verzameling. Op de kaart staat een verwijzing daarnaar. Niets wordt gekopieerd.

De legenda zet lagen aan en uit: contracten en huur, belastingen, verzekering, financiering, taxatie. Geen metrokaart. Per laag de regels, en een link als de plek bekend is.

`vastgoed/objecten.json` is een leeg sjabloon. Echte gegevens, echte links, huur en bedragen horen alleen in koach-data, niet in deze openbare repository. Een veld dat het sjabloon nog niet kent, blijft bij het inlezen staan. `vastgoed/voorbeeld.json` is een leeg voorbeeld met verzonnen namen. De plek is nog onbekend.

Staat het bord gekoppeld, dan leest deze pagina `vastgoed/lennepstraat.json` van de main-tak in koach-data, met dezelfde sleutel als `board.json`. De sleutel blijft op dit apparaat. De inhoud komt niet in deze repository. De kaart wordt één keer gevuld. Een herinnering daarna is hetzelfde tijdblok als Plan op een kaartje: dat staat op het bord, niet vanzelf in een agenda.

Een kaart heeft zelf links, in dezelfde vorm als op het bord: een naam en een adres. Een adres dat in een tekst staat, wordt een link. Een link naar een Notion-tabblad of een sectie houdt het blok achter het hekje. Dat wordt niet ingekort tot alleen de pagina.

Een klik vergroot de kaart. Dat is het praatstuk van dat moment. Sluit je een kaart die nog niet af is, dan komt er een herinnering op het bord, en die staat er weer als je de kaart de volgende keer opent. Alleen jij vinkt af. Dat vinkje blijft op dit apparaat.

Open de map via een webserver op deze computer, bijvoorbeeld vanuit de repository:

```
python3 -m http.server
```

Ga daarna naar `vastgoed/`. Het lege voorbeeld staat op `vastgoed/?voorbeeld=1`.

Het bord zelf (`index.html`), de agenda en het alarm zijn hier niet aangezet.
