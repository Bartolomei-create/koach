// Alleen een dienst op deze computer. Nooit een externe AI-API.
function pinLokaal(invoer) {
  const ruw = String(invoer || "").trim();
  const kop = ruw.match(/^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)/i);
  if (!kop) return null;
  if (kop[1].toLowerCase() !== "http" && kop[1].toLowerCase() !== "https") return null;
  const authority = kop[2];
  if (!authority || authority.includes("@")) return null;
  let host;
  if (authority.startsWith("[")) {
    const einde = authority.indexOf("]");
    if (einde < 1) return null;
    host = authority.slice(1, einde);
  } else {
    const dubbel = authority.lastIndexOf(":");
    host = dubbel >= 0 ? authority.slice(0, dubbel) : authority;
  }
  const naam = host.toLowerCase();
  if (naam !== "localhost" && naam !== "127.0.0.1" && naam !== "::1") return null;
  let u;
  try {
    u = new URL(ruw);
  } catch {
    return null;
  }
  if (u.username || u.password) return null;
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const port = Number(u.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  u.username = "";
  u.password = "";
  u.hash = "";
  u.search = "";
  if (host === "::1") u.hostname = "::1";
  else u.hostname = "127.0.0.1";
  return u;
}

function chatUrl(invoer) {
  const u = pinLokaal(invoer);
  if (!u) return null;
  let pad = u.pathname.replace(/\/+$/, "");
  if (pad.endsWith("/chat/completions")) {
    // al een chat-adres
  } else if (pad.endsWith("/v1")) {
    pad += "/chat/completions";
  } else if (pad === "" || pad === "/") {
    pad = "/v1/chat/completions";
  } else {
    return null;
  }
  u.pathname = pad;
  return u.href;
}

function modellenUrl(invoer) {
  const u = pinLokaal(invoer);
  if (!u) return null;
  u.pathname = "/v1/models";
  return u.href;
}

module.exports = { pinLokaal, chatUrl, modellenUrl };
