import { beforeEach, describe, expect, it } from "vitest";
import { POST as agree } from "@/app/api/portal/extension/route";
import { GET as getPortal } from "@/app/api/portal/route";
import { PATCH as patchExtension } from "@/app/api/staff/extensions/[id]/route";
import { GET as getExtensions } from "@/app/api/staff/extensions/route";
import { data, resetData } from "@/lib/data/store";
import { balanceOf, lastDayForPapers, lastPaperExpected, shareOfWay } from "@/lib/extension";
import type { ExtensionsView } from "@/lib/extension-office";
import type { ChecklistItem } from "@/lib/types";

beforeEach(() => void resetData());

const partner = "fenwick-staff=marisol";
const dan = "fenwick-staff=dan";
const client = (id: string) => `fenwick-client=${id}`;
const request = (cookie: string, body?: unknown) => new Request("http://localhost/api", { headers: { cookie }, ...(body ? { method: "POST", body: JSON.stringify(body) } : {}) });
const view = async (cookie = partner) => (await (await getExtensions(request(cookie))).json()) as ExtensionsView;
const rowOf = async (id: string) => (await view()).rows.find((row) => row.id === id);
const move = async (cookie: string, id: string, body: object) => (await patchExtension(request(cookie, body), { params: Promise.resolve({ id }) })).status;
const agreeAs = async (id: string, pays: number) => (await agree(request(client(id), { pays }))).status;

describe("who will be late", () => {
  const k1: ChecklistItem = { id: "a", kind: "K-1", payer: "Ridge LP", title: null, reason: "", notThisYear: false };
  const w2: ChecklistItem = { id: "b", kind: "W-2", payer: "Labs", title: null, reason: "", notThisYear: false };
  const pastSeason = { papers: [{ name: "K-1 from Ridge LP", on: "2026-04-10" }, { name: "W-2 from Labs", on: "2026-02-03" }], startedOn: "", finishedOn: "" };

  it("follows from the missing paper that came last a year ago, on the same weekday", () => {
    expect(lastPaperExpected({ pastSeason }, [w2, k1], [])).toEqual({ name: "K-1 from Ridge LP", on: "2027-04-09" });
    expect(lastPaperExpected({ pastSeason }, [w2, { ...k1, notThisYear: true }], [])?.name).toBe("W-2 from Labs");
  });
  it("is unknown for a new client, and when nothing is missing", () => {
    expect(lastPaperExpected({ pastSeason: null }, [k1], [])).toBeNull();
    expect(lastPaperExpected({ pastSeason }, [], [])).toBeNull();
  });
  it("leaves ten days between the last paper and April 15", async () => {
    expect(lastDayForPapers()).toBe("2027-04-05");
    const { rows } = await view();
    const waiting = rows.filter((row) => row.step === "none");
    expect(waiting.filter((row) => row.isLate).map((row) => row.id)).toEqual(["yamada", "nyberg", "castellano"]);
    for (const { expected, isLate } of waiting) expect(isLate).toBe(expected!.on > "2027-04-05");
  });
  it("keeps every place on the track", () => {
    expect([shareOfWay("2027-03-01", "2027-03-09", "2027-04-15"), shareOfWay("2027-04-15", "2027-03-09", "2027-04-15"), shareOfWay("2027-05-01", "2027-04-20", "2027-04-15")]).toEqual([0, 1, 1]);
  });
});

describe("Form 4868", () => {
  it("owes nothing when more was paid than the tax", () => {
    expect([balanceOf({ tax: 9_000, paid: 8_000 }), balanceOf({ tax: 8_000, paid: 9_000 })]).toEqual([1_000, 0]);
  });
  it("goes from the preparer to the client to the IRS, and moves the day", async () => {
    expect(await move(partner, "nyberg", { action: "file" })).toBe(409);
    expect(await agreeAs("nyberg", 0)).toBe(409);
    expect(await move(partner, "nyberg", { action: "ask", tax: 12_000, paid: 9_000 })).toBe(200);
    expect(await move(partner, "nyberg", { action: "file" })).toBe(409);
    expect(await agreeAs("nyberg", 3_001)).toBe(400);
    expect(await agreeAs("nyberg", 1_000)).toBe(200);
    expect(await agreeAs("nyberg", 1_000)).toBe(409);
    expect(await move(partner, "nyberg", { action: "file" })).toBe(200);
    expect(await rowOf("nyberg")).toMatchObject({ step: "filed", form: { balance: 3_000, agreed: { pays: 1_000 } } });
    for (const action of [{ action: "file" }, { action: "take-back" }, { action: "ask", tax: 1, paid: 1 }]) expect(await move(partner, "nyberg", action)).toBe(409);
  });
  it("needs a new yes after the amounts change", async () => {
    expect((await rowOf("lindgren"))!.step).toBe("file");
    await move(partner, "lindgren", { action: "ask", tax: 9_000, paid: 8_640 });
    expect((await rowOf("lindgren"))!.step).toBe("client");
  });
  it("takes whole dollars only, and is closed for a return the IRS already has", async () => {
    expect(await move(partner, "nyberg", { action: "ask", tax: -5, paid: 0 })).toBe(400);
    expect(await move(partner, "nyberg", { action: "ask", tax: 10.5, paid: 0 })).toBe(400);
    expect(await move(partner, "abbott", { action: "ask", tax: 100, paid: 0 })).toBe(409);
  });
  it("is closed to other preparers", async () => {
    expect(await move(dan, "nyberg", { action: "ask", tax: 100, paid: 0 })).toBe(404);
    expect((await view(dan)).rows.every((row) => row.preparer === "Dan Merritt")).toBe(true);
  });
  it("shows the client what they owe, but not how we got there", async () => {
    const portal = await (await getPortal(request(client("boateng")))).json();
    expect(portal.extension).toEqual({ balance: 1_350, agreed: null, filedOn: null, deadline: "2027-04-15", extendedDeadline: "2027-10-15" });
    expect(data().households.find((h) => h.id === "boateng")!.extension!.agreed).toBeNull();
  });
});
