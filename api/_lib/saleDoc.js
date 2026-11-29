// Документ за регистриране на продажба по чл. 52о от Наредба Н-18/2006 г.
// Издава се при всяко успешно неприсъствено плащане с карта през Stripe (webhook),
// вместо фискален бон. Алтернативен режим по чл. 3, ал. 17 — вж. Приложение № 33
// (уникален номер на електронния магазин, получен от НАП).
//
// Реквизити (чл. 52о, ал. 1): наименование, номер (10 цифри, растящ със стъпка 1),
// дата; данни за търговеца; уникален номер на клиентската поръчка; референтен номер
// на финансовата трансакция; стока/услуга, данъчна група, количество, стойност,
// единична цена, обща сума, начин на плащане; QR код по Приложение № 18а.
//
// QR (Приложение № 18а, за електронен магазин), разделител "*":
//   <номер от НАП>*<празно поле>*<номер на поръчката>*<реф. № на транзакцията>*<ГГГГ-ММ-ДД>*<ЧЧ:ММ:СС>*<обща сума>

import QRCode from "qrcode";
import { supabaseAdmin as supabase } from "./supabaseAdmin.js";
import { sendEmail, emailWrap } from "./email.js";

export const ESHOP_NAP_NO = "RF0008582"; // уникален номер на bezagencia.com от НАП (Прил. 33)
export const DOC_TITLE = "Документ за регистриране на продажба по чл. 52о от Наредба № Н-18/2006 г.";

export const MERCHANT = {
  name: "БезАгенция ЕООД",
  eik: "208991291",
  seat: "4230 гр. Асеновград, обл. Пловдив, ул. Първомайска № 1, ет. 2",
  email: "info@bezagencia.com",
  web: "bezagencia.com",
};

// Данъчна група „А“ по чл. 27, ал. 1, т. 1 от Н-18: освободени, 0% и продажби, за които не се начислява ДДС.
export const TAX_GROUP = "А";

const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// В QR полетата не е позволен разделителят "*" (и нови редове).
const qrSafe = (x) => String(x ?? "").replace(/[*\r\n]/g, "").trim();

export function sofiaDateTime(d = new Date()) {
  const p = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Sofia", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  }).format(d);
  return { date: p.slice(0, 10), time: p.slice(11, 19) };
}

export const padDocNo = (n) => String(n).padStart(10, "0");
export const fmtAmount = (cents) => (Number(cents) / 100).toFixed(2);
export const fmtBgDate = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

export function qrString(doc) {
  return [
    ESHOP_NAP_NO,
    "",
    qrSafe(doc.orderNo),
    qrSafe(doc.txRef),
    doc.date,
    doc.time,
    fmtAmount(doc.amountCents),
  ].join("*");
}

// Данните на документа от завършена Stripe Checkout сесия.
export function buildDocData(session) {
  const inquiryId = String(session?.metadata?.inquiryId || session?.id || "");
  const isVideo = /-V$/.test(inquiryId);
  const base = inquiryId.replace(/-V$/, "");
  const cents = Number(session?.amount_total || 0);
  const pi = session?.payment_intent;
  const txRef = (typeof pi === "string" ? pi : pi?.id) || session?.id || "";
  const { date, time } = sofiaDateTime(new Date());
  const name = isVideo ? `Видео консултация (30 мин.) — запитване ${base}` : `Пътуване — запитване ${inquiryId}`;
  return {
    kind: isVideo ? "video" : "trip",
    orderNo: inquiryId,
    txRef,
    sessionId: session?.id,
    date,
    time,
    issuedAt: new Date().toISOString(),
    currency: String(session?.currency || "eur").toUpperCase(),
    amountCents: cents,
    items: [{ name, taxGroup: TAX_GROUP, qty: 1, unitCents: cents, totalCents: cents }],
    payment: "Плащане с банкова карта (неприсъствено, чрез доставчик на платежни услуги Stripe)",
    customerEmail: session?.customer_details?.email || session?.customer_email || "",
  };
}

// Издава документа атомарно (идемпотентно по ID на Stripe сесията).
// Връща { doc, created }. При повторно известие за същата сесия връща същия документ.
export async function issueSaleDoc(session) {
  if (!session?.id) throw new Error("Липсва ID на Stripe сесията.");
  const data = buildDocData(session);
  const { data: rows, error } = await supabase.rpc("issue_sale_doc", { p_id: session.id, p_data: data });
  if (error) throw new Error(error.message);
  const row = Array.isArray(rows) ? rows[0] : rows;
  if (!row) throw new Error("Не е върнат документ.");
  return { doc: { ...row.data, docNo: Number(row.doc_no) }, created: !!row.created };
}

const money = (cents, cur = "EUR") => `${fmtAmount(cents)} ${cur === "EUR" ? "€" : cur}`;

// Самостоятелен HTML документ (за прикачен файл и за изтегляне от админ панела).
// qrSvg е вграден SVG; qrSrc (напр. "cid:qr") се ползва само в тялото на имейла.
export function renderDocHtml(doc, { qrSvg = "", qrSrc = "" } = {}) {
  const no = padDocNo(doc.docNo);
  const rows = (doc.items || []).map((it) => `
      <tr>
        <td>${esc(it.name)}</td>
        <td style="text-align:center">${esc(it.taxGroup)}</td>
        <td style="text-align:right">${esc(it.qty)}</td>
        <td style="text-align:right">${money(it.unitCents, doc.currency)}</td>
        <td style="text-align:right">${money(it.totalCents, doc.currency)}</td>
      </tr>`).join("");
  const qr = qrSrc
    ? `<img src="${esc(qrSrc)}" alt="QR код" width="170" height="170" style="display:block"/>`
    : `<div style="width:170px;height:170px">${qrSvg}</div>`;
  return `<!doctype html>
<html lang="bg"><head><meta charset="utf-8"><title>Документ № ${no}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0;padding:24px;background:#fff}
  .doc{max-width:720px;margin:0 auto;border:1px solid #ccc;padding:24px}
  h1{font-size:16px;margin:0 0 4px} .sub{color:#555;font-size:12px;margin:0 0 16px}
  table{border-collapse:collapse;width:100%;font-size:13px} th,td{border:1px solid #ccc;padding:6px 8px;vertical-align:top}
  th{background:#f3f3f3;text-align:left} .meta td{border:none;padding:3px 0}
  .tot{font-size:15px;font-weight:700;text-align:right;margin:12px 0}
  .small{font-size:11px;color:#666;margin-top:14px}
</style></head><body><div class="doc">
  <h1>${esc(DOC_TITLE)}</h1>
  <p class="sub">Издаден при неприсъствено плащане с банкова карта (чл. 3, ал. 17 от Наредба № Н-18/2006 г.)</p>
  <table class="meta">
    <tr><td><b>Документ №:</b></td><td>${no}</td><td><b>Дата и час:</b></td><td>${esc(fmtBgDate(doc.date))} ${esc(doc.time)}</td></tr>
    <tr><td><b>Търговец:</b></td><td colspan="3">${esc(MERCHANT.name)}, ЕИК ${esc(MERCHANT.eik)}</td></tr>
    <tr><td><b>Седалище и адрес на управление:</b></td><td colspan="3">${esc(MERCHANT.seat)}</td></tr>
    <tr><td><b>Контакт:</b></td><td colspan="3">${esc(MERCHANT.email)} · ${esc(MERCHANT.web)}</td></tr>
    <tr><td><b>Уникален номер на електронния магазин (НАП):</b></td><td colspan="3">${esc(ESHOP_NAP_NO)}</td></tr>
    <tr><td><b>Уникален номер на поръчката:</b></td><td colspan="3">${esc(doc.orderNo)}</td></tr>
    <tr><td><b>Референтен номер на финансовата транзакция:</b></td><td colspan="3">${esc(doc.txRef)}</td></tr>
  </table>
  <table style="margin-top:14px">
    <tr><th>Наименование на стоката/услугата</th><th style="width:70px">Данъчна група</th><th style="width:50px">Кол.</th><th style="width:100px">Ед. цена</th><th style="width:110px">Стойност</th></tr>${rows}
  </table>
  <div class="tot">Обща сума за плащане: ${money(doc.amountCents, doc.currency)}</div>
  <p style="font-size:13px;margin:0 0 12px"><b>Начин на плащане:</b> ${esc(doc.payment)}</p>
  ${qr}
  <p class="small">Без начислен ДДС. QR кодът съдържа: уникален номер на електронния магазин, номер на поръчката, референтен номер на транзакцията, дата, час и обща сума (Приложение № 18а към Наредба № Н-18/2006 г.).</p>
</div></body></html>`;
}

export async function qrSvgOf(doc) {
  return QRCode.toString(qrString(doc), { type: "svg", errorCorrectionLevel: "M", margin: 1, width: 170 });
}
export async function qrPngOf(doc) {
  return QRCode.toBuffer(qrString(doc), { type: "png", errorCorrectionLevel: "M", margin: 2, width: 340 });
}

export async function fullDocHtml(doc) {
  return renderDocHtml(doc, { qrSvg: await qrSvgOf(doc) });
}

// Доставя документа на клиента по имейл (при потвърдено плащане) — веднъж.
// Връща true, ако е изпратен или вече е бил изпратен.
export async function deliverSaleDoc(doc, to) {
  if (!to) return false;
  if (doc.emailedAt) return true;
  const no = padDocNo(doc.docNo);
  const png = (await qrPngOf(doc)).toString("base64");
  const htmlFile = Buffer.from(await fullDocHtml(doc), "utf8").toString("base64");
  const body = `
    <p style="margin:0 0 10px;">Плащането ти е получено. По-долу е документът за продажбата по чл. 52о от Наредба Н-18/2006 г.</p>
    <div style="background:#fff;color:#111;border-radius:10px;padding:14px 16px;font-size:13px;line-height:1.6;">
      <div><b>Документ №</b> ${no} · ${esc(fmtBgDate(doc.date))} ${esc(doc.time)}</div>
      <div><b>Търговец:</b> ${esc(MERCHANT.name)}, ЕИК ${esc(MERCHANT.eik)}</div>
      <div><b>Поръчка №:</b> ${esc(doc.orderNo)}</div>
      <div><b>Реф. № на транзакцията:</b> ${esc(doc.txRef)}</div>
      <div><b>Услуга:</b> ${esc(doc.items[0].name)}</div>
      <div><b>Сума:</b> ${money(doc.amountCents, doc.currency)} (без начислен ДДС)</div>
      <div style="margin-top:10px"><img src="cid:qr" alt="QR код" width="150" height="150" style="display:block"/></div>
    </div>
    <p style="margin:12px 0 0;font-size:12px;color:#8E99AE;">Документът е прикрепен и като файл, който можеш да отвориш и разпечаташ.</p>`;
  const html = emailWrap("Документ за плащане", body);
  const subject = `Документ № ${no} за плащането по запитване ${doc.orderNo.replace(/-V$/, "")}`;
  const file = { filename: `Dokument-${no}.html`, content: htmlFile };
  let ok = await sendEmail({ to, subject, html, attachments: [{ filename: "qr.png", content: png, content_id: "qr" }, file] });
  if (!ok) {
    // Резервен вариант: без вградена картинка, QR се вижда във файла.
    ok = await sendEmail({
      to, subject,
      html: emailWrap("Документ за плащане", body.replace(/<img src="cid:qr"[^>]*>/, "(QR кодът е във файла)")),
      attachments: [file],
    });
  }
  if (ok) {
    await supabase.from("sale_docs").update({ data: { ...doc, emailedAt: new Date().toISOString() } }).eq("id", doc.sessionId);
  }
  return ok;
}
