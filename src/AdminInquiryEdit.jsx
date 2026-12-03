import React, { useState } from "react";

/* Админ → Запитвания: корекция на данните по запитване (след разговор по телефона).
   Записва се сървърно (/api/admin-action → updateInquiry), а клиентът вижда
   коригираните данни в офертата си. */

const inp = { width: "100%", padding: "9px 11px", borderRadius: 9, border: "1px solid #CFC8B6", fontSize: 15, background: "#fff", color: "#0F172A", outline: "none", boxSizing: "border-box", fontFamily: "Manrope, system-ui, sans-serif" };
const lbl = { display: "flex", flexDirection: "column", gap: 4, fontSize: 13.5, fontWeight: 600, color: "#566074" };
const chk = { display: "inline-flex", alignItems: "center", gap: 6, fontSize: 14.5, color: "#0F172A", cursor: "pointer" };

const digits = (v, max = 6) => String(v ?? "").replace(/[^0-9]/g, "").slice(0, max);

export default function AdminInquiryEdit({ id, inquiry, adminActionFetch, P, MONTHS, VISIT_PURPOSES, VACATION_TYPES, ACCOMMODATION_OPTIONS, onSaved, onCancel }) {
  const q = inquiry || {};
  const [f, setF] = useState({
    name: q.name || "", email: q.email || "", phone: q.phone || "",
    city: q.city || "", country: q.country || "", departure: q.departure || "",
    adults: String(q.adults ?? 2), childrenAges: (q.childrenAges || []).join(", "),
    budgetPerPerson: String(q.budgetPerPerson ?? ""),
    findLowestPrice: !!q.findLowestPrice,
    dateFrom: q.dateFrom || "", dateTo: q.dateTo || "", approxDates: !!q.approxDates,
    lowestPriceMonth: q.lowestPriceMonth || "", flexNights: q.flexNights ? String(q.flexNights) : "",
    visitPurpose: q.visitPurpose || "", vacationType: q.vacationType || "",
    accommodationTypes: q.accommodationTypes || [], comment: q.comment || "",
  });
  const [status, setStatus] = useState("idle");
  const [err, setErr] = useState("");
  const set = (k, v) => { setF((o) => ({ ...o, [k]: v })); setStatus("idle"); };

  const btn = (primary) => ({
    background: primary ? P.gold : "none", color: primary ? P.bgDeep : P.inkMuted, border: primary ? "none" : `1px solid ${P.panelBorder}`,
    borderRadius: 10, padding: "10px 16px", fontWeight: 700, fontSize: 14.5, cursor: "pointer", fontFamily: "Manrope, system-ui, sans-serif",
  });

  const save = async () => {
    const childrenAges = f.childrenAges.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean).map((s) => digits(s, 2)).filter((s) => s !== "");
    const data = {
      name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(),
      city: f.city.trim(), country: f.country.trim(), departure: f.departure.trim(),
      adults: Number(f.adults) || 1, childrenCount: childrenAges.length, childrenAges,
      budgetPerPerson: digits(f.budgetPerPerson, 7),
      findLowestPrice: f.findLowestPrice,
      dateFrom: f.findLowestPrice ? "" : f.dateFrom, dateTo: f.findLowestPrice ? "" : f.dateTo,
      approxDates: f.findLowestPrice ? false : f.approxDates,
      lowestPriceMonth: f.findLowestPrice ? f.lowestPriceMonth : "",
      flexNights: f.findLowestPrice ? (Number(f.flexNights) || null) : null,
      visitPurpose: f.visitPurpose, vacationType: f.vacationType,
      accommodationTypes: f.accommodationTypes, comment: f.comment.trim(),
    };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) { setErr("Невалиден имейл."); setStatus("error"); return; }
    if (!data.findLowestPrice && data.dateFrom && data.dateTo && data.dateTo < data.dateFrom) { setErr("Крайната дата е преди началната."); setStatus("error"); return; }
    setStatus("saving");
    try {
      const { ok, data: res } = await adminActionFetch({ action: "updateInquiry", id, data });
      if (!ok) { setErr(res?.error || "Грешка при запис."); setStatus("error"); return; }
      setStatus("idle");
      onSaved?.({ ...q, ...data });
    } catch { setErr("Грешка при запис."); setStatus("error"); }
  };

  const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12 };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={grid}>
        <label style={lbl}>Име<input style={inp} value={f.name} onChange={(e) => set("name", e.target.value)} /></label>
        <label style={lbl}>Имейл<input type="email" style={inp} value={f.email} onChange={(e) => set("email", e.target.value)} /></label>
        <label style={lbl}>Телефон<input type="tel" style={inp} value={f.phone} onChange={(e) => set("phone", e.target.value)} /></label>
        <label style={lbl}>Град<input style={inp} value={f.city} onChange={(e) => set("city", e.target.value)} /></label>
        <label style={lbl}>Държава<input style={inp} value={f.country} onChange={(e) => set("country", e.target.value)} /></label>
        <label style={lbl}>Летище (полет от)<input style={inp} value={f.departure} onChange={(e) => set("departure", e.target.value)} /></label>
        <label style={lbl}>Възрастни<input inputMode="numeric" style={inp} value={f.adults} onChange={(e) => set("adults", digits(e.target.value, 2))} /></label>
        <label style={lbl}>Деца — възрасти, със запетая<input style={inp} value={f.childrenAges} placeholder="напр. 4, 9 (празно = без деца)" onChange={(e) => set("childrenAges", e.target.value)} /></label>
        <label style={lbl}>Общ бюджет (€)<input inputMode="numeric" style={inp} value={f.budgetPerPerson} onChange={(e) => set("budgetPerPerson", digits(e.target.value, 7))} /></label>
      </div>

      <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
        <label style={chk}><input type="radio" checked={!f.findLowestPrice} onChange={() => set("findLowestPrice", false)} /> Конкретни дати</label>
        <label style={chk}><input type="radio" checked={f.findLowestPrice} onChange={() => set("findLowestPrice", true)} /> Най-изгодна цена през месец</label>
      </div>
      {f.findLowestPrice ? (
        <div style={grid}>
          <label style={lbl}>Месец
            <select style={inp} value={f.lowestPriceMonth} onChange={(e) => set("lowestPriceMonth", e.target.value)}>
              <option value="">—</option>
              {MONTHS.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
          <label style={lbl}>Брой нощувки<input inputMode="numeric" style={inp} value={f.flexNights} onChange={(e) => set("flexNights", digits(e.target.value, 2))} /></label>
        </div>
      ) : (
        <div style={grid}>
          <label style={lbl}>От дата<input type="date" style={inp} value={f.dateFrom} onChange={(e) => set("dateFrom", e.target.value)} /></label>
          <label style={lbl}>До дата<input type="date" style={inp} value={f.dateTo} min={f.dateFrom || undefined} onChange={(e) => set("dateTo", e.target.value)} /></label>
          <label style={{ ...chk, alignSelf: "end", paddingBottom: 10 }}><input type="checkbox" checked={f.approxDates} onChange={(e) => set("approxDates", e.target.checked)} /> Ориентировъчни дати</label>
        </div>
      )}

      <div style={grid}>
        <label style={lbl}>Цел
          <select style={inp} value={f.visitPurpose} onChange={(e) => set("visitPurpose", e.target.value)}>
            <option value="">—</option>
            {[...new Set([...VISIT_PURPOSES, f.visitPurpose].filter(Boolean))].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <label style={lbl}>Тип почивка
          <select style={inp} value={f.vacationType} onChange={(e) => set("vacationType", e.target.value)}>
            <option value="">—</option>
            {[...new Set([...VACATION_TYPES, f.vacationType].filter(Boolean))].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
      </div>

      <div>
        <div style={{ ...lbl, marginBottom: 6 }}>Настаняване</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px" }}>
          {[...new Set([...ACCOMMODATION_OPTIONS, ...f.accommodationTypes])].map((o) => (
            <label key={o} style={chk}>
              <input type="checkbox" checked={f.accommodationTypes.includes(o)}
                onChange={(e) => set("accommodationTypes", e.target.checked ? [...f.accommodationTypes, o] : f.accommodationTypes.filter((x) => x !== o))} />
              {o}
            </label>
          ))}
        </div>
      </div>

      <label style={lbl}>Коментар<textarea rows={3} style={{ ...inp, resize: "vertical" }} value={f.comment} onChange={(e) => set("comment", e.target.value)} /></label>

      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button onClick={save} disabled={status === "saving"} className="lux-btn" style={btn(true)}>{status === "saving" ? "Записвам…" : "Запази промените"}</button>
        <button onClick={onCancel} style={btn(false)}>Отказ</button>
        {status === "error" && <span style={{ fontSize: 14, color: P.coralDark }}>{err}</span>}
      </div>
    </div>
  );
}
