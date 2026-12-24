import "./Maintenance.css";
import { Mark, UrduName } from "./components/Logo.jsx";
import { Countdown, useSecondsTo } from "./components/Countdown.jsx";

/** VITE_LAUNCH_DATE, in Indian time: "2027-01-15 10:00", or only "2027-01-15". Null when it is empty or cannot be read. */
const LAUNCH = (() => {
  const set = (import.meta.env.VITE_LAUNCH_DATE || "").trim();
  const [, day, time] = set.match(/^(\d{4}-\d\d-\d\d)(?:[T ](\d{1,2}:\d\d))?$/) || [];
  const at = new Date(`${day}T${(time || "00:00").padStart(5, "0")}+05:30`);
  if (!Number.isNaN(at.getTime())) return { at, timed: Boolean(time) };
  if (set) console.warn(`VITE_LAUNCH_DATE "${set}" cannot be read, so no countdown is shown. Write it like 2027-01-15 10:00.`);
  return null;
})();
/** Part of a date in Indian time, with spaces that do not break, so "15 January 2027" stays on one line. */
const inIndia = (at, options) => at.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...options }).replace(/ /g, "\u00a0");

/** The Launch Sale, the date it starts with the store, and the time left. The store opens when the owner turns maintenance off, so at zero this only says it is close. */
function Opening({ at, timed }) {
  const left = useSecondsTo(at);
  const sale = <p className="maint-sale">Opening with a Launch Sale</p>;
  if (!left) return <>{sale}<p className="maint-line">We are opening any moment now. Please check back shortly.</p></>;
  return (
    <>
      {sale}
      <p className="maint-line maint-date">on <b>{inIndia(at, { weekday: "long" })}, {inIndia(at, { day: "numeric", month: "long", year: "numeric" })}{timed && ` at\u00a0${inIndia(at, { hour: "numeric", minute: "2-digit" })}`}</b></p>
      <Countdown left={left} label="The Launch Sale starts in" />
    </>
  );
}

export default function Maintenance() {
  return (
    <main className="maint">
      <div className="maint-in">
        <Mark className="maint-mark" />
        <UrduName className="maint-urdu" />
        <p className="maint-eye">Pathan Perfumes</p>
        <h1>Something beyond ordinary is on its way</h1>
        {LAUNCH ? <Opening {...LAUNCH} /> : <p className="maint-line">We are working on the store and will be back soon.</p>}
      </div>
    </main>
  );
}
