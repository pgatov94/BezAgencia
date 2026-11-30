import { useEffect, useState } from "react";

// Документи по чл. 52о от Наредба Н-18 (с QR код) — издават се автоматично при платена поръчка.
export default function AdminSaleDocs({ adminActionFetch, P }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const prev = new Date(); prev.setDate(1); prev.setMonth(prev.getMonth() - 1);
  const [auditMonth, setAuditMonth] = useState(`${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`);

  const card = { background: P.panel, border: `1px solid ${P.panelBorder}`, borderRadius: 16, padding: "20px 22px", marginBottom: 18 };
  const h = { fontFamily: "Manrope, system-ui, sans-serif", fontWeight: 700, fontSize: 18, color: P.ink, margin: "0 0 12px" };
  const smallBtn = { background: P.panel, color: P.ink, border: `1px solid ${P.panelBorder}`, borderRadius: 8, padding: "6px 10px", fontWeight: 700, fontSize: 13, cursor: "pointer" };

  const load = async () => {
    setLoading(true);
    const { ok, data } = await adminActionFetch({ action: "saleDocList" }, "/api/chat");
    if (ok && data?.rows) setRows(data.rows);
    else setMsg(data?.error || "Не успях да заредя документите.");
    setLoading(false);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const download = async (r) => {
    setMsg("");
    const { ok, data } = await adminActionFetch({ action: "saleDocHtml", docNo: r.docNo }, "/api/chat");
    if (!ok || !data?.html) return setMsg(data?.error || "Не успях да взема документа.");
    const blob = new Blob([data.html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = data.filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const resend = async (r) => {
    setMsg("");
    const { ok, data } = await adminActionFetch({ action: "saleDocResend", docNo: r.docNo }, "/api/chat");
    setMsg(ok ? `Документ ${r.no} е изпратен отново на ${r.customerEmail}.` : data?.error || "Не успях да го изпратя.");
    if (ok) load();
  };

  const saveB64 = (b64, name, type) => {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([bytes], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const downloadAudit = async () => {
    setMsg("");
    const [y, m] = auditMonth.split("-").map(Number);
    const { ok, data } = await adminActionFetch({ action: "saleDocAudit", year: y, month: m }, "/api/chat");
    if (!ok || !data?.xmlBase64) return setMsg(data?.error || "Не успях да генерирам файла.");
    saveB64(data.xmlBase64, data.filename, "application/xml");
    const dl = data.deadline ? `${data.deadline.slice(8, 10)}.${data.deadline.slice(5, 7)}.${data.deadline.slice(0, 4)}` : "15-о число на следващия месец";
    setMsg(`Файл за ${auditMonth}: ${data.count} поръчки, общо ${(data.totalCents / 100).toFixed(2)} €; върнати през Stripe: ${data.refundCount} (${((data.refundCents || 0) / 100).toFixed(2)} €). Подай го в портала на НАП от 1-во до ${dl} включително.`);
  };

  const downloadAuditXlsx = async () => {
    setMsg("");
    const [y, m] = auditMonth.split("-").map(Number);
    const { ok, data } = await adminActionFetch({ action: "saleDocAudit", year: y, month: m, format: "xlsx" }, "/api/chat");
    if (!ok || !data?.xlsxBase64) return setMsg(data?.error || "Не успях да генерирам Excel файла.");
    saveB64(data.xlsxBase64, data.filename, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    setMsg(`Excel за ${auditMonth} е изтеглен (продажби и върнати суми). За НАП се подава само XML.`);
  };

  const fmt = (r) => `${(Number(r.amountCents) / 100).toFixed(2)} ${r.currency === "EUR" ? "€" : r.currency}`;

  return (
    <div style={card}>
      <h3 style={h}>Документи по чл. 52о с QR код (вместо фискален бон)</h3>
      <p style={{ margin: "0 0 12px", fontSize: 14, color: P.inkMuted, lineHeight: 1.6 }}>
        Издават се автоматично при всяко платено плащане и се изпращат на клиента по имейл. Номерата са последователни, 10-цифрени. Уникален номер на магазина: RF0008582.
      </p>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", margin: "0 0 14px", padding: "12px 14px", border: `1px solid ${P.panelBorder}`, borderRadius: 12 }}>
        <b style={{ fontSize: 14, color: P.ink }}>Месечен одиторски файл (Приложение № 38):</b>
        <input type="month" value={auditMonth} onChange={(e) => setAuditMonth(e.target.value)} style={{ padding: "6px 8px", borderRadius: 8, border: `1px solid ${P.panelBorder}`, background: P.panel, color: P.ink }} />
        <button style={smallBtn} onClick={() => downloadAudit()}>Изтегли XML</button>
        <button style={smallBtn} onClick={() => downloadAuditXlsx()}>Изтегли Excel</button>
        <span style={{ fontSize: 12.5, color: P.inkMuted }}>Включва документите по дата на плащане и върнатите суми от Stripe за месеца. Файлът е по официалната XSD схема на НАП. Подава се с КЕП в портала на НАП → „Подаване на стандартизиран одиторски файл от лице по чл. 3, ал. 17 от Наредба №Н-18/2006 г.“, от 1-во до 15-о число на следващия месец. Може да се подава повторно до 15-о — важи последно подаденият. За месец без продажби се изтегля нулев файл: съдържа един запис-заместител с нули, защото схемата на НАП изисква поне една поръчка (по писмо на НАП № М-24-36-14/2022 такъв файл не е задължителен и порталът може да го откаже).</span>
      </div>
      {msg && <div style={{ marginBottom: 10, fontSize: 14, color: P.ink }}>{msg}</div>}
      {loading ? (
        <div style={{ color: P.inkFaint, fontSize: 14 }}>зареждане…</div>
      ) : rows.length === 0 ? (
        <div style={{ color: P.inkFaint, fontSize: 14 }}>Още няма издадени документи.</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5, color: P.ink }}>
            <thead>
              <tr style={{ textAlign: "left", color: P.inkMuted }}>
                <th style={{ padding: "6px 8px" }}>№</th><th style={{ padding: "6px 8px" }}>Дата</th><th style={{ padding: "6px 8px" }}>Поръчка</th>
                <th style={{ padding: "6px 8px" }}>Сума</th><th style={{ padding: "6px 8px" }}>Имейл до клиента</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.docNo} style={{ borderTop: `1px solid ${P.panelBorder}` }}>
                  <td style={{ padding: "6px 8px", fontFamily: "monospace" }}>{r.no}</td>
                  <td style={{ padding: "6px 8px" }}>{r.date} {r.time}</td>
                  <td style={{ padding: "6px 8px" }}>{r.orderNo}</td>
                  <td style={{ padding: "6px 8px" }}>{fmt(r)}</td>
                  <td style={{ padding: "6px 8px" }}>{r.emailedAt ? "изпратен" : r.customerEmail ? "не е изпратен" : "—"}</td>
                  <td style={{ padding: "6px 8px", whiteSpace: "nowrap" }}>
                    <button style={smallBtn} onClick={() => download(r)}>Изтегли</button>{" "}
                    {r.customerEmail && <button style={smallBtn} onClick={() => resend(r)}>Изпрати отново</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
