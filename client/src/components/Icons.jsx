const base = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, focusable: false };

/** One stroke family for every icon on the store and in the admin panel. */
export const Icon = ({ name, size, ...rest }) => {
  const p = { ...base, ...(size ? { width: size, height: size } : {}), ...rest };
  switch (name) {
    case "truck": return <svg {...p}><path d="M2 6h11v10H2zM13 9h4l3 3v4h-7z"/><circle cx="6.5" cy="17.5" r="1.7"/><circle cx="16.5" cy="17.5" r="1.7"/></svg>;
    case "shield": return <svg {...p}><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>;
    case "clock": return <svg {...p}><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>;
    case "drop": return <svg {...p}><path d="M12 3c3.6 4.6 6 7.9 6 11a6 6 0 0 1-12 0c0-3.1 2.4-6.4 6-11z"/><path d="M9 14.5a3 3 0 0 0 2.6 2.9"/></svg>;
    case "gem": return <svg {...p}><path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18M9 4l-2 5 5 11 5-11-2-5"/></svg>;
    case "refresh": return <svg {...p}><path d="M20 11a8 8 0 0 0-14-4M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14 4M20 20v-4h-4"/></svg>;
    case "bag": return <svg {...p}><path d="M5 8h14l-1 12H6Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>;
    case "search": return <svg {...p}><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/></svg>;
    case "user": return <svg {...p}><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>;
    case "home": return <svg {...p}><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4Z"/></svg>;
    case "flask": return <svg {...p}><path d="M9 3h6M10 3v3.5L7 9v11a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V9l-3-2.5V3"/><path d="M7 14h10"/></svg>;
    case "star": return <svg {...p}><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>;
    case "heart": return <svg {...p}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg>;
    case "share": return <svg {...p}><circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1"/></svg>;
    case "close": return <svg {...p} strokeWidth="2"><path d="M6 6l12 12M18 6L6 18"/></svg>;
    case "minus": return <svg {...p} strokeWidth="2"><path d="M5 12h14"/></svg>;
    case "plus": return <svg {...p} strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>;
    case "chevron": return <svg {...p}><path d="M6 9l6 6 6-6"/></svg>;
    case "prev": return <svg {...p} strokeWidth="2"><path d="M15 6l-6 6 6 6"/></svg>;
    case "next": return <svg {...p} strokeWidth="2"><path d="M9 6l6 6-6 6"/></svg>;
    case "arrow": return <svg {...p} strokeWidth="1.8"><path d="M5 12h14M13 6l6 6-6 6"/></svg>;
    case "back": return <svg {...p} strokeWidth="1.8"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>;
    case "pause": return <svg {...p} fill="currentColor" stroke="none"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>;
    case "play": return <svg {...p} fill="currentColor" stroke="none"><path d="M8 5v14l11-7Z"/></svg>;
    case "lock": return <svg {...p}><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>;
    case "calendar": return <svg {...p}><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>;
    case "gift": return <svg {...p}><rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9c2 0 6 1 6-1.5S14 5 12 9Z"/></svg>;
    case "instagram": return <svg {...p} strokeWidth="1.4"><rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.8" cy="7.2" r=".6" fill="currentColor"/></svg>;
    case "facebook": return <svg {...p}><path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5v2.1H7v3.2h2.8V21h3.7Z" fill="currentColor" stroke="none"/></svg>;
    case "whatsapp": return <svg {...p} strokeWidth="1.8"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19Z"/><path d="M9 9.5c.3 2 2.3 4.2 4.5 4.8l1.2-1.1 1.8.9c-.2 1-1.1 1.8-2.2 1.7C11 15.5 8.5 13 8.2 10.3 8 9.3 8.8 8.4 9.8 8.2l.9 1.8Z"/></svg>;
    case "eye": return <svg {...p} strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>;
    case "eye-off": return <svg {...p} strokeWidth="1.8"><path d="M4 4l16 16"/><path d="M9.9 5.8A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.4 7.4A17 17 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.2-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>;
    case "check": return <svg {...p} strokeWidth="2.2"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>;
    // admin
    case "chart": return <svg {...p}><path d="M3.5 20.5h17"/><path d="M6.5 16.5v-5M11 16.5V6.5M15.5 16.5v-7M20 16.5v-10"/></svg>;
    case "video": return <svg {...p}><rect x="2.5" y="6" width="13.5" height="12" rx="2.5"/><path d="M16 10.5l5.5-3v9l-5.5-3z"/><circle cx="6.5" cy="10" r=".9" fill="currentColor" stroke="none"/></svg>;
    case "grid": return <svg {...p}><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>;
    case "cash": return <svg {...p}><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/></svg>;
    case "box": return <svg {...p}><path d="M4 7l8-4 8 4v10l-8 4-8-4Z"/><path d="M4 7l8 4 8-4M12 11v10"/></svg>;
    case "ticket": return <svg {...p}><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4Z"/><path d="M10 9l4 6"/></svg>;
    case "store": return <svg {...p}><path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9"/><path d="M5 11v9h14v-9M10 20v-5h4v5"/></svg>;
    case "image": return <svg {...p}><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/></svg>;
    case "layers": return <svg {...p}><path d="M12 3l9 5-9 5-9-5Z"/><path d="M3 13l9 5 9-5"/></svg>;
    case "slides": return <svg {...p}><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 21h8M7 3h10"/></svg>;
    case "phone": return <svg {...p}><path d="M5 3.5h3.5l1.6 4.2-2.3 1.5a11 11 0 0 0 7 7l1.5-2.3 4.2 1.6V19a1.6 1.6 0 0 1-1.7 1.6C10.4 20.1 3.9 13.6 3.4 5.2A1.6 1.6 0 0 1 5 3.5z"/></svg>;
    case "pin": return <svg {...p}><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>;
    case "mail": return <svg {...p}><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>;
    case "exit": return <svg {...p}><path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/></svg>;
    default: return null;
  }
};
