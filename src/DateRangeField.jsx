import React, { useEffect, useState } from "react";

// Едно поле за период: първо кликваш началната дата, после крайната.
// Стойностите са низове "YYYY-MM-DD" (като при <input type="date">).

const MONTHS = ["Януари", "Февруари", "Март", "Април", "Май", "Юни", "Юли", "Август", "Септември", "Октомври", "Ноември", "Декември"];
const MONTHS_SHORT = ["яну", "фев", "мар", "апр", "май", "юни", "юли", "авг", "сеп", "окт", "ное", "дек"];
const WEEKDAYS = ["П", "В", "С", "Ч", "П", "С", "Н"];

const GOLD = "#D4AF37";
const GOLD_SOFT = "rgba(212,175,55,0.18)";
const INK = "#0F172A";
const MUTED = "#566074";

const pad = (n) => String(n).padStart(2, "0");
const toStr = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const fmt = (s) => {
  if (!s) return "";
  const [y, m, d] = s.split("-");
  return `${d}.${m}.${y}`;
};
const nightsBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

function monthCells(y, m) {
  const first = new Date(y, m, 1);
  const offset = (first.getDay() + 6) % 7; // понеделник = 0
  const days = new Date(y, m + 1, 0).getDate();
  const cells = Array(offset).fill(null);
  for (let d = 1; d <= days; d++) cells.push(d);
  return cells;
}

export default function DateRangeField({
  from, to, onChange, min, disabled,
  placeholder = "Избери дати",
  style, startLabel = "начална дата", endLabel = "крайна дата",
}) {
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(from || "");
  const [draftTo, setDraftTo] = useState(to || "");
  const [hover, setHover] = useState("");
  const [wide, setWide] = useState(typeof window !== "undefined" ? window.innerWidth >= 680 : true);
  const base = from || min || new Date().toISOString().slice(0, 10);
  const [view, setView] = useState({ y: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) - 1 });

  useEffect(() => {
    if (!open) return;
    const onResize = () => setWide(window.innerWidth >= 680);
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("resize", onResize); window.removeEventListener("keydown", onKey); };
  }, [open]);

  const openPicker = () => {
    if (disabled) return;
    setDraftFrom(from || "");
    setDraftTo(to || "");
    const b = from || min || new Date().toISOString().slice(0, 10);
    setView({ y: Number(b.slice(0, 4)), m: Number(b.slice(5, 7)) - 1 });
    setWide(window.innerWidth >= 680);
    setOpen(true);
  };

  const shift = (delta) => setView(({ y, m }) => {
    const t = y * 12 + m + delta;
    return { y: Math.floor(t / 12), m: t % 12 };
  });

  const pick = (s) => {
    if (!draftFrom || draftTo || s < draftFrom) {
      setDraftFrom(s);
      setDraftTo("");
      return;
    }
    setDraftTo(s);
    onChange(draftFrom, s);
    setOpen(false);
  };

  const confirmOnlyStart = () => {
    onChange(draftFrom, draftTo);
    setOpen(false);
  };

  const clear = () => {
    onChange("", "");
    setDraftFrom("");
    setDraftTo("");
    setOpen(false);
  };

  // Бърз избор на месец: следващите 18 месеца от днес (или от min).
  const chipStart = (min || new Date().toISOString().slice(0, 10));
  const cy = Number(chipStart.slice(0, 4)), cm = Number(chipStart.slice(5, 7)) - 1;
  const chips = Array.from({ length: 18 }, (_, i) => {
    const t = cy * 12 + cm + i;
    return { y: Math.floor(t / 12), m: t % 12 };
  });

  const rangeEnd = draftTo || (draftFrom && hover > draftFrom ? hover : "");

  const renderMonth = (y, m) => (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ textAlign: "center", fontWeight: 700, fontSize: 16, color: INK, marginBottom: 8 }}>{MONTHS[m]} {y}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
        {WEEKDAYS.map((w, i) => (
          <div key={i} style={{ textAlign: "center", fontSize: 12, fontWeight: 600, color: MUTED, padding: "4px 0" }}>{w}</div>
        ))}
        {monthCells(y, m).map((d, i) => {
          if (!d) return <div key={i} />;
          const s = toStr(y, m, d);
          const off = min && s < min;
          const isEdge = s === draftFrom || s === rangeEnd;
          const inRange = draftFrom && rangeEnd && s > draftFrom && s < rangeEnd;
          return (
            <button
              key={i}
              type="button"
              disabled={off}
              onClick={() => pick(s)}
              onMouseEnter={() => setHover(s)}
              style={{
                height: 40, border: "none", borderRadius: isEdge ? 10 : inRange ? 0 : 10,
                background: isEdge ? GOLD : inRange ? GOLD_SOFT : "transparent",
                color: off ? "#C4C8D0" : isEdge ? "#fff" : INK,
                fontWeight: isEdge ? 700 : 500, fontSize: 15,
                cursor: off ? "default" : "pointer", padding: 0,
              }}
            >{d}</button>
          );
        })}
      </div>
    </div>
  );

  const next = { y: view.m === 11 ? view.y + 1 : view.y, m: (view.m + 1) % 12 };
  const display = from ? `${fmt(from)} – ${to ? fmt(to) : "…"}` : "";
  const nights = from && to ? nightsBetween(from, to) : null;

  const arrowBtn = { width: 40, height: 40, borderRadius: 10, border: "1px solid #E7E2D6", background: "#fff", fontSize: 20, cursor: "pointer", color: INK, lineHeight: 1 };

  return (
    <>
      <button
        type="button"
        onClick={openPicker}
        disabled={disabled}
        style={{
          ...style, textAlign: "left", cursor: disabled ? "not-allowed" : "pointer",
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
          color: display ? (style?.color || INK) : "#8E95A3", boxSizing: "border-box",
        }}
      >
        <span>{display || placeholder}</span>
        {nights != null && <span style={{ fontSize: 13, color: MUTED, whiteSpace: "nowrap" }}>{nights} {nights === 1 ? "нощ" : "нощувки"}</span>}
      </button>

      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(11,18,32,0.45)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onMouseLeave={() => setHover("")}
            style={{ background: "#fff", borderRadius: 18, padding: 18, width: wide ? 680 : 360, maxWidth: "100%", maxHeight: "95vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.25)", fontFamily: "inherit" }}
          >
            <div style={{ fontSize: 15, color: MUTED, marginBottom: 10 }}>
              {!draftFrom ? <>Избери <b style={{ color: INK }}>{startLabel}</b></>
                : !draftTo ? <><b style={{ color: INK }}>{fmt(draftFrom)}</b> → избери <b style={{ color: INK }}>{endLabel}</b></>
                : <><b style={{ color: INK }}>{fmt(draftFrom)} – {fmt(draftTo)}</b> ({nightsBetween(draftFrom, draftTo)} нощувки)</>}
            </div>

            <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 8, marginBottom: 10 }}>
              {chips.map(({ y, m }) => {
                const active = y === view.y && m === view.m;
                return (
                  <button
                    key={`${y}-${m}`}
                    type="button"
                    onClick={() => setView({ y, m })}
                    style={{
                      flex: "0 0 auto", padding: "6px 10px", borderRadius: 999, fontSize: 13,
                      border: `1px solid ${active ? GOLD : "#E7E2D6"}`, background: active ? GOLD_SOFT : "#fff",
                      color: INK, cursor: "pointer", fontWeight: active ? 700 : 500,
                    }}
                  >{MONTHS_SHORT[m]} {String(y).slice(2)}</button>
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
              <button type="button" onClick={() => shift(-1)} style={arrowBtn} aria-label="Предишен месец">‹</button>
              <div style={{ flex: 1, display: "flex", gap: 24 }}>
                {renderMonth(view.y, view.m)}
                {wide && renderMonth(next.y, next.m)}
              </div>
              <button type="button" onClick={() => shift(1)} style={arrowBtn} aria-label="Следващ месец">›</button>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14, gap: 8 }}>
              <button type="button" onClick={clear} style={{ background: "none", border: "none", color: MUTED, fontSize: 14, cursor: "pointer", padding: 8 }}>Изчисти</button>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" onClick={() => setOpen(false)} style={{ padding: "9px 14px", borderRadius: 10, border: "1px solid #E7E2D6", background: "#fff", fontSize: 14, cursor: "pointer", color: INK }}>Отказ</button>
                {draftFrom && !draftTo && (
                  <button type="button" onClick={confirmOnlyStart} style={{ padding: "9px 14px", borderRadius: 10, border: "none", background: GOLD, color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>Само начална дата</button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
