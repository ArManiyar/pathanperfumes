import { Component } from "react";
import "../Maintenance.css";
import { Mark } from "./Logo.jsx";
import { askUrl } from "../lib/catalog.js";

/**
 * Shown instead of a blank page when something in the store crashes. It leans on nothing that could have caused the crash
 * (no store, no sign-in, no settings). Moving to another page clears it.
 */
export default class Broken extends Component {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error, info) { console.error("The page crashed:", error, info?.componentStack); }
  clear = () => { if (this.state.broken) this.setState({ broken: false }); };
  componentDidMount() { window.addEventListener("hashchange", this.clear); }
  componentWillUnmount() { window.removeEventListener("hashchange", this.clear); }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="maint broken" role="alert">
        <div className="maint-in">
          <Mark className="maint-mark" />
          <h1>This page stopped working</h1>
          <p className="maint-line">Sorry, that is our fault. Reload to carry on: your bag is still here.</p>
          <button type="button" className="goldbuy" onClick={() => window.location.reload()}>Reload the page</button>
          <p className="broken-more">Were you placing an order? <a href="#orders">Check your orders</a> first, so you do not order twice.</p>
          <p className="broken-more"><a href={askUrl("Hello Pathan Perfumes, the website stopped working for me. ")} target="_blank" rel="noopener noreferrer">Message us on WhatsApp</a> if it keeps happening.</p>
        </div>
      </main>
    );
  }
}
