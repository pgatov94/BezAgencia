// Стандартизиран одиторски файл по чл. 52т, ал. 2 и Приложение № 38 от Наредба Н-18/2006 г.
// Подава се всеки месец до 15-о число на следващия (портал на НАП → Електронни магазини →
// Стандартизиран одиторски файл от лице по чл. 3, ал. 17).
//
// Структурата следва примерния XML, публикуван в интернет (елементи: audit, eik, e_shop_n,
// domain_name, e_shop_type, creation_date, mon, god, order/orderenum, art/artenum, ...).
// ВАЖНО: не е валидиран с официалната XSD схема на НАП — сверете с нея преди подаване.

import { ESHOP_NAP_NO, MERCHANT, padDocNo, fmtAmount } from "./saleDoc.js";

const x = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));
const money = (cents) => fmtAmount(cents);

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

// docs: редове от sale_docs ({ doc_no, data }) за избрания месец; year, month — числа.
export function buildAuditXml(docs, year, month, createdOn = new Date().toISOString().slice(0, 10)) {
  const mm = String(month).padStart(2, "0");
  const orders = docs.map((r) => {
    const d = r.data || {};
    const it = (d.items && d.items[0]) || {};
    const total = money(d.amountCents);
    return `<order>
<orderenum>
<ord_n>${x(d.orderNo)}</ord_n>
<ord_d>${x(d.date)}</ord_d>
<doc_n>${padDocNo(r.doc_no)}</doc_n>
<doc_date>${x(d.date)}</doc_date>
<art>
<artenum>
<art_name>${x(it.name || "")}</art_name>
<art_quant>1</art_quant>
<art_price>${total}</art_price>
<art_vat_rate>0</art_vat_rate>
<art_vat>0.00</art_vat>
<art_sum>${total}</art_sum>
</artenum>
</art>
<ord_total1>${total}</ord_total1>
<ord_disc>0</ord_disc>
<ord_vat>0.00</ord_vat>
<ord_total2>${total}</ord_total2>
<paym>2</paym>
<pos_n></pos_n>
<trans_n>${x(d.txRef)}</trans_n>
<proc_id></proc_id>
</orderenum>
</order>`;
  }).join("\n");
  const xml = `<?xml version="1.0" encoding="windows-1251"?>
<audit>
<eik>${x(MERCHANT.eik)}</eik>
<e_shop_n>${x(ESHOP_NAP_NO)}</e_shop_n>
<domain_name>${x(MERCHANT.web)}</domain_name>
<e_shop_type>1</e_shop_type>
<creation_date>${x(createdOn)}</creation_date>
<mon>${mm}</mon>
<god>${year}</god>
${orders}
<r_ord>0</r_ord>
<r_total>0.00</r_total>
</audit>
`;
  const totalCents = docs.reduce((s, r) => s + Number(r.data?.amountCents || 0), 0);
  return { xml, count: docs.length, totalCents, filename: `Oditorski-fayl-${ESHOP_NAP_NO}-${year}-${mm}.xml` };
}
