import React, { useEffect, useState } from "react";
import {
  BookOpen, Video, Check, X, ChevronRight, ChevronDown, MapPin, Wallet, CalendarDays, Bus, Phone, Mail, Info,
} from "lucide-react";
import "./newhome.css";

/* Нов модел: пътеводители (дигитално съдържание) и консултация за планиране.
   Без лични оферти с конкретен полет/хотел, без резервации, без комисиона от стойността на пътуването. */

const GUIDE_PRICE = 12; // примерна цена, €
const CONSULT_PRICE = 20; // € за 30 минути
const PHONE = "0897 777 219";
const EMAIL = "info@bezagencia.com";

const GUIDES = [
  { id: "rim", city: "Рим", country: "Италия", days: 4, season: "април – юни, септември – октомври",
    plan: ["Колизеум, Римски форум и Палатин", "Ватикана и замъкът Сант Анджело", "Треви, Пантеон, Пиаца Навона", "Трастевере и вила Боргезе"],
    tip: "Билетите за Колизеума и Ватиканските музеи се изчерпват, провери ги рано на официалните сайтове." },
  { id: "bali", city: "Бали", country: "Индонезия", days: 10, season: "май – септември",
    plan: ["Убуд: оризовите тераси и Маймунската гора (3 дни)", "Улувату и южните плажове (2 дни)", "Чангу и Танах Лот (2 дни)", "Нуса Пенида и Нуса Лембонган (3 дни)"],
    tip: "Разстоянията изглеждат малки, но движението е бавно. По-добре две бази, отколкото една." },
  { id: "atina", city: "Атина", country: "Гърция", days: 3, season: "март – май, октомври",
    plan: ["Акропол и Музеят на Акропола", "Плака, Монастираки и Агората", "Нос Сунио или Пирея"],
    tip: "Качи се на Акропола рано сутрин или късно следобед. През лятото по обед е много горещо." },
  { id: "budapeshta", city: "Будапеща", country: "Унгария", days: 3, season: "април – октомври, декември",
    plan: ["Парламентът и крайбрежието на Дунав", "Рибарският бастион и крепостта в Буда", "Баните Сечени и еврейският квартал"],
    tip: "За термалните бани отиди в делничен ден сутринта." },
  { id: "marakesh", city: "Маракеш", country: "Мароко", days: 4, season: "март – май, октомври – ноември",
    plan: ["Медината и площад Джема ел Фна", "Градините Мажорел и дворецът Бахия", "Атласките планини", "Есауира на океана"],
    tip: "Уговори цената на таксито, преди да се качиш." },
  { id: "hongkong", city: "Хонконг", country: "Хонконг", days: 5, season: "октомври – декември",
    plan: ["Виктория Пийк и Сентрал", "Star Ferry и Коулун", "Тиан Тан Буда на Лантау", "Нощните пазари", "Излет до Макао"],
    tip: "Вземи карта Octopus още на летището, с нея се плаща почти целият транспорт." },
];

const INSIDE = [
  { icon: CalendarDays, title: "Програма ден по ден", text: "Какво да видиш и в какъв ред, за да не губиш време в път." },
  { icon: MapPin, title: "Кои квартали са удобни", text: "Плюсове и минуси на районите, без конкретни хотели." },
  { icon: Wallet, title: "Ориентировъчен бюджет", text: "Колко да предвидиш за храна, транспорт и входове." },
  { icon: Bus, title: "Придвижване на място", text: "От летището до града, карти за транспорт и чести грешки." },
];

const YES = ["Кога и за колко дни да пътуваш", "Как да разпределиш бюджета си", "Кой район ти подхожда", "Как сам да търсиш и сравняваш билети и нощувки", "Преглед на твоята програма"];
const NO = ["Не резервираме и не купуваме вместо теб", "Не продаваме билети, нощувки или пакети", "Не взимаме процент от пътуването ти", "Не получаваме комисиона от хотели и авиокомпании"];

const FAQ = [
  ["Вие туристическа агенция ли сте?", "Не. Продаваме пътеводители и консултации за планиране. Пътуването си организираш и резервираш сам, директно при доставчиците."],
  ["Ще ми намерите ли конкретен полет и хотел?", "Не подготвяме оферти с конкретни полети и хотели. Показваме ти как да ги търсиш и на какво да обърнеш внимание."],
  ["Зависи ли цената от това къде пътувам?", "Не. Цената е фиксирана и се плаща за пътеводителя или консултацията, независимо дали ще пътуваш."],
  ["Актуална ли е информацията?", "Във всеки пътеводител пише кога е обновен. Цените и работното време се променят, затова ги провери преди пътуване."],
];

function Button({ children, onClick, ghost }) {
  return <button type="button" className={ghost ? "nh-btn nh-ghost" : "nh-btn"} onClick={onClick}>{children}</button>;
}

function Notice({ what, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="nh-modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="nh-dialog-title" className="nh-dialog">
        <h3 id="nh-dialog-title">{what}</h3>
        <p>Това е преглед на новия сайт. Плащането още не е включено.</p>
        <button type="button" autoFocus className="nh-btn" onClick={onClose}>Разбрах</button>
      </div>
    </div>
  );
}

export default function NewHome() {
  const [active, setActive] = useState(GUIDES[0].id);
  const [notice, setNotice] = useState("");
  const guide = GUIDES.find((g) => g.id === active);
  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="nh">
      <header className="nh-hero">
        <div className="nh-wrap nh-nav">
          <img src="/logo.png" alt="БезАгенция" className="nh-logo" />
          <nav aria-label="Основно меню">
            <a href="#guides">Пътеводители</a>
            <a href="#consult">Консултация</a>
            <a href="#faq">Въпроси</a>
          </nav>
        </div>
        <div className="nh-wrap nh-hero-in">
          <h1>Планирай пътуването си сам, но не на сляпо</h1>
          <p>Пътеводители с програма ден по ден и консултация на живо. Ти избираш, резервираш и плащаш директно на доставчиците.</p>
          <div className="nh-row">
            <Button onClick={() => go("guides")}>Виж пътеводителите <ChevronRight size={19} /></Button>
            <Button ghost onClick={() => go("consult")}>Запази консултация</Button>
          </div>
        </div>
      </header>

      <main>
        <section className="nh-wrap nh-products" aria-label="Услуги">
          <button type="button" onClick={() => go("guides")}>
            <BookOpen size={26} />
            <span><b>Пътеводител</b><small>PDF, който пазиш на телефона си</small></span>
            <strong>{GUIDE_PRICE} €</strong>
          </button>
          <button type="button" onClick={() => go("consult")}>
            <Video size={26} />
            <span><b>Видео консултация</b><small>30 минути за твоите въпроси</small></span>
            <strong>{CONSULT_PRICE} €</strong>
          </button>
        </section>

        <section id="guides" className="nh-wrap nh-sec">
          <h2>Избери дестинация</h2>
          <p className="nh-lead">Виж безплатно примерния маршрут, преди да решиш.</p>
          <div className="nh-chips" role="group" aria-label="Дестинации">
            {GUIDES.map((g) => (
              <button type="button" key={g.id} aria-pressed={g.id === active} onClick={() => setActive(g.id)}>{g.city}</button>
            ))}
          </div>
          <article className="nh-guide" aria-live="polite">
            <div>
              <h3>{guide.city} за {guide.days} дни</h3>
              <p className="nh-meta">{guide.country} · Най-подходящо: {guide.season}</p>
              <ul className="nh-plan">{guide.plan.map((p) => <li key={p}>{p}</li>)}</ul>
              <p className="nh-tip"><Info size={18} /> <span>{guide.tip}</span></p>
            </div>
            <aside>
              <b>В пълния пътеводител</b>
              <ul>{INSIDE.map(({ icon: I, title, text }) => (
                <li key={title}><I size={20} /><span><b>{title}</b>{text}</span></li>
              ))}</ul>
              <Button onClick={() => setNotice(`Пътеводител: ${guide.city}`)}>Купи за {GUIDE_PRICE} €</Button>
            </aside>
          </article>
        </section>

        <section id="consult" className="nh-band">
          <div className="nh-wrap nh-sec">
            <h2>30 минути, в които подреждаш плана си</h2>
            <p className="nh-lead">Фиксирана цена от {CONSULT_PRICE} €. Не зависи от това колко струва пътуването и дали ще пътуваш.</p>
            <div className="nh-two">
              <div>
                <h3>С какво помагаме</h3>
                <ul>{YES.map((t) => <li key={t}><Check size={19} className="ok" />{t}</li>)}</ul>
              </div>
              <div>
                <h3>Какво не правим</h3>
                <ul>{NO.map((t) => <li key={t}><X size={19} className="no" />{t}</li>)}</ul>
              </div>
            </div>
            <Button onClick={() => setNotice("Видео консултация, 30 минути")}>Запази консултация</Button>
          </div>
        </section>

        <section id="faq" className="nh-wrap nh-sec nh-faq">
          <h2>Въпроси</h2>
          {FAQ.map(([q, a]) => (
            <details key={q}><summary>{q}<ChevronDown size={20} /></summary><p>{a}</p></details>
          ))}
        </section>
      </main>

      <footer className="nh-foot">
        <div className="nh-wrap">
          <p className="nh-legal">„БезАгенция“ ЕООД предоставя информация и консултации. Дружеството не е туроператор или туристически агент, не извършва резервации и не продава туристически услуги.</p>
          <div className="nh-contacts">
            <a href="tel:+359897777219"><Phone size={17} /> {PHONE}</a>
            <a href={`mailto:${EMAIL}`}><Mail size={17} /> {EMAIL}</a>
          </div>
          <p>ЕИК 208991291 · гр. Асеновград 4230, ул. „Първомайска“ № 1, ет. 2</p>
          <p><a href="/obshti-uslovia">Общи условия</a> · <a href="/politika-poveritelnost">Поверителност</a> · <a href="/politika-biskvitki">Бисквитки</a></p>
        </div>
      </footer>
      {notice && <Notice what={notice} onClose={() => setNotice("")} />}
    </div>
  );
}
