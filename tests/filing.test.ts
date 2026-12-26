import { beforeEach, describe, expect, it } from "vitest";
import { POST as sign } from "@/app/api/portal/signatures/route";
import { GET as getPortal } from "@/app/api/portal/route";
import { PATCH as patchFiling } from "@/app/api/staff/filing/[id]/route";
import { GET as getFiling } from "@/app/api/staff/filing/route";
import { GET as getHousehold, PATCH as patchHousehold } from "@/app/api/staff/households/[id]/route";
import { PATCH as patchInvoice } from "@/app/api/staff/invoices/[id]/route";
import { GET as getInvoices } from "@/app/api/staff/invoices/route";
import { TODAY } from "@/lib/clock";
import { data, resetData } from "@/lib/data/store";
import { daysLate, invoiceDue, invoiceTotal, signersOf } from "@/lib/filing";
import type { FilingView, InvoicesView } from "@/lib/filing-office";
import type { HouseholdView } from "@/lib/office";
import type { PortalView } from "@/lib/portal";

beforeEach(() => void resetData());

const partner = "fenwick-staff=marisol";
const dan = "fenwick-staff=dan";
const client = (id: string) => `fenwick-client=${id}`;
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const request = (cookie: string, body?: unknown) => new Request("http://localhost/api", { headers: { cookie }, ...(body ? { method: "POST", body: JSON.stringify(body) } : {}) });
const read = async <T>(response: Promise<Response>) => (await (await response).json()) as T;

const move = async (cookie: string, id: string, body: object) => (await patchFiling(request(cookie, body), at(id))).status;
const signAs = async (id: string, signer: string, typedName = signer) => (await sign(request(client(id), { signer, typedName }))).status;
const stepOf = async (id: string) => (await read<FilingView>(getFiling(request(partner)))).rows.find((row) => row.id === id)?.step;

describe("signers", () => {
  it("are read from the names on the return", () => {
    expect(signersOf("Cole and Tess Jamison")).toEqual(["Cole Jamison", "Tess Jamison"]);
    expect(signersOf("Owen Lattimer")).toEqual(["Owen Lattimer"]);
  });
});

describe("the example season", () => {
  it("has every step in it, and nothing after today", async () => {
    const { rows } = await read<FilingView>(getFiling(request(partner)));
    expect(new Set(rows.map((row) => row.step))).toEqual(new Set(["check", "sign", "file", "sent", "rejected", "accepted"]));
    expect(rows).toHaveLength(data().households.filter((h) => h.finishedOn).length);
    for (const { checkedOn, checkedBy, signatures, filedOn, answer, invoice } of Object.values(data().filings)) {
      const days = [checkedOn, ...signatures.map((s) => s.on), filedOn, answer?.on].filter((day) => day != null);
      expect([...days].sort()).toEqual(days);
      for (const day of [...days, invoice?.paidOn ?? TODAY]) expect(day <= TODAY).toBe(true);
      expect(Boolean(checkedBy)).toBe(Boolean(invoice));
    }
  });
});

describe("from a finished return to the IRS", () => {
  it("goes through the partner, the client and the filing", async () => {
    await patchHousehold(request(dan, { action: "finish" }), at("osborne"));
    expect(await stepOf("osborne")).toBe("check");
    expect(await move(dan, "osborne", { action: "approve" })).toBe(403);
    expect(await signAs("osborne", "Ruth Osborne")).toBe(409);
    expect(await move(partner, "osborne", { action: "approve" })).toBe(200);
    expect(await move(partner, "osborne", { action: "approve" })).toBe(409);
    expect(await move(dan, "osborne", { action: "file" })).toBe(409);
    expect(await signAs("osborne", "Ruth Osborne", " ruth  osborne ")).toBe(200);
    expect(await move(dan, "osborne", { action: "file" })).toBe(200);
    expect(await stepOf("osborne")).toBe("sent");
    expect(await move(dan, "osborne", { action: "file" })).toBe(409);
  });
  it("goes back to the preparer with a note, which leaves when the return is finished again", async () => {
    expect(await move(partner, "nakamura", { action: "send-back", note: "" })).toBe(400);
    expect(await move(partner, "nakamura", { action: "send-back", note: "The mortgage interest is missing." })).toBe(200);
    const open = await read<HouseholdView>(getHousehold(request(partner), at("nakamura")));
    expect(open).toMatchObject({ finishedOn: null, filingStep: null, sentBack: { by: "Marisol Ortiz", note: "The mortgage interest is missing." } });
    await patchHousehold(request(partner, { action: "finish" }), at("nakamura"));
    expect((await read<HouseholdView>(getHousehold(request(partner), at("nakamura")))).sentBack).toBeNull();
    expect(await stepOf("nakamura")).toBe("check");
  });
  it("can be filed again after the IRS said no", async () => {
    expect(await stepOf("gupta")).toBe("rejected");
    expect(await move(partner, "gupta", { action: "file" })).toBe(200);
    expect(await stepOf("gupta")).toBe("sent");
  });
  it("stays closed to other preparers and for returns in preparation", async () => {
    expect(await move(dan, "gupta", { action: "file" })).toBe(404);
    expect(await move(partner, "osborne", { action: "file" })).toBe(409);
    const mine = await read<FilingView>(getFiling(request(dan)));
    expect(new Set(mine.rows.map((row) => row.preparer))).toEqual(new Set(["Dan Merritt"]));
  });
});

describe("a joint return", () => {
  it("needs both people, each with their own name", async () => {
    expect(await stepOf("jamison")).toBe("sign");
    expect(await signAs("jamison", "Cole Jamison")).toBe(409);
    expect(await signAs("jamison", "Tess Jamison", "Cole Jamison")).toBe(400);
    expect(await signAs("jamison", "Owen Lattimer")).toBe(404);
    expect(await signAs("jamison", "Tess Jamison")).toBe(200);
    expect(await stepOf("jamison")).toBe("file");
  });
  it("shows the client nothing before the partner check, and no office notes", async () => {
    expect((await read<PortalView>(getPortal(request(client("nakamura"))))).signing).toBeNull();
    const body = await (await getPortal(request(client("gupta")))).text();
    expect(body).toContain("Federal and Illinois return");
    expect(body).not.toContain("already on another one");
  });
});

describe("invoices", () => {
  it("cost what the papers in the return say", () => {
    const linesOf = (id: string) => data().filings[id].invoice!.lines;
    expect(linesOf("abbott").map((line) => line.amount)).toEqual([380]);
    expect(linesOf("iverson").map((line) => line.name)).toContain("Freelance business");
    expect(linesOf("hollis").map((line) => line.name)).toContain("Return for another state");
  });
  it("are late after two weeks, until they are paid", () => {
    const invoice = { number: "1", lines: [{ name: "a", amount: 100 }, { name: "b", amount: 60 }], sentOn: "2027-02-20", paidOn: null };
    expect(invoiceTotal(invoice)).toBe(160);
    expect(invoiceDue(invoice)).toBe("2027-03-06");
    expect([daysLate(invoice, "2027-03-06"), daysLate(invoice, "2027-03-09"), daysLate({ ...invoice, paidOn: "2027-03-08" }, "2027-03-09")]).toEqual([0, 3, 0]);
  });
  it("are for partners only, and a wrong payment can be taken back", async () => {
    expect((await getInvoices(request(dan))).status).toBe(403);
    const pay = async (cookie: string, paid: boolean) => (await patchInvoice(request(cookie, { paid }), at("bianchi"))).status;
    const before = await read<InvoicesView>(getInvoices(request(partner)));
    expect(before.open[0]).toMatchObject({ id: "bianchi" });
    expect(before.open[0].daysLate).toBeGreaterThan(0);
    expect([await pay(dan, true), await pay(partner, false), await pay(partner, true)]).toEqual([403, 409, 200]);
    const after = await read<InvoicesView>(getInvoices(request(partner)));
    expect(after.totals.paid - before.totals.paid).toBe(before.open[0].total);
    expect(await pay(partner, false)).toBe(200);
  });
  it("have numbers that never repeat", async () => {
    await move(partner, "mbeki", { action: "approve" });
    await move(partner, "nakamura", { action: "approve" });
    const numbers = Object.values(data().filings).map((filing) => filing.invoice?.number);
    expect(new Set(numbers).size).toBe(numbers.length);
  });
});
