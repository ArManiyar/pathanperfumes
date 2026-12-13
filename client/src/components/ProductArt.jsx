const SHAPES = ["square", "dark", "round", "tall"];

/** The stand-in picture for a perfume that has no uploaded photo yet. `tone` is "light" or "dark". */
export const artUrl = (art, tone = "light") => `/art/${SHAPES.includes(art?.shape) ? art.shape : "square"}-${tone}.webp`;

/** A perfume's own photo, or the stand-in bottle clearly marked as an illustration. */
export function ProductArt({ p, tone = "light", lazy = true }) {
  return (
    <>
      <img src={p.image || artUrl(p.art, tone)} alt={p.image ? p.name : ""} width="720" height="900" loading={lazy ? "lazy" : "eager"} decoding="async" />
      {!p.image && <span className="art-note">Illustration</span>}
    </>
  );
}
