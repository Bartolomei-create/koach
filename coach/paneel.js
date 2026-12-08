(function () {
  var gesprek = document.getElementById("gesprek");
  var vorm = document.getElementById("vorm");
  var zin = document.getElementById("zin");
  var stuur = document.getElementById("stuur");
  var statusEl = document.getElementById("status");
  var statusTekst = document.getElementById("statusTekst");
  var meta = document.getElementById("meta");
  var adres = document.getElementById("adres");
  var model = document.getElementById("model");
  var herkenner = document.getElementById("herkenner");
  var adresMelding = document.getElementById("adresMelding");
  var sessieId = sessionStorage.getItem("koachCoachSessie");
  if (!sessieId) {
    sessieId = "s" + Math.random().toString(36).slice(2);
    sessionStorage.setItem("koachCoachSessie", sessieId);
  }

  function bases() {
    var lijst = [];
    if (location.protocol === "http:" || location.protocol === "https:") {
      var host = location.hostname;
      if (host === "127.0.0.1" || host === "localhost" || host === "::1") lijst.push(location.origin);
    }
    if (lijst.indexOf("http://127.0.0.1:8787") === -1) lijst.push("http://127.0.0.1:8787");
    return lijst;
  }

  function roep(pad, opt) {
    var lijst = bases();
    var i = 0;
    function volgend(fout) {
      if (i >= lijst.length) return Promise.reject(fout || new Error("uit"));
      var basis = lijst[i++];
      return fetch(basis + pad, opt).then(function (res) {
        if (res.status === 404 && i < lijst.length) return volgend();
        return res;
      }, volgend);
    }
    return volgend();
  }

  function zetStatus(aan, tekst, paren) {
    statusEl.classList.toggle("aan", !!aan);
    statusEl.classList.toggle("uit", !aan);
    statusTekst.textContent = tekst || (aan ? "coach staat aan" : "coach staat uit");
    meta.textContent = "Lokaal. Geen vrije chat. Geen externe AI. Goedgekeurde paren voor later: " + (paren == null ? "0" : String(paren)) + ".";
  }

  function bel(wie, tekst, extraKlasse, data) {
    var div = document.createElement("div");
    div.className = "bel " + (extraKlasse || "");
    var klein = document.createElement("span");
    klein.className = "wie";
    klein.textContent = wie;
    var body = document.createElement("div");
    if (data && data.delen && data.delen.length) {
      data.delen.forEach(function (deel) {
        var el = document.createElement(deel.streep ? "s" : "span");
        el.textContent = deel.tekst;
        body.appendChild(el);
      });
    } else {
      body.textContent = tekst;
    }
    div.appendChild(klein);
    div.appendChild(body);
    if (data && data.bewegingNaam) {
      var naam = document.createElement("span");
      naam.className = "bew";
      naam.textContent = "Beweging: " + data.bewegingNaam;
      div.appendChild(naam);
    }
    gesprek.appendChild(div);
    div.scrollIntoView({ block: "nearest" });
    return div;
  }

  function melding(ouder, tekst) {
    var p = document.createElement("p");
    p.className = "melding";
    p.textContent = tekst;
    ouder.appendChild(p);
    return p;
  }

  function knoppen(ouder, beurtId) {
    var rij = document.createElement("div");
    rij.className = "keuze";
    ["goed", "niet_goed", "verbeterd"].forEach(function (keuze) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = keuze === "goed" ? "Goed" : keuze === "niet_goed" ? "Niet goed" : "Zelf verbeteren";
      b.addEventListener("click", function () {
        if (keuze === "verbeterd") openVerbeter(rij, beurtId);
        else stuurFeedback(rij, beurtId, keuze, "");
      });
      rij.appendChild(b);
    });
    ouder.appendChild(rij);
  }

  function openVerbeter(rij, beurtId) {
    if (rij.querySelector(".verbeter")) return;
    var blok = document.createElement("div");
    blok.className = "verbeter";
    var vak = document.createElement("textarea");
    vak.rows = 3;
    vak.maxLength = 4000;
    vak.placeholder = "Schrijf het antwoord zoals jij het wil.";
    vak.setAttribute("aria-label", "Beter antwoord");
    var ok = document.createElement("button");
    ok.type = "button";
    ok.className = "btn pri";
    ok.textContent = "Bewaar als concept";
    ok.addEventListener("click", function () {
      stuurFeedback(rij, beurtId, "verbeterd", vak.value);
    });
    blok.appendChild(vak);
    blok.appendChild(ok);
    rij.appendChild(blok);
    vak.focus();
  }

  function stuurFeedback(rij, beurtId, keuze, verbetering) {
    rij.querySelectorAll("button").forEach(function (b) { b.disabled = true; });
    roep("/api/feedback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessieId: sessieId, beurtId: beurtId, keuze: keuze, verbetering: verbetering })
    }).then(function (res) {
      return res.json().then(function (data) { return { ok: res.ok, data: data }; });
    }).then(function (uit) {
      if (!uit.ok) throw new Error((uit.data && uit.data.fout) || "niet bewaard");
      var tekst = keuze === "goed"
        ? "Bewaard. Dit gaat nog niet vanzelf de training in. Goedgekeurd zet je zelf in het bestand."
        : keuze === "niet_goed"
          ? "Bewaard als concept in verboden. Nog niet goedgekeurd."
          : "Bewaard als concept-paar. Nog niet goedgekeurd.";
      melding(rij, tekst);
    }).catch(function () {
      rij.querySelectorAll("button").forEach(function (b) { b.disabled = false; });
      melding(rij, "Niet bewaard. Start op de MSI: node coach/server.js");
    });
  }

  function toonAntwoord(data) {
    var klasse = data.stop ? "stop" : "";
    var div = bel("Coach", data.tekst || "", klasse, data);
    if (data.beurtId) knoppen(div, data.beurtId);
    else if (data.uit) melding(div, "De lokale dienst antwoordt niet.");
  }

  function lokaal(tekst) {
    if (window.KoachBeweging) {
      var uit = KoachBeweging.antwoord(tekst, KoachBeweging.START);
      var div = bel("Coach", uit.tekst, uit.stop ? "stop" : "", uit);
      melding(div, "Bewaren lukt pas als node coach/server.js draait.");
      return;
    }
    bel("Coach", "coach staat uit", "");
  }

  vorm.addEventListener("submit", function (e) {
    e.preventDefault();
    var tekst = zin.value.trim();
    if (!tekst) return;
    zin.value = "";
    bel("Jij", tekst, "ik");
    stuur.disabled = true;
    roep("/api/beurt", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessieId: sessieId, tekst: tekst })
    }).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok) throw new Error((data && data.fout) || "fout");
        toonAntwoord(data);
      });
    }).catch(function () {
      lokaal(tekst);
    }).then(function () {
      stuur.disabled = false;
      zin.focus();
    });
  });

  document.getElementById("llama").addEventListener("click", function () {
    adres.value = "http://127.0.0.1:8080/v1";
  });
  document.getElementById("ollama").addEventListener("click", function () {
    adres.value = "http://127.0.0.1:11434/v1";
  });
  document.getElementById("bewaar").addEventListener("click", function () {
    adresMelding.textContent = "";
    roep("/api/instellingen", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ adres: adres.value.trim(), model: model.value.trim(), herkennerAan: !!herkenner.checked })
    }).then(function (res) {
      return res.json().then(function (data) { return { ok: res.ok, data: data }; });
    }).then(function (uit) {
      if (!uit.ok) throw new Error((uit.data && uit.data.fout) || "niet bewaard");
      adres.value = uit.data.adres;
      model.value = uit.data.model;
      adresMelding.textContent = "Bewaard. Alleen deze computer.";
      ververs();
    }).catch(function (err) {
      adresMelding.textContent = (err && err.message) || "Niet bewaard. Alleen een lokaal adres.";
    });
  });
  document.getElementById("opnieuw").addEventListener("click", function () {
    roep("/api/nieuw", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessieId: sessieId })
    }).catch(function () {});
    gesprek.textContent = "";
    zin.focus();
  });

  function ververs() {
    roep("/api/status").then(function (res) { return res.json(); }).then(function (data) {
      zetStatus(!!data.aan, data.tekst, data.goedgekeurdeParen);
      if (data.adres) adres.value = data.adres;
      if (typeof data.model === "string") model.value = data.model;
      if (herkenner) herkenner.checked = !!data.herkennerAan;
    }).catch(function () {
      zetStatus(false, "coach staat uit", 0);
    });
  }
  ververs();
})();
