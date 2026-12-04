// Vercel Cron Job — веднъж дневно минава през ВСИЧКИ изпратени кратки оферти
// (таблица offers) и праща напомняне на клиента на 1-ви, 3-ти и 5-ти ден след
// изпращането, ако офертата още не е платена. Ако клиентът изобщо не е отворил
// офертата (няма запис в offer_views), текстът е „още не си я разгледал“.
// Не се праща при платена оферта, при поискана редакция и за минали дати.
// Всяко напомняне се праща само веднъж — флаговете са в offer_reminders и се
// нулират, ако админът изпрати нова версия на офертата (нов createdAt).
//
// Настройка в Vercel: вече е добавен в vercel.json — вика се веднъж
// дневно заедно с send-review-reminders.

import { supabaseAdmin as supabase } from "./_lib/supabaseAdmin.js";
import { sendEmail, emailWrap } from "./_lib/email.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function notOpenedContent(day, name, id) {
  const offerLink = `https://bezagencia.com/?offer=${encodeURIComponent(id)}`;
  const button = `
    <p style="text-align:center;margin:18px 0 0;">
      <a href="${offerLink}" style="display:inline-block;background:#D4AF37;color:#0A0E17;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;font-size:15px;">Разгледай офертата</a>
    </p>
  `;
  if (day === 1) {
    return {
      subject: `Офертата ти по запитване ${id} е готова`,
      html: `
        <p style="margin:0 0 10px;">Здравей ${name || ""},</p>
        <p style="margin:0 0 10px;">Вчера ти изпратихме персонална оферта по запитване <strong style="color:#D4AF37;">${id}</strong>, но изглежда още не си я разгледал/а.</p>
        <p style="margin:0;">Цени, дати и снимки на настаняването те чакат на страницата — кликни бутона по-долу.</p>
        ${button}
      `,
    };
  }
  if (day === 3) {
    return {
      subject: `Още не си разгледал/а офертата си — ${id}`,
      html: `
        <p style="margin:0 0 10px;">Здравей ${name || ""},</p>
        <p style="margin:0 0 10px;">Офертата ти по запитване <strong style="color:#D4AF37;">${id}</strong> още те чака. Ако имейлът ни е попаднал в „Спам“ или „Промоции“, просто го премести във „Входящи“.</p>
        <p style="margin:0;">Ако искаш промяна в датите или бюджета, отвори офертата и избери редакция — ще я подготвим наново.</p>
        ${button}
      `,
    };
  }
  return {
    subject: `Последно напомняне — офертата ти ${id}`,
    html: `
      <p style="margin:0 0 10px;">Здравей ${name || ""},</p>
      <p style="margin:0 0 10px;">Това е последното ни напомняне за офертата по запитване <strong style="color:#D4AF37;">${id}</strong> — цените на полети и настаняване се променят с времето.</p>
      <p style="margin:0;">Ако все още планираш пътуването, разгледай офертата възможно най-скоро.</p>
      ${button}
    `,
  };
}

function reminderContent(day, name, id, amount) {
  const sum = amount ? `${amount} €` : "";
  const offerLink = `https://bezagencia.com/?offer=${encodeURIComponent(id)}`;
  const button = `
    <p style="text-align:center;margin:18px 0 0;">
      <a href="${offerLink}" style="display:inline-block;background:#D4AF37;color:#0A0E17;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;font-size:15px;">Виж офертата</a>
    </p>
  `;
  if (day === 1) {
    return {
      subject: `Напомняне: офертата ти по запитване ${id} чака потвърждение`,
      html: `
        <p style="margin:0 0 10px;">Здравей ${name || ""},</p>
        <p style="margin:0 0 10px;">Вчера подготвихме персонална оферта за твоето пътуване${sum ? ` на стойност ${sum}` : ""} — номер на запитването <strong style="color:#D4AF37;">${id}</strong>.</p>
        <p style="margin:0;">Кликни бутона по-долу, за да я видиш и потвърдиш с плащане.</p>
        ${button}
      `,
    };
  }
  if (day === 3) {
    return {
      subject: `Все още те чакаме — оферта ${id}`,
      html: `
        <p style="margin:0 0 10px;">Здравей ${name || ""},</p>
        <p style="margin:0 0 10px;">Твоята оферта по запитване <strong style="color:#D4AF37;">${id}</strong>${sum ? ` (${sum})` : ""} все още не е потвърдена.</p>
        <p style="margin:0;">Ако имаш въпроси или искаш промяна в датите/бюджета, просто ни пиши — иначе кликни по-долу и потвърди, когато си готов/а.</p>
        ${button}
      `,
    };
  }
  return {
    subject: `Последно напомняне за оферта ${id}`,
    html: `
      <p style="margin:0 0 10px;">Здравей ${name || ""},</p>
      <p style="margin:0 0 10px;">Това е последното ни напомняне за офертата по запитване <strong style="color:#D4AF37;">${id}</strong>${sum ? ` (${sum})` : ""} — цените на полети и настаняване могат да се променят с времето.</p>
      <p style="margin:0;">Ако все още искаш да пътуваш, кликни по-долу и потвърди с плащане възможно най-скоро.</p>
      ${button}
    `,
  };
}

export default async function handler(req, res) {
  if (process.env.CRON_SECRET) {
    const auth = req.headers.authorization || "";
    if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
  }

  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const sent = [];
  const errors = [];

  try {
    const [{ data: offers, error: oErr }, { data: payments, error: pErr }, { data: views }, { data: rems }] = await Promise.all([
      supabase.from("offers").select("id, data"),
      supabase.from("payments").select("id, data"),
      supabase.from("offer_views").select("id"),
      supabase.from("offer_reminders").select("*"),
    ]);
    if (oErr) throw oErr;
    if (pErr) throw pErr;

    const payById = Object.fromEntries((payments || []).map((p) => [p.id, p.data || {}]));
    const opened = new Set((views || []).map((v) => v.id));
    const remById = Object.fromEntries((rems || []).map((r) => [r.id, r]));
    let checked = 0;

    for (const o of offers || []) {
      const od = o.data || {};
      const pay = payById[o.id] || {};
      if (pay.paid) continue;                       // платена
      if (pay.editRequested) continue;              // клиентът поиска редакция — чакаме нова версия
      if (od.flightDateFrom && od.flightDateFrom < today) continue; // датата на пътуването е минала

      const ref = Number(od.createdAt) || Number(pay.offerSentAt) || 0;
      if (!ref) continue;
      checked++;

      let rem = remById[o.id];
      if (!rem || Number(rem.ref_sent_at) !== ref) {
        // нова оферта или нова версия — флаговете тръгват от нула
        // (старите флагове в payments важат за същата версия, за да няма повторение)
        const same = Number(pay.offerSentAt) && Math.abs(Number(pay.offerSentAt) - ref) < DAY_MS;
        rem = { id: o.id, ref_sent_at: ref, r1: same && !!pay.remind1Sent, r3: same && !!pay.remind3Sent, r5: same && !!pay.remind5Sent };
      }

      const daysSince = Math.floor((now - ref) / DAY_MS);
      if (daysSince > 7) continue;                  // стари оферти не ги „съживяваме“
      let dayToSend = null;
      if (daysSince >= 5 && !rem.r5) dayToSend = 5;
      else if (daysSince >= 3 && daysSince < 5 && !rem.r3) dayToSend = 3;
      else if (daysSince >= 1 && daysSince < 3 && !rem.r1) dayToSend = 1;
      if (!dayToSend) continue;

      try {
        const { data: inqRow } = await supabase.from("inquiries").select("data").eq("id", o.id).maybeSingle();
        const inq = inqRow?.data || null;
        if (!inq?.email) continue;

        const { subject, html } = opened.has(o.id)
          ? reminderContent(dayToSend, inq.name, o.id, pay.amount)
          : notOpenedContent(dayToSend, inq.name, o.id);
        const ok = await sendEmail({ to: inq.email, subject, html: emailWrap("Напомняне", html) });

        const next = { ...rem, [`r${dayToSend}`]: true, updated_at: new Date().toISOString() };
        // Пропуснатите по-ранни напомняния не се пращат със закъснение.
        if (dayToSend >= 3) next.r1 = true;
        if (dayToSend >= 5) next.r3 = true;
        await supabase.from("offer_reminders").upsert(next);

        if (ok) sent.push(`${o.id} (ден ${dayToSend}${opened.has(o.id) ? "" : ", неотворена"})`);
        else errors.push({ id: o.id, day: dayToSend, reason: "Resend отказа изпращането" });
      } catch (e) {
        errors.push({ id: o.id, reason: e.message });
      }
    }

    res.status(200).json({ ok: true, checked, sent, errors });
  } catch (e) {
    res.status(500).json({ error: e.message || "Неизвестна грешка." });
  }
}
