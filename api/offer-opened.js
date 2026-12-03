// Vercel Serverless Function — отбелязва, че клиентът е отворил офертата си
// (натиснал е „Прегледай и потвърди офертата“ и страницата се е заредила).
// При ПЪРВОТО отваряне праща известие на админа по имейл.
// Записът е в таблица offer_views (RLS без публични правила — само сървърът).

import { supabaseAdmin } from "./_lib/supabaseAdmin.js";
import { sendEmail, emailWrap } from "./_lib/email.js";

const NOTIFY_TO = process.env.CHAT_NOTIFY_EMAIL || "pgatov94@gmail.com";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export default async function handler(req, res) {
  if (req.method !== "POST") { res.status(405).json({ error: "Method not allowed" }); return; }
  const id = String(req.body?.id || "").trim().toUpperCase().slice(0, 60);
  if (!/^[A-Z0-9-]+$/.test(id)) { res.status(400).json({ error: "bad id" }); return; }

  try {
    // Само за реално съществуваща оферта.
    const { data: offerRow } = await supabaseAdmin.from("offers").select("id").eq("id", id).maybeSingle();
    if (!offerRow) { res.status(404).json({ error: "notfound" }); return; }

    const now = new Date().toISOString();
    const { data: existing } = await supabaseAdmin.from("offer_views").select("open_count").eq("id", id).maybeSingle();

    if (existing) {
      await supabaseAdmin.from("offer_views")
        .update({ last_opened_at: now, open_count: (existing.open_count || 0) + 1 })
        .eq("id", id);
      res.status(200).json({ ok: true, first: false });
      return;
    }

    const { error: insErr } = await supabaseAdmin.from("offer_views")
      .insert({ id, first_opened_at: now, last_opened_at: now, open_count: 1 });
    if (insErr) {
      // Двойно зареждане едновременно — другата заявка вече е записала и пратила имейла.
      res.status(200).json({ ok: true, first: false });
      return;
    }

    const { data: inqRow } = await supabaseAdmin.from("inquiries").select("data").eq("id", id).maybeSingle();
    const inq = inqRow?.data || {};
    const when = new Date(now).toLocaleString("bg-BG", { timeZone: "Europe/Sofia", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    const place = [inq.city, inq.country].filter(Boolean).join(", ");

    await sendEmail({
      to: NOTIFY_TO,
      subject: `👁 ${inq.name || "Клиентът"} отвори офертата ${id}`,
      html: emailWrap("Офертата е отворена", `
        <p style="margin:0 0 12px;"><b>${esc(inq.name || "Клиентът")}</b> натисна „Прегледай и потвърди офертата“ и отвори офертата си.</p>
        <p style="margin:0 0 6px;">Запитване: <b>${esc(id)}</b>${place ? ` — ${esc(place)}` : ""}</p>
        <p style="margin:0 0 6px;">Отворена на: <b>${esc(when)}</b></p>
        ${inq.phone ? `<p style="margin:0 0 6px;">Телефон: <b>${esc(inq.phone)}</b></p>` : ""}
        ${inq.email ? `<p style="margin:0 0 6px;">Имейл: <b>${esc(inq.email)}</b></p>` : ""}
      `),
    });

    res.status(200).json({ ok: true, first: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
