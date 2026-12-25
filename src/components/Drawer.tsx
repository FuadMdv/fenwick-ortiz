"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import styles from "./drawer.module.css";

/** Side panel for one row's details. Mount it to open; Escape, the cross and a click outside close it. */
export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);

  return (
    <dialog ref={ref} className={styles.drawer} aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className={styles.head}>
        <h2>{title}</h2>
        <button className="btn" onClick={onClose}><X /> Close</button>
      </div>
      <div className={styles.body}>{children}</div>
    </dialog>
  );
}
