import { data } from "./data/store";
import type { Household, Staff } from "./types";

/**
 * Staff and clients sign in separately, so one browser can hold both and neither opens the other's routes.
 * There are no passwords here: the cookie only names a made-up person. Real sign-in replaces these two functions.
 */
export const STAFF_COOKIE = "fenwick-staff";
export const CLIENT_COOKIE = "fenwick-client";

const DEFAULT_STAFF = "marisol";
const DEFAULT_CLIENT = "harper";

function cookie(request: Request, name: string) {
  const pairs = (request.headers.get("cookie") ?? "").split(/;\s*/).map((pair) => pair.split("="));
  return pairs.find(([key]) => key === name)?.[1];
}

export function staffFrom(request: Request): Staff {
  const id = cookie(request, STAFF_COOKIE);
  const { staff } = data();
  return staff.find((person) => person.id === id) ?? staff.find((person) => person.id === DEFAULT_STAFF)!;
}

export function clientFrom(request: Request): Household {
  const id = cookie(request, CLIENT_COOKIE);
  const { households } = data();
  return households.find((household) => household.id === id) ?? households.find((household) => household.id === DEFAULT_CLIENT)!;
}
