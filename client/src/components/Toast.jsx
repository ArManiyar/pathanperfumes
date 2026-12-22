import { useEffect } from "react";
import { useStore } from "../store/Store.jsx";

/** One short message at a time, near the bottom; it can carry one action (View bag). */
export default function Toast() {
  const { toastMsg, clearToast } = useStore();
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(clearToast, toastMsg.action ? 5200 : 3400);
    return () => clearTimeout(t);
  }, [toastMsg]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div id="toast" className={toastMsg ? "show" : ""} role="status" aria-live="polite">
      {toastMsg && <>
        <span>{toastMsg.text}</span>
        {toastMsg.action && <button type="button" onClick={() => { clearToast(); toastMsg.action.run(); }}>{toastMsg.action.label}</button>}
      </>}
    </div>
  );
}
