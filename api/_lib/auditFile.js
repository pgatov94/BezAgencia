// Стандартизиран одиторски файл по Приложение № 38 от Наредба № Н-18/2006 г.
// (алтернативен режим по чл. 3, ал. 17 — документ по чл. 52о вместо фискален бон).
//
// Подаване: само чрез е-услугата „Подаване на стандартизиран одиторски файл от лице по
// чл. 3, ал. 17 от Наредба №Н-18/2006 г.“ в портала на НАП, с КЕП.
// Срок: от 1-во до 15-о число на месеца, следващ месеца, за който се отнася.
// В рамките на периода може да се подава многократно — окончателни са последно подадените данни.
// Един файл = един електронен магазин. Формат XML, кодировка windows-1251.
// НАП проверява логическата и аритметичната коректност при подаване; при грешки —
// коригиран файл в 7-дневен срок (чл. 102, ал. 4 ДОПК).
//
// Схема: docs/nap/dec_audit.xsd (официалната XSD на НАП, публикувана 06.06.2022).
// Проверка: npm run validate:audit -- <файл.xml>
// Всички суми са в евро.

import { ESHOP_NAP_NO, MERCHANT, padDocNo, fmtAmount, sofiaDateTime } from "./saleDoc.js";

const x = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));
const money = (cents) => fmtAmount(cents);

// Начин на плащане по Приложение № 38: 4 = доставчик на платежни услуги (Stripe),
// както е деклариран в т. 7 на Приложение № 33.
export const PAYM_CODE = 4;

// Идентификатор на търговеца при доставчика на платежни услуги (Merchant ID в Stripe =
// ID на Stripe акаунта), както е деклариран в т. 7 на Приложение № 33.
export const PROC_ID = "acct_1TqtSb1vw442M6Ta";

// Нормализира типографски знаци, които липсват в windows-1251.
const normalize = (s) => String(s).replace(/[—–]/g, "-").replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, "...");

// Кодира текст в windows-1251 (както в примерния файл на НАП).
export function encodeCp1251(text) {
  const t = normalize(text);
  const out = Buffer.alloc(t.length);
  let n = 0;
  for (const ch of t) {
    const c = ch.codePointAt(0);
    let b;
    if (c < 0x80) b = c;
    else if (c >= 0x410 && c <= 0x44f) b = c - 0x350;
    else if (c === 0x401) b = 0xa8;
    else if (c === 0x451) b = 0xb8;
    else if (c === 0x20ac) b = 0x88; // €
    else b = 0x3f; // ?
    out[n++] = b;
  }
  return out.subarray(0, n);
}


// Върнатите суми през Stripe за месеца (по дата на връщането) — групирани по поръчка.
// allDocs: всички редове от sale_docs (за съпоставяне по референтния номер на транзакцията).
export async function fetchMonthRefunds(allDocs, year, month, fetchImpl = fetch) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Липсва STRIPE_SECRET_KEY.");
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  // Широки граници (часови пояс +2/+3), точният месец се филтрира по софийска дата.
  const gte = Math.floor((Date.UTC(year, month - 1, 1) - 4 * 3600e3) / 1000);
  const lte = Math.floor((Date.UTC(year, month, 1) + 4 * 3600e3) / 1000);
  const byTx = new Map(allDocs.map((r) => [r.data?.txRef, r]));
  const groups = new Map();
  let after = "";
  for (let page = 0; page < 20; page++) {
    const url = `https://api.stripe.com/v1/refunds?limit=100&created[gte]=${gte}&created[lte]=${lte}${after ? `&starting_after=${after}` : ""}`;
    const resp = await fetchImpl(url, { headers: { Authorization: `Bearer ${key}` } });
    const body = await resp.json();
    if (!resp.ok) throw new Error(body?.error?.message || "Грешка при четене на връщанията от Stripe.");
    for (const rf of body.data || []) {
      if (rf.status !== "succeeded") continue;
      const pi = typeof rf.payment_intent === "string" ? rf.payment_intent : rf.payment_intent?.id;
      const doc = byTx.get(pi);
      if (!doc) continue;
      const { date } = sofiaDateTime(new Date(rf.created * 1000));
      if (!date.startsWith(prefix)) continue;
      const g = groups.get(doc.doc_no) || { orderNo: doc.data.orderNo, amountCents: 0, date };
      g.amountCents += Number(rf.amount || 0);
      if (date > g.date) g.date = date;
      groups.set(doc.doc_no, g);
    }
    if (!body.has_more || !body.data?.length) break;
    after = body.data[body.data.length - 1].id;
  }
  return [...groups.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// docs: редове от sale_docs ({ doc_no, data }) за избрания месец; year, month — числа.
// Структурата е по официалната XSD схема на НАП (docs/nap/dec_audit.xsd, 06.06.2022):
// <audit> съдържа ЕДИН елемент <order> с поне един <orderenum> (по един за всяка поръчка).
export function buildAuditXml(docs, year, month, createdOn = new Date().toISOString().slice(0, 10), refunds = [], { zero = false } = {}) {
  if (!docs.length && !zero) {
    throw Object.assign(new Error("За този месец няма доставки. По писмо на НАП № М-24-36-14/03.11.2022 г. няма задължение за подаване на нулев одиторски файл (за такъв месец файл не се подава), а схемата на НАП изисква поне една поръчка — затова XML не се генерира."), { code: "NO_ORDERS" });
  }
  const mm = String(month).padStart(2, "0");
  const realOrders = docs.map((r) => {
    const d = r.data || {};
    const items = d.items?.length ? d.items : [{ name: "", qty: 1, unitCents: d.amountCents, totalCents: d.amountCents }];
    const arts = items.map((it) => `<artenum>
<art_name>${x(normalize(it.name || "").slice(0, 200))}</art_name>
<art_quant>${Number(it.qty || 1).toFixed(2)}</art_quant>
<art_price>${money(it.unitCents)}</art_price>
<art_vat_rate>0</art_vat_rate>
<art_vat>0.00</art_vat>
<art_sum>${money(it.totalCents)}</art_sum>
</artenum>`).join("\n");
    const sumItems = items.reduce((t, it) => t + Number(it.totalCents || 0), 0);
    if (sumItems !== Number(d.amountCents)) {
      throw new Error(`Документ ${padDocNo(r.doc_no)}: сумата на артикулите (${money(sumItems)}) не съвпада с общата сума (${money(d.amountCents)}).`);
    }
    const total = money(d.amountCents);
    // Без ДДС (лицето не начислява ДДС): ord_total1 = сума артикули - отстъпка; ord_total2 = ord_total1 + ord_vat.
    return `<orderenum>
<ord_n>${x(d.orderNo)}</ord_n>
<ord_d>${x(d.date)}</ord_d>
<doc_n>${padDocNo(r.doc_no)}</doc_n>
<doc_date>${x(d.date)}</doc_date>
<art>
${arts}
</art>
<ord_total1>${total}</ord_total1>
<ord_disc>0.00</ord_disc>
<ord_vat>0.00</ord_vat>
<ord_total2>${total}</ord_total2>
<paym>${PAYM_CODE}</paym>
<pos_n></pos_n>
<trans_n>${x(d.txRef)}</trans_n>
<proc_id>${PROC_ID}</proc_id>
</orderenum>`;
  }).join("\n");
  // Нулев файл (по искане): схемата на НАП изисква поне една поръчка, затова при месец без
  // доставки се записва един запис-заместител с нули и ясно означение.
  const orders = docs.length ? realOrders : zeroOrderXml(year, mm);
  const refundTotal = refunds.reduce((t, r) => t + r.amountCents, 0);
  // r_paym: 2 = по карта (връщането през Stripe е по картата на клиента).
  const rorders = refunds.length
    ? `\n<rorder>\n${refunds.map((r) => `<rorderenum>\n<r_ord_n>${x(r.orderNo)}</r_ord_n>\n<r_amount>${money(r.amountCents)}</r_amount>\n<r_date>${x(r.date)}</r_date>\n<r_paym>2</r_paym>\n</rorderenum>`).join("\n")}\n</rorder>`
    : "";
  const xml = `<?xml version="1.0" encoding="windows-1251"?>
<audit>
<eik>${x(MERCHANT.eik)}</eik>
<e_shop_n>${x(ESHOP_NAP_NO)}</e_shop_n>
<domain_name>${x(MERCHANT.web)}</domain_name>
<e_shop_type>1</e_shop_type>
<creation_date>${x(createdOn)}</creation_date>
<mon>${mm}</mon>
<god>${year}</god>
<order>
${orders}
</order>
<r_ord>${refunds.length}</r_ord>${rorders}
<r_total>${money(refundTotal)}</r_total>
</audit>
`;
  const totalCents = docs.reduce((s, r) => s + Number(r.data?.amountCents || 0), 0);
  return { xml, count: docs.length, totalCents, refundCount: refunds.length, refundCents: refundTotal, filename: `Oditorski-fayl-${ESHOP_NAP_NO}-${year}-${mm}.xml` };
}

function zeroOrderXml(year, mm) {
  const d = `${year}-${mm}-01`;
  return `<orderenum>
<ord_n>0</ord_n>
<ord_d>${d}</ord_d>
<doc_n>0</doc_n>
<doc_date>${d}</doc_date>
<art>
<artenum>
<art_name>Няма продажби през месеца</art_name>
<art_quant>0.00</art_quant>
<art_price>0.00</art_price>
<art_vat_rate>0</art_vat_rate>
<art_vat>0.00</art_vat>
<art_sum>0.00</art_sum>
</artenum>
</art>
<ord_total1>0.00</ord_total1>
<ord_disc>0.00</ord_disc>
<ord_vat>0.00</ord_vat>
<ord_total2>0.00</ord_total2>
<paym>${PAYM_CODE}</paym>
<pos_n></pos_n>
<trans_n></trans_n>
<proc_id>${PROC_ID}</proc_id>
</orderenum>`;
}

// Краен срок за подаване: 15-о число на месеца, следващ отчетния (ГГГГ-ММ-ДД).
export function auditDeadline(year, month) {
  const y = month === 12 ? year + 1 : year;
  const m = month === 12 ? 1 : month + 1;
  return `${y}-${String(m).padStart(2, "0")}-15`;
}

// Excel вариант на същите данни (за преглед/счетоводство; НАП приема само XML).
export async function buildAuditXlsx(docs, year, month, refunds = []) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Продажби");
  ws.columns = [
    { header: "Документ №", key: "doc", width: 14 }, { header: "Поръчка", key: "ord", width: 18 },
    { header: "Дата", key: "date", width: 12 }, { header: "Артикул", key: "art", width: 44 },
    { header: "Кол.", key: "qty", width: 7 }, { header: "Ед. цена (EUR)", key: "price", width: 15 },
    { header: "Сума (EUR)", key: "sum", width: 13 }, { header: "Транзакция (Stripe)", key: "tx", width: 30 },
    { header: "Имейл на клиента", key: "mail", width: 30 },
  ];
  for (const r of docs) {
    const d = r.data || {};
    const items = d.items?.length ? d.items : [{ name: "", qty: 1, unitCents: d.amountCents, totalCents: d.amountCents }];
    for (const it of items) {
      ws.addRow({ doc: padDocNo(r.doc_no), ord: d.orderNo, date: d.date, art: it.name || "", qty: Number(it.qty || 1), price: Number(it.unitCents || 0) / 100, sum: Number(it.totalCents || 0) / 100, tx: d.txRef || "", mail: d.customerEmail || "" });
    }
  }
  if (!docs.length) ws.addRow({ art: "Няма продажби през месеца" });
  const n = ws.rowCount;
  ws.addRow({ art: "Общо", sum: { formula: `SUM(G2:G${Math.max(n, 2)})` } });
  ws.getRow(1).font = { bold: true };
  ws.getRow(ws.rowCount).font = { bold: true };
  ws.getColumn("price").numFmt = "0.00"; ws.getColumn("sum").numFmt = "0.00";
  ws.views = [{ state: "frozen", ySplit: 1 }];
  const wr = wb.addWorksheet("Върнати суми");
  wr.columns = [{ header: "Поръчка", key: "ord", width: 18 }, { header: "Дата", key: "date", width: 12 }, { header: "Сума (EUR)", key: "sum", width: 13 }];
  for (const f of refunds) wr.addRow({ ord: f.orderNo, date: f.date, sum: Number(f.amountCents || 0) / 100 });
  if (!refunds.length) wr.addRow({ ord: "Няма върнати суми" });
  wr.addRow({ ord: "Общо", sum: { formula: `SUM(C2:C${Math.max(wr.rowCount, 2)})` } });
  wr.getRow(1).font = { bold: true }; wr.getRow(wr.rowCount).font = { bold: true };
  wr.getColumn("sum").numFmt = "0.00";
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  return { filename: `Prodazhbi-RF0008582-${year}-${String(month).padStart(2, "0")}.xlsx`, buf };
}
