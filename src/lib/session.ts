import { AsyncLocalStorage } from "node:async_hooks";
import { redirect } from "next/navigation";
import { companyDatabase } from "@/company/database";
import { signedInStaff } from "@/company/session";
import { data } from "./data/store";
import { AppError } from "./errors";
import type { Household, Staff } from "./types";

/**
 * In the demo a cookie only names a made-up person. Staff and clients have one each, so one browser can hold both.
 * An office with its own tables has accounts: whoever signs in is either staff or belongs to one household.
 */
export const STAFF_COOKIE = "fenwick-staff";
export const CLIENT_COOKIE = "fenwick-client";

const DEFAULT_STAFF = "marisol";
const DEFAULT_CLIENT = "harper";

export const isDemo = () => companyDatabase() === null;

/** `householdId` is null for staff. */
type Visitor = { id: string; householdId: string | null };
const visitors = new AsyncLocalStorage<Visitor | null>();

async function visitor(): Promise<Visitor | null> {
  const row = await signedInStaff();
  return row && { id: String(row.id), householdId: row.household_id as string | null };
}

/** Finds out who is asking before the data is opened. */
export const asVisitor = async <T>(work: () => T | Promise<T>): Promise<T> => (isDemo() ? work() : visitors.run(await visitor(), work));

/** For the layouts: sends everyone to their own side. */
export async function requireSide(side: "office" | "portal") {
  if (isDemo()) return;
  const person = await visitor();
  if (!person) redirect("/sign-in");
  const own = person.householdId ? "portal" : "office";
  if (own !== side) redirect(own === "portal" ? "/portal" : "/");
}

function cookie(request: Request, name: string) {
  const pairs = (request.headers.get("cookie") ?? "").split(/;\s*/).map((pair) => pair.split("="));
  return pairs.find(([key]) => key === name)?.[1];
}

/** The person in the demo's cookie, else the example. In an office only the person who signed in. */
function find<T extends { id: string }>(people: T[], signedInId: string | null | undefined, chosenId: string | undefined, example: string): T {
  const person = isDemo() ? people.find(({ id }) => id === chosenId) ?? people.find(({ id }) => id === example) : people.find(({ id }) => id === signedInId);
  if (!person) throw new AppError(401, "Please sign in.");
  return person;
}

export const staffFrom = (request: Request): Staff => find(data().staff, visitors.getStore()?.id, cookie(request, STAFF_COOKIE), DEFAULT_STAFF);
export const clientFrom = (request: Request): Household => find(data().households, visitors.getStore()?.householdId, cookie(request, CLIENT_COOKIE), DEFAULT_CLIENT);
