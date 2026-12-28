import React, { useEffect, useRef, useState } from "react";
import { Video, FileText, ListChecks, SearchCheck, X, ChevronRight, ChevronDown, Phone, Mail } from "lucide-react";
import { COUNTRIES } from "./countries";
import "./newhome.css";

/* Нов модел: една консултация на фиксирана цена.
   Не подбираме конкретен полет или хотел, не резервираме и не взимаме комисиона.
   Клиентът сам намира вариантите си, а ние ги преглеждаме с него. */

const PRICE = 50; // €
const PHONE = "0897 777 219";
const EMAIL = "info@bezagencia.com";
const MONTHS = ["Януари", "Февруари", "Март", "Април", "Май", "Юни", "Юли", "Август", "Септември", "Октомври", "Ноември", "Декември"];
const STYLES = ["Градска разходка", "Плаж", "Природа", "Със семейство", "Дълго пътуване"];

const INCLUDED = [
  { icon: Video, title: "Видео разговор до 45 минути", text: "Говорим за идеята ти, темпото, бюджета и това, което те притеснява." },
  { icon: FileText, title: "Писмен план", text: "Кога да отидеш, за колко дни, кои квартали са удобни, програма по дни и ориентировъчен бюджет." },
  { icon: ListChecks, title: "Критерии за търсене", text: "По какво да филтрираш билети и нощувки и какво да провериш, преди да платиш." },
  { icon: SearchCheck, title: "Преглед на твоя избор", text: "Показваш ни полета и мястото, които си намерил. Казваме ти за скрити такси, неудобно летище или лоши условия за отказ." },
];

const STEPS = [
  ["Разказваш ни за пътуването", "Избираш дестинация и попълваш няколко въпроса."],
  ["Плащаш и избираш час", `${PRICE} €, без други такси.`],
  ["Говорим и получаваш плана", "Видео разговор, след него писмен план на имейла."],
  ["Ти търсиш, ние преглеждаме", "Намираш варианти, проверяваме ги заедно и резервираш сам."],
];

const NO = [
  "Не избираме вместо теб конкретен полет или хотел",
  "Не резервираме и не купуваме от твое име",
  "Не продаваме билети, нощувки или пакети",
  "Не получаваме комисиона от авиокомпании, хотели и сайтове",
];

const FAQ = [
  ["Вие туристическа агенция ли сте?", "Не. Предлагаме консултация за хора, които организират пътуването си сами."],
  ["Ще получа ли оферта с полет и хотел?", "Не. Получаваш план и критерии, с които сам намираш подходящите варианти. После ги преглеждаме с теб."],
  ["Какво става, ако не пътувам?", `Таксата от ${PRICE} € е за консултацията и не зависи от това дали ще пътуваш. Законовото ти право на отказ остава.`],
  ["Още нищо не съм избрал. Подходящо ли е?", "Да. Може да изпратиш заявка и без избран град, а в разговора ще сравним няколко посоки."],
];

// Списъкът идва от летищата; тук показваме само града, без повторения.
const AIRPORT_WORDS = / (Фиумичино|Чиампино|Лутън|Станстед|Бергамо|Малпенса|Бове|Шарлероа|Тревизо|Модлин|Шопен|Радом|Бранденбург)$/;
const cityNames = (country) => [...new Set((COUNTRIES.find((c) => c.name === country)?.cities || []).map((c) => c.name.replace(AIRPORT_WORDS, "")))].sort((a, b) => a.localeCompare(b, "bg"));

const EMPTY = { country: "", city: "", month: "", days: "", people: "2", budget: "", style: "", found: "", name: "", email: "", ok: false };

function Dialog({ data, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="nh-modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="nh-dt" className="nh-dialog">
        <h3 id="nh-dt">Тук ще се отвори плащането</h3>
        <p>Консултация: {data.city || data.country || "дестинацията още не е избрана"}, {PRICE} €. Това е преглед на сайта и нищо не е изпратено.</p>
        <button type="button" autoFocus className="nh-btn" onClick={onClose}>Разбрах</button>
      </div>
    </div>
  );
}

function Field({ label, optional, children, wide }) {
  return <label className={wide ? "nh-field wide" : "nh-field"}><span>{label}{optional && <i> (по желание)</i>}</span>{children}</label>;
}

export default function NewHome() {
  const [f, setF] = useState(EMPTY);
  const [done, setDone] = useState(false);
  const formRef = useRef(null);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value, ...(k === "country" ? { city: "" } : {}) }));
  const cities = cityNames(f.country);
  const start = () => formRef.current?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="nh">
      <header className="nh-hero">
        <div className="nh-wrap nh-nav">
          <img src="/logo.png" alt="БезАгенция" className="nh-logo" />
          <nav aria-label="Основно меню">
            <a href="#included">Какво получаваш</a><a href="#how">Как работи</a><a href="#faq">Въпроси</a>
          </nav>
        </div>
        <div className="nh-wrap nh-hero-in">
          <h1>Организирай пътуването си сам, с консултант до теб</h1>
          <p>Правим плана заедно, а после преглеждаме полета и хотела, които си избрал, преди да платиш за тях.</p>
          <div className="nh-row">
            <button type="button" className="nh-btn" onClick={start}>Заяви консултация за {PRICE} € <ChevronRight size={19} /></button>
          </div>
        </div>
      </header>

      <main>
        <section id="included" className="nh-wrap nh-sec">
          <h2>Какво получаваш за {PRICE} €</h2>
          <p className="nh-lead">Една фиксирана цена. Не зависи от това колко струва пътуването.</p>
          <div className="nh-inc">
            {INCLUDED.map(({ icon: I, title, text }) => (
              <div key={title}><I size={26} /><div><h3>{title}</h3><p>{text}</p></div></div>
            ))}
          </div>
          <p className="nh-sample"><a href="/primeren-plan.html">Виж примерен писмен план за Рим</a></p>
        </section>

        <section id="how" className="nh-band">
          <div className="nh-wrap nh-sec">
            <h2>Как работи</h2>
            <ol className="nh-steps">{STEPS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ol>
          </div>
        </section>

        <section id="request" ref={formRef} className="nh-wrap nh-sec">
          <h2>Разкажи ни за пътуването</h2>
          <p className="nh-lead">Отнема около две минути.</p>
          <form className="nh-form" onSubmit={(e) => { e.preventDefault(); setDone(true); }}>
            <Field label="Държава" optional>
              <select value={f.country} onChange={set("country")}><option value="">Още не знам</option>{COUNTRIES.map((c) => <option key={c.id}>{c.name}</option>)}</select>
            </Field>
            <Field label="Град" optional>
              <select value={f.city} onChange={set("city")} disabled={!f.country}><option value="">{f.country ? "Още не знам" : "Първо избери държава"}</option>{cities.map((c) => <option key={c}>{c}</option>)}</select>
            </Field>
            <Field label="Месец" optional>
              <select value={f.month} onChange={set("month")}><option value="">Гъвкав съм</option>{MONTHS.map((m) => <option key={m}>{m}</option>)}</select>
            </Field>
            <Field label="Колко дни" optional><input type="number" inputMode="numeric" min="1" max="90" value={f.days} onChange={set("days")} /></Field>
            <Field label="Брой пътуващи"><input type="number" inputMode="numeric" min="1" max="20" required value={f.people} onChange={set("people")} /></Field>
            <Field label="Общ бюджет в евро" optional><input type="number" inputMode="numeric" min="0" value={f.budget} onChange={set("budget")} /></Field>
            <Field label="Какво пътуване искаш" optional wide>
              <select value={f.style} onChange={set("style")}><option value="">Не съм решил</option>{STYLES.map((s) => <option key={s}>{s}</option>)}</select>
            </Field>
            <Field label="Какво вече си намерил и какво те притеснява" optional wide><textarea rows="4" value={f.found} onChange={set("found")} /></Field>
            <Field label="Име"><input required autoComplete="name" value={f.name} onChange={set("name")} /></Field>
            <Field label="Имейл"><input type="email" required autoComplete="email" value={f.email} onChange={set("email")} /></Field>
            <label className="nh-check"><input type="checkbox" required checked={f.ok} onChange={set("ok")} /><span>Разбирам, че поръчвам консултация. Полетите и нощувките избирам, резервирам и плащам сам.</span></label>
            <button type="submit" className="nh-btn">Продължи към плащане, {PRICE} €</button>
          </form>
        </section>

        <section className="nh-band">
          <div className="nh-wrap nh-sec nh-no">
            <h2>Какво не правим</h2>
            <ul>{NO.map((t) => <li key={t}><X size={20} />{t}</li>)}</ul>
          </div>
        </section>

        <section id="faq" className="nh-wrap nh-sec nh-faq">
          <h2>Въпроси</h2>
          {FAQ.map(([q, a]) => <details key={q}><summary>{q}<ChevronDown size={20} /></summary><p>{a}</p></details>)}
        </section>
      </main>

      <footer className="nh-foot">
        <div className="nh-wrap">
          <p className="nh-legal">„БезАгенция“ ЕООД предоставя консултации. Дружеството не е туроператор или туристически агент, не извършва резервации и не продава туристически услуги.</p>
          <div className="nh-contacts">
            <a href="tel:+359897777219"><Phone size={17} /> {PHONE}</a>
            <a href={`mailto:${EMAIL}`}><Mail size={17} /> {EMAIL}</a>
          </div>
          <p>ЕИК 208991291 · гр. Асеновград 4230, ул. „Първомайска“ № 1, ет. 2</p>
          <p>Макет. Общите условия и политиките се актуализират според новия модел.</p>
        </div>
      </footer>
      {done && <Dialog data={f} onClose={() => setDone(false)} />}
    </div>
  );
}
