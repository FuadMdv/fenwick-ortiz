"use client";

import { CalendarClock, CalendarRange, FileSearch, Files, FolderCheck, PenLine, Receipt, Search, Smartphone, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { SignOut } from "@/components/sign-in/SignOut";
import { useAction, useApi } from "@/components/useApi";
import type { MenuView } from "@/lib/office";
import { initials } from "./words";
import styles from "./shell.module.css";

type MenuItem = { href: string; label: string; short: string; icon: ReactNode; count?: number; /** Left out of the tabs on a phone. The home screen links to it. */ isInMenuOnly?: boolean };

export function OfficeShell({ children }: { children: ReactNode }) {
  const { data: menu } = useApi<MenuView>("/api/staff/me");
  const path = usePathname();
  const isPartner = menu?.person.role !== "preparer";

  const items: MenuItem[] = [
    { href: "/", label: "Ready to start", short: "Ready", icon: <FolderCheck />, count: menu?.ready },
    { href: "/households", label: "Households", short: "Clients", icon: <Users /> },
    { href: "/review", label: "Review queue", short: "Review", icon: <FileSearch />, count: menu?.toCheck },
    { href: "/filing", label: "Sign and file", short: "Sign", icon: <PenLine />, count: menu?.toFile },
    { href: "/extensions", label: "More time", short: "Time", icon: <CalendarClock />, count: menu?.toExtend, isInMenuOnly: true },
    ...(isPartner ? [{ href: "/invoices", label: "Invoices", short: "Invoices", icon: <Receipt /> }, { href: "/season", label: "Season", short: "Season", icon: <CalendarRange /> }] : []),
  ];
  const isCurrent = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <div className={styles.app}>
      <aside className={styles.side}>
        <Link href="/" className={styles.brand}><span><Files /></span><b>Fenwick &amp; Ortiz</b></Link>
        <SearchBox />
        <nav className={styles.menu} aria-labelledby="menu-returns">
          <h2 id="menu-returns">Returns</h2>
          {items.map(({ href, label, icon, count }) => (
            <Link key={href} href={href} aria-current={isCurrent(href) ? "page" : undefined}>{icon}{label}{count ? <span>{count}</span> : null}</Link>
          ))}
        </nav>
        {menu?.people && (
          <nav className={styles.menu} aria-labelledby="menu-clients">
            <h2 id="menu-clients">Clients</h2>
            <Link href="/portal"><Smartphone />Client portal</Link>
          </nav>
        )}
        {menu && (menu.people ? <PersonSwitch person={menu.person} people={menu.people} /> : <div className={styles.signOut}><SignOut name={menu.person.name} /></div>)}
      </aside>

      <main className={styles.main}>
        {children}
        {menu && !menu.people && <div className={styles.signOutPhone}><SignOut name={menu.person.name} /></div>}
      </main>

      <nav className={styles.tabs} aria-label="Office, small screen">
        {items.filter((item) => !item.isInMenuOnly).map(({ href, short, icon }) => <Link key={href} href={href} aria-current={isCurrent(href) ? "page" : undefined}>{icon}{short}</Link>)}
      </nav>
    </div>
  );
}

/** Finds a household by name. The slash key jumps here from anywhere outside a field. */
function SearchBox() {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      const isTyping = event.target instanceof HTMLElement && event.target.closest("input, textarea, select, dialog");
      if (event.key !== "/" || isTyping) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);

  return (
    <form className={styles.search} action="/households" role="search">
      <Search />
      <input ref={input} name="q" placeholder="Find a household" aria-label="Find a household" />
      <kbd>/</kbd>
    </form>
  );
}

type SwitchProps = { person: MenuView["person"]; people: NonNullable<MenuView["people"]> };

/** Only in the demo: shows how the same screens look to a partner and to a preparer. */
function PersonSwitch({ person: current, people }: SwitchProps) {
  const { run, busy } = useAction();
  return (
    <label className={styles.person}>
      <span className={styles.face}>{initials(current.name)}</span>
      <select aria-label="Signed in as" value={current.id} disabled={busy} onChange={(e) => run("/api/session", "POST", { side: "staff", id: e.target.value })}>
        {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
      </select>
      <small>{current.role === "partner" ? "Partner" : "Preparer"}</small>
    </label>
  );
}
