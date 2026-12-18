// Fonction Vercel : compte une visite (ou un clic suivi) envoyée par le portfolio.
// Sans cookie et sans donnée personnelle stockée : l'IP ne sert qu'à une empreinte du jour, hachée,
// mise dans un compteur approximatif (HyperLogLog) d'où on ne peut rien relire.
import { createHash } from "node:crypto";
import { pipeline, day, KEEP } from "../lib/store.js";

const ALLOWED_ORIGINS = process.env.VERCEL_ENV === "production"
  ? ["https://elouennael19-dev.github.io"]
  : ["https://elouennael19-dev.github.io", "http://127.0.0.1:8000", "http://localhost:8000"];

const EVENTS = ["resume", "email", "linkedin", "github", "call"];
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|fetch|curl|python|monitor/i;

// Limite en mémoire de l'instance : 60 envois / 10 min par IP.
const seen = new Map();
function tooMany(ip) {
  const now = Date.now();
  const mine = (seen.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (mine.length >= 60) return true;
  mine.push(now);
  seen.set(ip, mine);
  if (seen.size > 5000) seen.clear();
  return false;
}

const clean = (s, max = 60) => String(s || "").toLowerCase().replace(/[^a-z0-9./_-]/g, "").slice(0, max);

export default async function handler(req, res) {
  const origin = req.headers.origin || "";
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).end();
  if (!ALLOWED_ORIGINS.includes(origin)) return res.status(403).end();

  const ua = String(req.headers["user-agent"] || "");
  const ip = req.headers["x-real-ip"] || (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (!ua || BOT.test(ua) || tooMany(ip)) return res.status(204).end();

  // sendBeacon envoie du text/plain : le corps peut arriver en texte ou déjà lu en JSON
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  if (!body || typeof body !== "object") body = {};

  const d = day();
  const cmds = [];
  const inc = (key, field) => cmds.push(["HINCRBY", `${key}:${d}`, field, 1], ["EXPIRE", `${key}:${d}`, KEEP]);

  if (body.t === "event") {
    if (!EVENTS.includes(body.n)) return res.status(204).end();
    inc("e", body.n);
  } else {
    const page = clean(body.p) || "/";
    const ref = clean(body.r) || "direct";
    const country = clean(req.headers["x-vercel-ip-country"], 2).toUpperCase() || "??";
    const device = /Mobi|Android|iPhone|iPad/i.test(ua) ? "mobile" : "desktop";
    const visitor = createHash("sha256")
      .update(`${process.env.STATS_TOKEN || ""}|${d}|${ip}|${ua}`)
      .digest("hex").slice(0, 16);
    cmds.push(["INCR", `v:${d}`], ["EXPIRE", `v:${d}`, KEEP]);
    cmds.push(["PFADD", `u:${d}`, visitor], ["EXPIRE", `u:${d}`, KEEP]);
    inc("p", page);
    inc("r", ref);
    inc("c", country);
    inc("d", device);
  }

  try { await pipeline(cmds); } catch { /* une visite perdue ne doit jamais casser le site */ }
  return res.status(204).end();
}
