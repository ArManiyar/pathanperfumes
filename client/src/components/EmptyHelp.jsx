import { Icon } from "./Icons.jsx";
import { Picture } from "./Bottle.jsx";
import { useStore } from "../store/Store.jsx";
import { askUrl, inr, panelOf, soldOut } from "../lib/catalog.js";
import { finderWorks } from "../lib/scent.js";

/**
 * What an empty bag offers instead of a dead end: the perfumes they saved (in stock first), the scent finder,
 * and a person on WhatsApp. Each part shows only when it has something real behind it.
 */
export default function EmptyHelp({ onPick }) {
  const { saved, byId, products, demo, ready, openFinder } = useStore();
  const kept = saved.map((id) => byId(id)).filter(Boolean);
  const mine = [...kept.filter((p) => !soldOut(p)), ...kept.filter(soldOut)].slice(0, 3);
  const finder = ready && finderWorks(products, demo);
  return (
    <div className="ehelp">
      {mine.length > 0 && (
        <section className="eh-saved" aria-labelledby="eh-saved-h">
          <h3 id="eh-saved-h">You saved {mine.length === 1 ? "this" : "these"}</h3>
          <ul>
            {mine.map((p) => (
              <li key={p.id}>
                <button type="button" className="eh-row" onClick={() => onPick(p.id)}>
                  <span className="bthumb" data-panel={panelOf(p) === "clay" ? "clay" : "stone"}><Picture p={p} /></span>
                  <span className="eh-nm"><b>{p.name}</b><small>{soldOut(p) ? "Sold out" : `${p.variants.length > 1 ? "from " : ""}${inr(p.price)}`}</small></span>
                  <Icon name="arrow" size={16} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ul className="eh-ways">
        {finder && <li><Icon name="search" size={18} /><span>Not sure where to start? <button type="button" className="linkbtn" onClick={openFinder}>Find your scent in 3 questions</button></span></li>}
        <li><Icon name="whatsapp" size={18} /><span>Or tell us a scent you love and we’ll suggest a few. <a className="linkbtn" href={askUrl()} target="_blank" rel="noopener noreferrer">Ask us on WhatsApp</a></span></li>
      </ul>
    </div>
  );
}
