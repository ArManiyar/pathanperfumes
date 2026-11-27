import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "";
// Your WhatsApp number: country code + number, no "+" or spaces
const WHATSAPP_NUMBER = "919538517667";

export default function App() {
  const [message, setMessage] = useState("Hello from Pathan Perfumes");
  const [products, setProducts] = useState([]);
  const [apiDown, setApiDown] = useState(false);

  useEffect(() => {
    fetch(`${API}/api/hello`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setMessage(d.message))
      .catch(() => setApiDown(true));

    fetch(`${API}/api/products?limit=6`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setProducts(d.items || []))
      .catch(() => {});
  }, []);

  return (
    <main>
      <h1>{message}</h1>
      <div className="rule" />
      <p>Our fragrances and attars are on their way. The store opens soon.</p>

      {products.length > 0 && (
        <section className="grid">
          {products.map((p) => (
            <article key={p._id} className="card">
              <h2>{p.name}</h2>
              <p className="small">{p.description}</p>
              {p.variants[0] && (
                <span className="price">
                  From ₹{Math.min(...p.variants.map((v) => v.price))}
                </span>
              )}
            </article>
          ))}
        </section>
      )}

      <a
        className="btn"
        href={`https://wa.me/${WHATSAPP_NUMBER}?text=Hello%20Pathan%20Perfumes`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Message us on WhatsApp
      </a>

      {apiDown && import.meta.env.DEV && (
        <small className="note">API not reachable. Start the server on port 5000.</small>
      )}
    </main>
  );
}
