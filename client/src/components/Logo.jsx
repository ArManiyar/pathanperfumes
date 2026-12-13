/** The mark: a P whose hollow is a falling drop of attar. */
export const MARK = "M14 58V8h20a18 18 0 0 1 0 36H22v14ZM34 14c4 6 8 9 8 14a8 8 0 0 1-16 0c0-5 4-8 8-14Z";

export function Logo({ className = "" }) {
  return (
    <a className={`logo ${className}`} href="#" aria-label="Pathan Perfumes home">
      <svg viewBox="12 6 42 54" aria-hidden="true" focusable="false"><path d={MARK} fill="currentColor" fillRule="evenodd" /></svg>
      <span>Pathan Perfumes</span>
    </a>
  );
}
