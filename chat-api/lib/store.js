// Accès à la base Redis (Upstash, ajoutée depuis le Marketplace Vercel) via son API HTTP : aucune dépendance.
// Vercel injecte soit KV_REST_API_URL/TOKEN, soit UPSTASH_REDIS_REST_URL/TOKEN selon la façon dont la base est reliée.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const storeReady = () => Boolean(URL_ && TOKEN);

// Envoie plusieurs commandes en une requête ; renvoie le tableau des résultats.
export async function pipeline(commands) {
  if (!storeReady() || !commands.length) return [];
  const r = await fetch(`${URL_}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error(`store ${r.status}`);
  return (await r.json()).map((x) => x.result);
}

// Jour au format AAAA-MM-JJ, heure de Paris (pour que « aujourd'hui » corresponde au tien).
export const day = (d = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d);

const KEEP = 60 * 60 * 24 * 400; // les compteurs d'un jour sont effacés après ~13 mois

// Compte un événement du jour (ex. « ask » pour une question posée au chat). Ne bloque jamais l'appelant.
export function countEvent(name) {
  const d = day();
  return pipeline([["HINCRBY", `e:${d}`, name, 1], ["EXPIRE", `e:${d}`, KEEP]]).catch(() => {});
}

export { KEEP };
