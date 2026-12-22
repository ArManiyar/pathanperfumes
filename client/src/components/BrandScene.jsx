import { STEM, BOWL, DOTS } from "./Logo.jsx";

// Dust in the beam of light: fixed positions, so the scene is the same on every visit.
const MOTES = [[367,530,1.9,-106,9,6.46,7.1],[307,585,1.7,-103,-14,3.28,8.2],[337,485,.9,-55,-8,6.41,10.8],[191,545,1.1,-83,-13,.01,11.4],[210,388,2.1,-101,-8,6.73,9.7],[388,385,2,-88,17,6.26,8.5],[267,375,1.1,-45,-7,4.22,7],[388,421,1.3,-97,-1,2.21,9.4],[398,345,2.1,-42,9,5.91,7.1],[429,429,1.6,-41,-16,1.27,11.8],[205,534,2,-106,-6,2.48,9.6],[425,359,1.8,-96,13,.26,11.7],[165,422,1.6,-104,-6,6.47,9.7],[249,416,1.1,-45,-13,4.82,12],[191,343,2.1,-77,-3,1.66,10],[444,453,1.4,-44,15,.23,9.5],[449,365,1.8,-106,5,5.52,7.5],[295,370,1.9,-61,-2,7,11.3]];

/**
 * The opening picture: a black-and-gold Pathan bottle settling onto a stone plinth inside a softly lit, fluted arch.
 * Drawn in SVG so it is sharp on every screen and costs no image download. The bottle is the house's own design, not a product photo.
 */
export default function BrandScene() {
  return (
    <svg className="scene" viewBox="0 0 640 760" role="img" aria-label="A black and gold Pathan Perfumes bottle standing on a stone plinth inside a softly lit arch">
      <defs>
        <linearGradient id="bs-glass" x1="140" y1="0" x2="260" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#3A3A3A" /><stop offset=".06" stopColor="#0E0E0E" /><stop offset=".5" stopColor="#050505" /><stop offset=".94" stopColor="#0E0E0E" /><stop offset="1" stopColor="#2E2E2E" /></linearGradient>
        <linearGradient id="bs-edge" x1="140" y1="126" x2="260" y2="286" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".35" stopColor="#7A7A7A" /><stop offset=".7" stopColor="#262626" /><stop offset="1" stopColor="#D4AF37" /></linearGradient>
        <linearGradient id="bs-liq" x1="0" y1="146" x2="0" y2="262" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#2C2A26" /><stop offset=".35" stopColor="#141311" /><stop offset="1" stopColor="#030303" /></linearGradient>
        <linearGradient id="bs-liqshade" x1="150" y1="0" x2="250" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#000" stopOpacity=".6" /><stop offset=".22" stopColor="#000" stopOpacity="0" /><stop offset=".62" stopColor="#fff" stopOpacity=".1" /><stop offset=".8" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".65" /></linearGradient>
        <linearGradient id="bs-base" x1="0" y1="258" x2="0" y2="286" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#8A8A8A" stopOpacity=".45" /><stop offset=".5" stopColor="#101010" stopOpacity=".95" /><stop offset="1" stopColor="#BDBDBD" stopOpacity=".55" /></linearGradient>
        <linearGradient id="bs-shine" x1="0" y1="132" x2="0" y2="280" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fff" stopOpacity=".75" /><stop offset=".55" stopColor="#fff" stopOpacity=".22" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <linearGradient id="bs-metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#5C4410" /><stop offset=".22" stopColor="#C9A13B" /><stop offset=".4" stopColor="#FFF4C7" /><stop offset=".55" stopColor="#B08A2E" /><stop offset=".8" stopColor="#E8C766" /><stop offset="1" stopColor="#5C4410" /></linearGradient>
        <linearGradient id="bs-mono" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF4C7" /><stop offset="1" stopColor="#C9A13B" /></linearGradient>
        <radialGradient id="bs-shadow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#000" stopOpacity=".7" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <linearGradient id="bs-refl" x1="0" y1="286" x2="0" y2="336" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fff" stopOpacity=".16" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id="bs-reflmask" maskUnits="userSpaceOnUse" x="100" y="286" width="200" height="60"><rect x="100" y="286" width="200" height="60" fill="url(#bs-refl)" /></mask>
        <pattern id="bs-flute" width="22" height="760" patternUnits="userSpaceOnUse">
          <rect width="22" height="760" fill="#E6D7C4" /><rect width="11" height="760" fill="#F1E6D8" />
          <rect x="10" width="2" height="760" fill="#FFFFFF" opacity=".55" /><rect x="20" width="2" height="760" fill="#D2BFA8" opacity=".6" />
        </pattern>
        <linearGradient id="bs-wallfade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#F5EDE3" /><stop offset=".25" stopColor="#F5EDE3" stopOpacity="0" /><stop offset="1" stopColor="#F5EDE3" stopOpacity=".15" /></linearGradient>
        <radialGradient id="bs-archlight" cx=".5" cy=".38" r=".7"><stop offset="0" stopColor="#FFF8EF" /><stop offset=".45" stopColor="#F0DCC4" /><stop offset="1" stopColor="#C99F78" /></radialGradient>
        <linearGradient id="bs-archrim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".5" stopColor="#DCC3A9" /><stop offset="1" stopColor="#B9946F" /></linearGradient>
        <linearGradient id="bs-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF6EC" stopOpacity=".55" /><stop offset="1" stopColor="#FFF6EC" stopOpacity="0" /></linearGradient>
        <linearGradient id="bs-plinthtop" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#CDB59B" /><stop offset=".45" stopColor="#FCF5EC" /><stop offset="1" stopColor="#C1A587" /></linearGradient>
        <linearGradient id="bs-plinthside" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#B59473" /><stop offset=".35" stopColor="#EAD9C5" /><stop offset=".6" stopColor="#D0B593" /><stop offset="1" stopColor="#A68261" /></linearGradient>
        <linearGradient id="bs-sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".38" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <clipPath id="bs-glassclip"><rect x="140" y="128" width="120" height="158" rx="18" /></clipPath>
        <clipPath id="bs-archclip"><path d="M96 760V318A224 224 0 0 1 544 318V760Z" /></clipPath>
        <filter id="bs-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" /></filter>
      </defs>
      <rect width="640" height="760" fill="url(#bs-flute)" />
      <rect width="640" height="760" fill="url(#bs-wallfade)" />
      <path d="M84 760V318A236 236 0 0 1 556 318V760Z" fill="url(#bs-archrim)" />
      <path className="glow" d="M96 760V318A224 224 0 0 1 544 318V760Z" fill="url(#bs-archlight)" />
      <g clipPath="url(#bs-archclip)">
        <path d="M250 94L390 94L470 620L170 620Z" fill="url(#bs-beam)" opacity=".6" />
        {MOTES.map(([cx, cy, r, rise, sway, delay, dur], i) => (
          <circle key={i} className="mote" cx={cx} cy={cy} r={r} fill="#B9773F" style={{ "--rise": `${rise}px`, "--sway": `${sway}px`, animationDelay: `${delay}s`, animationDuration: `${dur}s` }} />
        ))}
      </g>
      <ellipse cx="320" cy="628" rx="210" ry="34" fill="#000" opacity=".35" filter="url(#bs-soft)" />
      <path d="M130 612H510V760H130Z" fill="url(#bs-plinthside)" />
      <ellipse cx="320" cy="612" rx="190" ry="28" fill="url(#bs-plinthtop)" />
      <ellipse cx="320" cy="612" rx="190" ry="28" fill="none" stroke="#F6E6D6" strokeOpacity=".55" strokeWidth="1.2" />
      <ellipse className="shadow" cx="320" cy="616" rx="96" ry="10" fill="#1A0F09" opacity=".55" filter="url(#bs-soft)" />
      <g className="settle">
        <g className="float">
          <g transform="translate(320 614) scale(1.5) translate(-200 -287)">
            <ellipse cx="200" cy="289" rx="92" ry="9" fill="url(#bs-shadow)" />
            <g mask="url(#bs-reflmask)"><g transform="translate(0 574) scale(1 -1)" opacity=".5">
              <rect x="140" y="126" width="120" height="160" rx="18" fill="#1A1A1A" />
              <path d="M151 150Q200 144 249 150V254Q249 262 241 262H159Q151 262 151 254Z" fill="#2A2A2A" />
            </g></g>
            <g>
              <rect x="184" y="84" width="34" height="26" rx="4" fill="url(#bs-metal)" />
              <rect x="184" y="84" width="34" height="3" rx="1.5" fill="#FFF8DC" opacity=".6" />
              <rect x="216" y="92" width="7" height="8" rx="2" fill="url(#bs-metal)" />
              <ellipse cx="223" cy="96" rx="1.2" ry="1.8" fill="#000" />
            </g>
            <rect x="190" y="106" width="22" height="8" fill="#2A2008" />
            <rect x="180" y="110" width="42" height="20" rx="3" fill="url(#bs-metal)" />
            <path d="M180 116H222M180 121H222M180 126H222" stroke="#3A2A08" strokeOpacity=".5" strokeWidth="1" />
            <path d="M180 114.5H222M180 119.5H222M180 124.5H222" stroke="#FFF8DC" strokeOpacity=".45" strokeWidth="1" />
            <rect x="140" y="128" width="120" height="158" rx="18" fill="url(#bs-glass)" />
            <path d="M151 150Q200 144 249 150V254Q249 262 241 262H159Q151 262 151 254Z" fill="url(#bs-liq)" />
            <path d="M151 150Q200 144 249 150V254Q249 262 241 262H159Q151 262 151 254Z" fill="url(#bs-liqshade)" />
            <ellipse cx="200" cy="148.5" rx="48" ry="3" fill="#fff" opacity=".18" />
            <path d="M200 130V256" stroke="#fff" strokeOpacity=".22" strokeWidth="2.2" />
            <path d="M200 147V256" stroke="#000" strokeOpacity=".5" strokeWidth="1" />
            <svg x="185" y="186" width="30" height="46" viewBox="30 20 140 214" opacity=".92">
              <path d={STEM} fill="url(#bs-mono)" /><path d={BOWL} fill="url(#bs-mono)" />{DOTS.map((d) => <path key={d} d={d} fill="#E8C766" />)}
            </svg>
            <rect x="143" y="262" width="114" height="22" rx="10" fill="url(#bs-base)" />
            <path d="M152 266H248" stroke="#fff" strokeOpacity=".4" strokeWidth="1.2" />
            <rect x="140" y="128" width="120" height="158" rx="18" fill="none" stroke="url(#bs-edge)" strokeWidth="3" />
            <rect x="145" y="134" width="7" height="140" rx="3.5" fill="url(#bs-shine)" />
            <rect x="155" y="138" width="2.5" height="110" rx="1.25" fill="url(#bs-shine)" opacity=".7" />
            <rect x="249" y="140" width="3" height="120" rx="1.5" fill="url(#bs-shine)" opacity=".55" />
            <path d="M154 131H246" stroke="#fff" strokeOpacity=".55" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="150" cy="138" r="2.4" fill="#fff" opacity=".8" />
            <g clipPath="url(#bs-glassclip)"><rect className="sweep" x="140" y="120" width="44" height="180" fill="url(#bs-sweep)" /></g>
          </g>
        </g>
      </g>
    </svg>
  );
}
