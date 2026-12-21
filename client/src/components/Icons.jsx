const base = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.3, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, focusable: false };

export const Icon = ({ name, size, ...rest }) => {
  const p = { ...base, ...(size ? { width: size, height: size } : {}), ...rest };
  switch (name) {
    case "truck": return <svg {...p}><path d="M2 6h11v10H2zM13 9h4l3 3v4h-7z"/><circle cx="6.5" cy="17.5" r="1.7"/><circle cx="16.5" cy="17.5" r="1.7"/></svg>;
    case "shield": return <svg {...p}><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.500-7-10V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/></svg>;
    case "gem": return <svg {...p}><path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18M9 4l-2 5 5 11 5-11-2-5"/></svg>;
    case "refresh": return <svg {...p}><path d="M20 11a8 8 0 0 0-14-4M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14 4M20 20v-4h-4"/></svg>;
    case "bag": return <svg {...p}><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>;
    case "search": return <svg {...p}><circle cx="11" cy="11" r="6.500"/><path d="M16 16l4 4"/></svg>;
    case "user": return <svg {...p}><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.500 4-6 8-6s7 1.500 8 6"/></svg>;
    case "menu": return <svg {...p}><path d="M4 8h16M4 16h16"/></svg>;
    case "close": return <svg {...p}><path d="M6 6l12 12M18 6L6 18"/></svg>;
    case "minus": return <svg {...p}><path d="M6 12h12"/></svg>;
    case "plus": return <svg {...p}><path d="M6 12h12M12 6v12"/></svg>;
    case "chevron": return <svg {...p}><path d="M6 9l6 6 6-6"/></svg>;
    case "arrow": return <svg {...p}><path d="M5 12h14M13 6l6 6-6 6"/></svg>;
    case "instagram": return <svg {...p}><rect x="4" y="4" width="16" height="16" rx="4.500"/><circle cx="12" cy="12" r="3.600"/><circle cx="16.800" cy="7.200" r=".6" fill="currentColor"/></svg>;
    case "facebook": return <svg {...p}><path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5v2.1H7v3.2h2.8V21h3.7Z" fill="currentColor"/></svg>;
    case "whatsapp": return <svg {...p}><path d="M4 20l1.200-4A8 8 0 1 1 8 18.800z"/><path d="M9 9c0 3 3 6 6 6l1-1.500-2-1-1 .8c-1-.4-2-1.400-2.400-2.400l.8-1-1-2z"/></svg>;
    case "eye": return <svg {...p}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>;
    case "eye-off": return <svg {...p}><path d="M4 4l16 16"/><path d="M9.9 5.8A9 9 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-2.600 3.400M6.400 7.400A17 17 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 4.200-1"/><path d="M9.900 9.900a3 3 0 0 0 4.200 4.200"/></svg>;
    case "check": return <svg {...p}><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>;
    default: return null;
  }
};
