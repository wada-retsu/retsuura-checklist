// 夜の通知を送るスクリプト（GitHub Actions から15分おきに実行）
// checklist_settings の notify_time（JST）になったら、その日の達成数を
// push_subscriptions に登録された全端末へ Web Push で送る。
import webpush from "web-push";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY;
const VAPID_PUBLIC_KEY =
  "BKGUjGjXca5YHxLC7KCdziYNC-qEr08smPqIDmAVOCLyQgpYg_GizgAZGm7zCv1uJxhBukhgEqvNGOw2H9GjLEo";
const VAPID_SUBJECT = "mailto:sanjiguitar02@gmail.com";
const APP_URL = "https://wada-retsu.github.io/retsuura-checklist/";

const CANONICAL_KEYS = [
  "sleep", "radio", "run", "muscle", "water", "protein", "breakfast",
  "med_morning", "skincare", "teeth", "duolingo", "bowel",
  "med_noon", "med_night", "bath", "nightcare", "croquis"
];

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !VAPID_PRIVATE_KEY) {
  console.error("Missing required env: SUPABASE_URL / SUPABASE_SERVICE_KEY / VAPID_PRIVATE_KEY");
  process.exit(1);
}

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

function jstTodayString(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(now);
  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

async function rest(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Supabase REST ${options.method || "GET"} ${path} -> ${res.status} ${text}`);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function readSettings() {
  const rows = await rest("checklist_settings?id=eq.1&select=*");
  if (Array.isArray(rows) && rows.length) return rows[0];
  return { id: 1, notify_enabled: true, notify_time: "21:30", last_notified_date: null, _missing: true };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const today = jstTodayString();
  let settings = await readSettings();

  if (!settings.notify_enabled) {
    console.log("notify_enabled is false; exiting.");
    return;
  }
  if (settings.last_notified_date === today) {
    console.log(`Already notified for ${today}; exiting.`);
    return;
  }

  const notifyTime = String(settings.notify_time || "21:30").slice(0, 5);
  const targetMs = Date.parse(`${today}T${notifyTime}:00+09:00`);
  const diffMs = targetMs - Date.now();
  const MIN = 60 * 1000;

  if (diffMs < -20 * MIN) {
    console.log(`Missed window: now is more than 20 min past ${notifyTime} JST; exiting.`);
    return;
  }
  if (diffMs > 16 * MIN) {
    console.log(`Too early: ${notifyTime} JST is more than 16 min away; a later run will handle it.`);
    return;
  }
  if (diffMs > 0) {
    console.log(`Sleeping ${Math.round(diffMs / 1000)}s until ${notifyTime} JST...`);
    await sleep(diffMs);
    // Fresh read after sleep: settings or last_notified_date may have changed.
    settings = await readSettings();
    if (!settings.notify_enabled) {
      console.log("notify_enabled turned off while waiting; exiting.");
      return;
    }
    if (settings.last_notified_date === jstTodayString()) {
      console.log("Already notified (re-checked after sleep); exiting.");
      return;
    }
  }

  const day = jstTodayString();
  const checks = await rest(`daily_checks?date=eq.${day}&select=item_key,done`);
  const doneSet = new Set((checks || []).filter((r) => r.done).map((r) => r.item_key));
  const total = CANONICAL_KEYS.length;
  const count = CANONICAL_KEYS.filter((k) => doneSet.has(k)).length;
  const manga = doneSet.has("manga");

  const subs = await rest("push_subscriptions?select=*");
  if (!subs || !subs.length) {
    console.log("No push subscriptions registered; exiting WITHOUT marking last_notified_date.");
    return;
  }

  const body =
    `今日は ${count} / ${total} です` +
    (count === total ? " 全部できた！🎉" : `（あと ${total - count} 個）`) +
    (manga ? " 漫画もできたよ" : "");
  const payload = JSON.stringify({ title: "れつうらチェックリスト", body, url: APP_URL });

  let successes = 0;
  let pruned = 0;
  for (const s of subs) {
    const subscription = { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } };
    try {
      await webpush.sendNotification(subscription, payload);
      successes++;
      console.log(`Sent to ${s.label || "(no label)"} (${String(s.endpoint).slice(0, 48)}...)`);
    } catch (err) {
      if (err && (err.statusCode === 404 || err.statusCode === 410)) {
        pruned++;
        console.log(`Subscription gone (${err.statusCode}); deleting row.`);
        await rest(`push_subscriptions?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: "DELETE" }).catch(
          (e) => console.error("Failed to delete stale subscription:", e.message)
        );
      } else {
        console.error(`Send failed for ${s.label || "(no label)"}:`, err && err.statusCode, err && err.message);
      }
    }
  }

  if (successes > 0 || (subs.length > 0 && pruned === subs.length)) {
    if (settings._missing) {
      await rest("checklist_settings", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({
          id: 1,
          notify_enabled: settings.notify_enabled,
          notify_time: String(settings.notify_time || "21:30").slice(0, 5),
          last_notified_date: day
        })
      });
    } else {
      await rest("checklist_settings?id=eq.1", {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ last_notified_date: day })
      });
    }
    console.log(`Marked last_notified_date = ${day} (successes=${successes}, pruned=${pruned}).`);
  } else {
    console.log(`No successful sends (successes=${successes}, pruned=${pruned}); not marking last_notified_date.`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
