import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { validateAdminAuth } from "@/lib/security";
import {
  getAdmitadToken,
  getWebsiteId,
  listConnections,
} from "@/lib/admitad";
import { logError } from "@/lib/errorlog";
import { isPausedAdmitadCampaign } from "@/lib/affiliate-pauses";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Auth: Admin-Cookie (manueller Klick) ODER Cron-Secret (Vercel-Cron).
function authorized(request) {
  if (validateAdminAuth(request.cookies)) return true;
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization") || "";
    if (auth === `Bearer ${secret}`) return true;
  }
  return false;
}

async function runSync() {
  const supabase = getSupabase();
  const token = await getAdmitadToken();
  const websiteId = await getWebsiteId(token);
  const connections = await listConnections(token, websiteId);

  // Vorhandene Partner mit Admitad-Zuordnung
  const { data: existing, error: existingError } = await supabase
    .from("affiliates")
    .select("id, title, admitad_id, affiliate_url, tracking_url")
    .not("admitad_id", "is", null);
  if (existingError) throw existingError;
  const byAdmitad = new Map((existing || []).map((a) => [Number(a.admitad_id), a]));

  const activated = [];
  const removed = [];
  const pending = [];
  const paused = [];
  const activeNotOnSite = [];

  for (const c of connections) {
    if (isPausedAdmitadCampaign(c.id)) {
      paused.push(c.name);
      continue;
    }
    const row = byAdmitad.get(Number(c.id));
    if (c.status === "active") {
      if (row) {
        // Admitad-Provisionslink in tracking_url ablegen (hat in der Route Vorrang
        // vor Sovrn). Ziel-URL (affiliate_url) bleibt als Fallback erhalten.
        if (c.gotolink && row.tracking_url !== c.gotolink) {
          const { error } = await supabase
            .from("affiliates")
            .update({ tracking_url: c.gotolink, is_active: true })
            .eq("id", row.id);
          if (error) throw error;
          activated.push(c.name);
        }
      } else {
        // Aktiv, aber noch nicht als Partner auf der Seite.
        activeNotOnSite.push({ id: c.id, name: c.name, gotolink: c.gotolink });
      }
    } else if (c.status === "declined") {
      // Abgelehnt: als Partner entfernen (kein Partner = nicht anzeigen).
      if (row) {
        const { error } = await supabase.from("affiliates").delete().eq("id", row.id);
        if (error) throw error;
        removed.push(c.name);
      }
    } else {
      pending.push(c.name);
    }
  }

  return {
    ok: true,
    websiteId,
    connectionsChecked: connections.length,
    activated,
    removed,
    pending,
    paused,
    activeNotOnSite,
    ts: new Date().toISOString(),
  };
}

export async function GET(request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await runSync();
    return NextResponse.json(result);
  } catch (err) {
    await logError("admitad-sync", err?.message || String(err), {});
    return NextResponse.json({ error: "Sync fehlgeschlagen", detail: err?.message }, { status: 500 });
  }
}

export const POST = GET;
