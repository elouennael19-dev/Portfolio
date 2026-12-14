// Fonction Vercel : renvoie les statistiques de visite au tableau de bord (/stats.html).
// Protégée par le mot de passe STATS_TOKEN (variable d'environnement Vercel).
import { timingSafeEqual } from "node:crypto";
import { pipeline, storeReady, day } from "../lib/store.js";

function authorized(req) {
  const expected = Buffer.from(process.env.STATS_TOKEN || "");
  const given = Buffer.from(String(req.headers.authorization || "").replace(/^Bearer /, ""));
  return expected.length >= 16 && given.length === expected.length && timingSafeEqual(given, expected);
}

const toObj = (flat) => {
  const o = {};
  for (let i = 0; i < (flat || []).length; i += 2) o[flat[i]] = Number(flat[i + 1]);
  return o;
};
const add = (into, from) => { for (const [k, v] of Object.entries(from)) into[k] = (into[k] || 0) + v; };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).end();
  if (!authorized(req)) return res.status(401).json({ error: "unauthorized" });
  if (!storeReady()) return res.status(503).json({ error: "no database" });

  const n = [7, 30, 90, 365].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const days = [];
  for (let i = n - 1; i >= 0; i--) days.push(day(new Date(Date.now() - i * 86400000)));
  const unique = [...new Set(days)];

  const cmds = [];
  for (const d of unique) {
    cmds.push(["GET", `v:${d}`], ["PFCOUNT", `u:${d}`]);
    for (const k of ["p", "r", "c", "d", "e"]) cmds.push(["HGETALL", `${k}:${d}`]);
  }
  cmds.push(["PFCOUNT", ...unique.map((d) => `u:${d}`)]);

  try {
    const out = await pipeline(cmds);
    const series = [];
    const totals = { pages: {}, referrers: {}, countries: {}, devices: {}, events: {} };
    unique.forEach((d, i) => {
      const [views, visitors, p, r, c, dev, e] = out.slice(i * 7, i * 7 + 7);
      series.push({ day: d, views: Number(views) || 0, visitors: Number(visitors) || 0 });
      add(totals.pages, toObj(p));
      add(totals.referrers, toObj(r));
      add(totals.countries, toObj(c));
      add(totals.devices, toObj(dev));
      add(totals.events, toObj(e));
    });
    return res.status(200).json({ days: n, series, visitors: Number(out[out.length - 1]) || 0, ...totals });
  } catch {
    return res.status(502).json({ error: "database error" });
  }
}
