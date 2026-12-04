// Wöchentlicher Lobbium Familien-Spar-Brief: Ausgabe zusammenstellen + HTML bauen.
import { getSupabase } from "@/lib/supabase";
import { isPausedAffiliateDeal } from "@/lib/affiliate-pauses";

const BASE = "https://www.lobbium.com";

function safeHttpUrl(value, fallback = null) {
  if (!value) return fallback;
  try {
    const url = new URL(value, BASE);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : fallback;
  } catch {
    return fallback;
  }
}

const esc = (value) => String(value == null ? "" : value)
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;");

// Rotierende Tool-Empfehlung (nach Kalenderwoche)
const TOOLS = [
  { t: "Kindergeld- & Familienleistungen-Checker", d: "Prüfe in 1 Minute, welche Leistungen deiner Familie zustehen.", u: "/tools/kindergeld-checker" },
  { t: "Familienbudget-Rechner", d: "Teile dein Einkommen mit der 50-30-20-Methode auf.", u: "/tools/familienbudget" },
  { t: "Was kostet ein Kind?", d: "Schätze die Kosten bis zum 18. Geburtstag.", u: "/tools/was-kostet-ein-kind" },
  { t: "Taschengeld-Rechner", d: "Wie viel Taschengeld passt zum Alter deines Kindes?", u: "/tools/taschengeld" },
  { t: "Gratis Druckvorlagen", d: "Budget-Planer, Wochenplan, Packliste & Sparziel-Tracker.", u: "/tools/druckvorlagen" },
];

function weekIndex() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  return Math.floor((now - start) / (7 * 24 * 3600 * 1000));
}

export async function assembleIssue() {
  const supabase = getSupabase();
  const today = new Date().toISOString().slice(0, 10);
  const wk = weekIndex();

  // Top 3 Deals
  const { data: dealsRaw, error: dealsError } = await supabase
    .from("deals").select("*").eq("published", true).order("created_at", { ascending: false });
  if (dealsError) throw new Error(`Deal query failed: ${dealsError.message}`);
  const deals = (dealsRaw || [])
    .filter((d) => !isPausedAffiliateDeal(d) && (!d.valid_until || d.valid_until >= today))
    .slice(0, 3)
    .map((d) => ({
      title: d.title,
      hook: d.hook,
      description: d.description,
      url: safeHttpUrl(d.url, `${BASE}/deals`),
      image: safeHttpUrl(d.image_url),
    }));

  // Spartipp der Woche = rotierender Ratgeber (DE)
  const { data: arts, error: articlesError } = await supabase
    .from("blog_posts").select("slug,title,excerpt").eq("published", true).eq("locale", "de").order("created_at", { ascending: true });
  if (articlesError) throw new Error(`Article query failed: ${articlesError.message}`);
  const art = arts && arts.length ? arts[wk % arts.length] : null;
  const tip = art ? { title: art.title, text: art.excerpt, url: safeHttpUrl(`/blog/${art.slug}`, `${BASE}/blog`) } : null;

  // Tool der Woche = rotierend
  const t = TOOLS[wk % TOOLS.length];
  const tool = { title: t.t, text: t.d, url: `${BASE}${t.u}` };

  return { deals, tip, tool };
}

/**
 * @param {{
 *   name?: string,
 *   deals?: Array<{title?: string, hook?: string, description?: string, url?: string, image?: string | null}>,
 *   tip?: {title?: string, text?: string, url?: string} | null,
 *   tool?: {title?: string, text?: string, url?: string} | null,
 *   unsubUrl?: string
 * }} params
 */
export function buildWeeklyHtml({ name, deals = [], tip, tool, unsubUrl }) {
  const safeUnsubUrl = safeHttpUrl(unsubUrl, `${BASE}/newsletter`);
  const dealCards = deals.filter((d) => !isPausedAffiliateDeal(d)).map((d) => {
    const dealUrl = safeHttpUrl(d.url, `${BASE}/deals`);
    const imageUrl = safeHttpUrl(d.image);
    return `
    <tr><td style="padding:8px 0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="lob-dealcard" style="border:1px solid #eef2fb;border-radius:14px;background:#ffffff;">
        <tr>
          ${imageUrl ? `<td width="80" style="padding:14px 0 14px 14px;vertical-align:middle;"><img src="${imageUrl}" width="60" height="60" class="lob-logo" style="border-radius:10px;object-fit:contain;background:#ffffff;padding:7px;" alt=""></td>` : ""}
          <td style="padding:14px 16px;vertical-align:middle;">
            ${d.hook ? `<span style="display:inline-block;background:#2b6cb0;color:#ffffff;font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;margin-bottom:6px;">${esc(d.hook)}</span><br>` : ""}
            <a href="${dealUrl}" class="lob-title" style="color:#0f1c3f;font-size:16px;font-weight:700;text-decoration:none;">${esc(d.title)}</a>
            <div class="lob-text" style="color:#334155;font-size:14px;line-height:1.5;margin-top:4px;">${esc(d.description || "")}</div>
          </td>
        </tr>
      </table>
    </td></tr>`;
  }).join("");

  const tipUrl = safeHttpUrl(tip?.url, `${BASE}/blog`);
  const toolUrl = safeHttpUrl(tool?.url, `${BASE}/tools`);

  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<style>
  :root{color-scheme:light dark;supported-color-schemes:light dark;}
  @media (prefers-color-scheme:dark){
    .lob-bg{background:#0e1626!important;}
    .lob-card{background:#141f33!important;border-color:#26324c!important;}
    .lob-dealcard{background:#101a2f!important;border-color:#26324c!important;}
    .lob-toolbox{background:#13233f!important;}
    .lob-title{color:#f3f6fb!important;}
    .lob-text{color:#c2cfe4!important;}
    .lob-link{color:#8fbdf0!important;}
    .lob-logo{background:#ffffff!important;}
  }
</style></head>
<body class="lob-bg" style="margin:0;padding:0;background:#f8faff;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="lob-bg" style="background:#f8faff;"><tr><td align="center" style="padding:28px 16px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" class="lob-card" style="max-width:600px;width:100%;background:#fff;border-radius:20px;overflow:hidden;border:1px solid #e6ecfb;">
  <tr><td bgcolor="#122a4d" style="background-color:#122a4d;background:linear-gradient(135deg,#1c4c86,#0f2447);padding:24px 32px;text-align:center;">
    <div style="font-size:22px;font-weight:800;letter-spacing:2px;color:#ffffff;">LOBBIUM</div>
    <div style="font-size:11px;letter-spacing:3px;color:#e6f0fb;text-transform:uppercase;margin-top:3px;">Familien-Spar-Brief</div>
  </td></tr>
  <tr><td style="padding:30px 32px 6px;">
    <p class="lob-title" style="margin:0 0 6px;font-size:17px;line-height:1.6;color:#1e293b;">Hallo ${esc(name) || "liebe Familie"},</p>
    <p class="lob-text" style="margin:0;font-size:15px;line-height:1.6;color:#475569;">hier ist dein wöchentlicher Spar-Brief – kompakt in 2 Minuten. 👇</p>
  </td></tr>

  ${deals.length ? `<tr><td style="padding:18px 32px 0;">
    <h2 class="lob-title" style="margin:0 0 4px;font-size:17px;color:#0f1c3f;">🏷️ Die besten Familien-Deals</h2>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${dealCards}</table>
  </td></tr>` : ""}

  ${tip ? `<tr><td style="padding:22px 32px 0;">
    <h2 class="lob-title" style="margin:0 0 6px;font-size:17px;color:#0f1c3f;">💡 Spartipp der Woche</h2>
    <a href="${tipUrl}" class="lob-title" style="color:#0f1c3f;font-size:16px;font-weight:700;text-decoration:none;">${esc(tip.title)}</a>
    <div class="lob-text" style="color:#334155;font-size:15px;line-height:1.6;margin-top:4px;">${esc(tip.text || "")} <a href="${tipUrl}" class="lob-link" style="color:#2b6cb0;font-weight:600;text-decoration:none;">Weiterlesen →</a></div>
  </td></tr>` : ""}

  ${tool ? `<tr><td style="padding:22px 32px 4px;">
    <h2 class="lob-title" style="margin:0 0 6px;font-size:17px;color:#0f1c3f;">🧮 Tool der Woche</h2>
    <div class="lob-toolbox" style="background:#eef4fc;border-radius:14px;padding:16px 18px;">
      <a href="${toolUrl}" class="lob-title" style="color:#0f1c3f;font-size:16px;font-weight:700;text-decoration:none;">${esc(tool.title)}</a>
      <div class="lob-text" style="color:#334155;font-size:15px;line-height:1.6;margin:4px 0 12px;">${esc(tool.text || "")}</div>
      <a href="${toolUrl}" style="display:inline-block;background:#2b6cb0;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;padding:11px 20px;border-radius:10px;">Jetzt ausprobieren</a>
    </div>
  </td></tr>` : ""}

  <tr><td style="padding:20px 32px 26px;text-align:center;">
    <a href="${BASE}/deals" class="lob-link" style="color:#2b6cb0;text-decoration:none;font-size:13px;font-weight:600;">Alle Deals ansehen →</a>
  </td></tr>

  <tr><td bgcolor="#0f1c3f" style="background:#0f1c3f;padding:20px 32px;text-align:center;">
    <div style="font-size:12px;color:#9cb2d6;">© Lobbium – Smart Family Life</div>
    <div style="font-size:12px;color:#6b7ea6;margin-top:6px;">
      <a href="${BASE}" style="color:#9cc2f0;text-decoration:none;">lobbium.com</a> ·
      <a href="${safeUnsubUrl}" style="color:#9cc2f0;text-decoration:none;">Abmelden</a>
    </div>
  </td></tr>
</table></td></tr></table></body></html>`;
}

export function buildAdminMessageHtml({ name, message, unsubUrl }) {
  const safeUnsubUrl = safeHttpUrl(unsubUrl, `${BASE}/newsletter`);
  const safeMessage = esc(message).replace(/\r?\n/g, "<br>");
  const greeting = name ? `Hallo ${esc(name)},` : "Hallo,";

  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<style>
  :root{color-scheme:light dark;supported-color-schemes:light dark;}
  @media (prefers-color-scheme:dark){
    .lob-bg{background:#0e1626!important;}
    .lob-card{background:#141f33!important;border-color:#26324c!important;}
    .lob-title{color:#f3f6fb!important;}
    .lob-text{color:#c2cfe4!important;}
  }
</style></head>
<body class="lob-bg" style="margin:0;padding:0;background:#f8faff;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="lob-bg" style="background:#f8faff;"><tr><td align="center" style="padding:28px 16px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" class="lob-card" style="max-width:600px;width:100%;background:#fff;border-radius:20px;overflow:hidden;border:1px solid #e6ecfb;">
  <tr><td bgcolor="#122a4d" style="background-color:#122a4d;background:linear-gradient(135deg,#1c4c86,#0f2447);padding:24px 32px;text-align:center;">
    <div style="font-size:22px;font-weight:800;letter-spacing:2px;color:#ffffff;">LOBBIUM</div>
    <div style="font-size:11px;letter-spacing:3px;color:#e6f0fb;text-transform:uppercase;margin-top:3px;">Smart Family Life</div>
  </td></tr>
  <tr><td style="padding:32px;">
    <p class="lob-title" style="margin:0 0 14px;font-size:17px;line-height:1.6;color:#1e293b;">${greeting}</p>
    <div class="lob-text" style="font-size:15px;line-height:1.7;color:#334155;">${safeMessage}</div>
  </td></tr>
  <tr><td bgcolor="#0f1c3f" style="background:#0f1c3f;padding:20px 32px;text-align:center;">
    <div style="font-size:12px;color:#9cb2d6;">© Lobbium – Smart Family Life</div>
    <div style="font-size:12px;color:#6b7ea6;margin-top:6px;">
      <a href="${BASE}" style="color:#9cc2f0;text-decoration:none;">lobbium.com</a> ·
      <a href="${safeUnsubUrl}" style="color:#9cc2f0;text-decoration:none;">Abmelden</a>
    </div>
  </td></tr>
</table></td></tr></table></body></html>`;
}
