import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./Icons.jsx";
import { Picture } from "./Bottle.jsx";
import { useStore } from "../store/Store.jsx";
import { useDialog } from "./useDialog.js";
import { askUrl, bagKey, inr, kindOf, panelOf } from "../lib/catalog.js";
import { SMELLS, WHO, askText, budgetsFor, pickFor } from "../lib/scent.js";

/** The three questions; the budget choices come from the shop's own prices (see budgetsFor). */
const stepsFor = (budgets) => [
  { key: "who", q: "Who is it for?", options: WHO },
  { key: "smell", q: "Which kind of smell do you like?", options: SMELLS },
  { key: "budget", q: "What would you like to spend?", options: budgets },
];
const SAVED = "pp_finder";
const loadAnswers = () => { try { return JSON.parse(sessionStorage.getItem(SAVED)) || {}; } catch { return {}; } };

export default function ScentFinder() {
  const { finderOpen, closeFinder } = useStore();
  if (!finderOpen) return null;
  return <Finder onClose={closeFinder} />;
}

/** Three taps, then up to four real perfumes from the shop, and WhatsApp for anything the answers can't settle. */
function Finder({ onClose }) {
  const { products, add, qtyOf, openBag, finderPick } = useStore();
  const ref = useRef(null);
  useDialog(ref, onClose);
  const budgets = useMemo(() => budgetsFor(products), [products]);
  const STEPS = useMemo(() => stepsFor(budgets), [budgets]);
  // An answer only counts while it is still one of the choices (budget bands move with the prices).
  const [answers, setAnswers] = useState(() => {
    const a = loadAnswers();
    return Object.fromEntries(Object.entries(a).filter(([k, v]) => stepsFor(budgets).find((st) => st.key === k)?.options.some((o) => o.id === v)));
  });
  const done = STEPS.every((s) => answers[s.key]);
  const [step, setStep] = useState(() => (done ? STEPS.length : Math.max(0, STEPS.findIndex((st) => !answers[st.key]))));
  useEffect(() => { try { sessionStorage.setItem(SAVED, JSON.stringify(answers)); } catch { /* storage unavailable */ } }, [answers]);

  // Each new screen hands focus to its heading, so a screen reader hears the question and the keyboard starts at the top.
  const head = useRef(null);
  const moved = useRef(false);
  useEffect(() => { if (moved.current) head.current?.focus({ preventScroll: true }); moved.current = true; }, [step]);

  const choose = (key, id) => { setAnswers((a) => ({ ...a, [key]: id })); setStep((s) => s + 1); };
  const again = () => { setAnswers({}); setStep(0); };

  return (
    <>
      <button type="button" className="scrim" aria-label="Close the scent finder" tabIndex={-1} onClick={onClose} />
      <section id="finder" ref={ref} role="dialog" aria-modal="true" aria-labelledby="fd-h">
        <div className="fd-head">
          {step > 0 ? (
            <button type="button" className="fd-back" onClick={() => setStep((s) => s - 1)}><Icon name="back" size={18} />Back</button>
          ) : <span className="fd-title">Find your scent</span>}
          {step < STEPS.length && <span className="fd-count">{step + 1} of {STEPS.length}</span>}
          <button type="button" className="xbtn" onClick={onClose} aria-label="Close the scent finder"><Icon name="close" /></button>
        </div>
        <div className="fd-body" key={step}>
          {step < STEPS.length
            ? <Question s={STEPS[step]} value={answers[STEPS[step].key]} onPick={choose} head={head} />
            : <Results answers={answers} products={products} budgets={budgets} head={head} again={again}
                add={add} qtyOf={qtyOf} openBag={openBag} open={finderPick} />}
        </div>
      </section>
    </>
  );
}

function Question({ s, value, onPick, head }) {
  return (
    <>
      <h2 id="fd-h" ref={head} tabIndex={-1}>{s.q}</h2>
      <div className="fd-opts" role="group" aria-labelledby="fd-h">
        {s.options.map((o) => (
          <button key={o.id} type="button" className="fd-opt" aria-pressed={value === o.id} onClick={() => onPick(s.key, o.id)}>
            <b>{o.label}</b>{o.hint && <span>{o.hint}</span>}
            <Icon name="arrow" size={18} />
          </button>
        ))}
      </div>
    </>
  );
}

function Results({ answers, products, budgets, head, again, add, qtyOf, openBag, open }) {
  const { rows, exact, widened } = pickFor(products, answers, budgets);
  const smell = SMELLS.find((x) => x.id === answers.smell);
  const said = [smell?.label, WHO.find((x) => x.id === answers.who)?.label, budgets.find((x) => x.id === answers.budget)?.label].filter(Boolean).join(" · ");
  const lead = widened ? "We don’t have perfumes in that group yet, so these are from the whole collection."
    : !rows.length ? "Nothing is in stock to suggest just now."
    : exact === 0 ? "Nothing matches all three, so these come closest."
    : exact < rows.length ? `${exact === 1 ? "One matches" : `${exact} match`} all three. The others come closest.`
    : `${rows.length === 1 ? "This matches" : "These match"} all three answers.`;
  const [added, setAdded] = useState(null);
  return (
    <>
      <h2 id="fd-h" ref={head} tabIndex={-1}>Perfumes to try</h2>
      <p className="fd-said">{said} <button type="button" className="linkbtn" onClick={again}>Start again</button></p>
      <p className="fd-lead">{lead}</p>
      <ul className="fd-list">
        {rows.map(({ p, price, notes, misses }) => {
          const sizes = p.variants.filter((v) => v.stock > 0);
          const one = sizes.length === 1 ? sizes[0] : null;
          const inBag = one ? qtyOf(bagKey(one)) : 0;
          const miss = [misses.includes("smell") && `Not ${smell ? smell.say : "that smell"}`, misses.includes("over") && "Over your budget", misses.includes("under") && "Below your budget"].filter(Boolean).join(" · ");
          return (
            <li key={p.id}>
              <button type="button" className="fd-pic bthumb" data-panel={panelOf(p) === "clay" ? "clay" : "stone"} onClick={() => open(p.id)} aria-label={`See ${p.name}`} tabIndex={-1}><Picture p={p} /></button>
              <div className="fd-info">
                <button type="button" className="fd-name" onClick={() => open(p.id)}>{p.name}</button>
                <span className="bsub">{kindOf(p)}{p.brand ? ` · ${p.brand}` : ""}</span>
                {notes.length > 0 && <span className="fd-notes">{notes.slice(0, 3).join(" · ")}</span>}
                {miss && <span className="fd-miss">{miss}</span>}
              </div>
              <div className="fd-buy">
                <b className="fd-price">{sizes.length > 1 && <small>from </small>}{inr(price)}</b>
                {one ? (
                  inBag ? <span className="fd-in" role="status"><Icon name="check" size={16} />In bag</span>
                    : <button type="button" className="ghost fd-add" onClick={() => { if (add(p, one, 1, { quiet: true })) setAdded(p.name); }} aria-label={`Add ${p.name} to bag`}>Add</button>
                ) : <button type="button" className="ghost fd-add" onClick={() => open(p.id)} aria-label={`Choose a size of ${p.name}`}>Choose size</button>}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="fd-added" role="status">{added && <>{added} is in your bag. <button type="button" className="linkbtn" onClick={openBag}>View bag</button></>}</p>
      <div className="fd-foot">
        <p>Want a person to help? Send us your answers and we’ll suggest a few.</p>
        <a className="cbtn" href={askUrl(askText(answers, budgets))} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size={18} />Ask us on WhatsApp</a>
      </div>
    </>
  );
}
