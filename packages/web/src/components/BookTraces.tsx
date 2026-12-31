import { useEffect, useState } from "react";
import type { TraceKept } from "@brain/shared";
import { getTracesKept } from "../api/traces.js";

/** What has come home of hers, each beside the memory it rested on. No counts, and nothing here until the first one. */
export default function BookTraces() {
  const [kept, setKept] = useState<TraceKept[]>([]);
  useEffect(() => {
    let alive = true;
    void getTracesKept().then((k) => {
      if (alive && k) setKept(k);
    });
    return () => {
      alive = false;
    };
  }, []);
  if (kept.length === 0) return null;
  return (
    <section className="book-lines" aria-label="What came home">
      <h3>What came home</h3>
      <ul>
        {kept.map((t) => (
          <li key={t.id}>
            <span className="book-line-title">✧ A light of hers, from beside “{t.label}”</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
