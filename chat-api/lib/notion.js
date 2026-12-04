// Lecture de la base Notion « Career Portfolio & Resume Assets » (lecture seule, via NOTION_TOKEN).
// Les sections ci-dessous sont envoyées à Claude, APRÈS filtrage du sensible (voir redact) :
// téléphone, adresses, date de naissance, situation familiale, montants clients, marges, salaires,
// bulletins de paie, notes d'entretien. Tout ce qui part à Claude peut ressortir chez un visiteur.
const DATABASE_ID = "3d3daacb1d6380f78cead58a2c2f088b";
const ALLOWED_SECTIONS = new Set([
  "Professional Summary",
  "Personal Information",
  "Education & Training",
  "Skills",
  "Professional Experience",
  "Projects",
  "Activities, Engagement & Leadership",
]);

// lignes retirées entièrement
const DROP_LINE = [
  /\+33[\d\s.]{8,}/, /\b0[67](?:[\s.]?\d{2}){4}\b/,         // téléphone
  /^(t[ée]l[ée]phone|phone)$/i,
  /date de naissance|birth|situation familiale/i,
  /marge|margin/i,                                              // marges client
  /taux horaire|hourly rate|bulletin|payslip/i,                 // salaires
  /exemples? d.entretien|points de vigilance|limites [àa] assumer/i, // notes d'entretien
];
// cellules de tableau retirées (montants clients, taux horaires)
const DROP_CELL = /€|montant|taux horaire/i;
// titres dont toute la partie est retirée
const DROP_HEADING = /adresse|address/i;

export function redact(lines) {
  const out = [];
  let skipping = false;
  for (let line of lines) {
    if (line.startsWith("## ")) {
      skipping = DROP_HEADING.test(line);
      if (skipping) continue;
    } else if (skipping) continue;
    if (DROP_LINE.some((r) => r.test(line))) continue;
    if (line.includes(" | ")) line = line.split(" | ").filter((c) => !DROP_CELL.test(c)).join(" | ");
    out.push(line);
  }
  return out;
}

const SKIP_TYPES = new Set([
  "pdf", "file", "image", "video", "audio", "embed", "bookmark",
  "child_page", "child_database", "link_to_page", "unsupported",
]);
const TTL = 60 * 60 * 1000; // 1 h

let cache = { text: "", at: 0 };

async function notion(path, init = {}) {
  const r = await fetch(`https://api.notion.com/v1/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.NOTION_TOKEN}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new Error(`Notion ${r.status} on ${path}`);
  return r.json();
}

const plain = (rich = []) => rich.map((t) => t.plain_text).join("");

async function blocksToText(id, depth = 0) {
  if (depth > 4) return [];
  const lines = [];
  let cursor;
  do {
    const q = `blocks/${id}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ""}`;
    const page = await notion(q);
    for (const b of page.results) {
      if (SKIP_TYPES.has(b.type)) continue;
      const data = b[b.type] || {};
      let line = "";
      if (b.type === "table_row") line = data.cells.map(plain).join(" | ");
      else if (data.rich_text) line = plain(data.rich_text);
      if (line.trim()) {
        if (b.type.startsWith("heading")) line = `## ${line}`;
        else if (b.type.endsWith("list_item")) line = `- ${line}`;
        lines.push(line);
      }
      if (b.has_children) lines.push(...(await blocksToText(b.id, depth + 1)));
    }
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return lines;
}

// Renvoie le texte des sections autorisées, ou "" si Notion n'est pas configuré ou ne répond pas.
export async function notionKnowledge() {
  if (!process.env.NOTION_TOKEN) return "";
  if (cache.text && Date.now() - cache.at < TTL) return cache.text;
  try {
    const db = await notion(`databases/${DATABASE_ID}/query`, { method: "POST", body: "{}" });
    const parts = [];
    for (const row of db.results) {
      const title = plain(row.properties?.Section?.title);
      if (!ALLOWED_SECTIONS.has(title)) continue;
      const body = redact(await blocksToText(row.id)).join("\n");
      parts.push(`# ${title}\n${body}`);
    }
    cache = { text: parts.join("\n\n").slice(0, 60000), at: Date.now() };
  } catch (err) {
    console.error(err); // on garde l'ancien contenu en cache s'il existe
  }
  return cache.text;
}
