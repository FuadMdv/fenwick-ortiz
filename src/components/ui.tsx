import { RotateCw } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./ui.module.css";

export function PageHead({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <header className={styles.head}>
      <div>
        <h1>{title}</h1>
        {note && <p>{note}</p>}
      </div>
      {children}
    </header>
  );
}

/** A bordered block of a screen. `side` stands across from its name. */
export function Panel({ title, side, children }: { title?: ReactNode; side?: ReactNode; children: ReactNode }) {
  return (
    <section className={styles.panel}>
      {title && <header><h2>{title}</h2>{side}</header>}
      {children}
    </section>
  );
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return <div className="empty"><b>{title}</b>{children}</div>;
}

/** Stands in while a screen loads, and says so when it cannot. */
export function Loading({ error }: { error?: string }) {
  if (!error) return <p className="empty" role="status">Loading</p>;
  return (
    <div className="empty" role="alert">
      <h1>This screen did not open</h1>
      <p>{error}</p>
      <button className="btn" onClick={() => window.location.reload()}><RotateCw /> Try again</button>
    </div>
  );
}
