import { beforeEach, describe, expect, it } from "vitest";
import { GET as getFile } from "@/app/api/files/[id]/route";
import { PATCH as patchQuestion } from "@/app/api/portal/questions/[id]/route";
import { PATCH as patchItem } from "@/app/api/portal/items/[id]/route";
import { POST as upload } from "@/app/api/portal/documents/route";
import { GET as getPortal } from "@/app/api/portal/route";
import { GET as getHousehold, PATCH as patchHousehold } from "@/app/api/staff/households/[id]/route";
import { GET as getHouseholds } from "@/app/api/staff/households/route";
import { GET as getQueue } from "@/app/api/staff/queue/route";
import { POST as remind } from "@/app/api/staff/reminders/route";
import { POST as decide } from "@/app/api/staff/review/[id]/route";
import { GET as getReview } from "@/app/api/staff/review/route";
import { GET as getSeason } from "@/app/api/staff/season/route";
import type { HouseholdSummary, HouseholdView, QueueView, ReviewView, SeasonView } from "@/lib/office";
import type { PortalView } from "@/lib/portal";
import { ofHousehold, resetData } from "@/lib/data/store";
import { fileLink } from "@/lib/file-links";

beforeEach(() => void resetData());

const request = (cookie: string, body?: unknown, method = "POST") =>
  new Request("http://localhost/api", body instanceof FormData ? { method, body, headers: { cookie } } : body ? { method, body: JSON.stringify(body), headers: { cookie } } : { headers: { cookie } });
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const partner = "fenwick-staff=marisol";
const dan = "fenwick-staff=dan";
const client = (id: string) => `fenwick-client=${id}`;
const json = async <T>(response: Response | Promise<Response>) => (await (await response).json()) as T;

const sample = (id: string) => {
  const form = new FormData();
  form.set("sample", id);
  return form;
};
const photo = (type = "image/jpeg") => {
  const form = new FormData();
  form.set("file", new File([new Uint8Array([1, 2, 3])], "IMG_1.jpg", { type }));
  return form;
};

describe("who sees what", () => {
  it("a partner sees all households, a preparer only their own", async () => {
    const all = await json<{ rows: HouseholdSummary[] }>(getHouseholds(request(partner)));
    const mine = await json<{ rows: HouseholdSummary[] }>(getHouseholds(request(dan)));
    expect(all.rows).toHaveLength(52);
    expect(new Set(mine.rows.map((r) => r.preparer))).toEqual(new Set(["Dan Merritt"]));
  });
  it("a preparer cannot open, change or remind someone else's household", async () => {
    expect((await getHousehold(request(dan), at("bergstrom"))).status).toBe(404);
    expect((await patchHousehold(request(dan, { action: "start" }, "PATCH"), at("bergstrom"))).status).toBe(404);
    expect((await remind(request(dan, { householdIds: ["moreau"] }))).status).toBe(404);
    expect((await decide(request(dan, { action: "return", reason: "unreadable" }), at("blurry-w2"))).status).toBe(404);
  });
  it("only a partner sees the season and hands households over", async () => {
    expect((await getSeason(request(dan))).status).toBe(403);
    expect((await patchHousehold(request(dan, { action: "assign", preparerId: "nina" }, "PATCH"), at("harper"))).status).toBe(403);
    expect((await patchHousehold(request(partner, { action: "assign", preparerId: "nina" }, "PATCH"), at("harper"))).status).toBe(200);
  });
  it("a client gets their own household and none of the office's notes", async () => {
    const body = await (await getPortal(request(client("whitaker")))).text();
    expect(body).toContain("Dean Whitaker");
    for (const secret of ["confidence", "reviewReason", "duplicate", "lastYear", "Harper", "Bergstrom"]) expect(body).not.toContain(secret);
  });
  it("a client cannot change another household's lines", async () => {
    expect((await patchItem(request(client("harper"), { notThisYear: true }, "PATCH"), at("moreau-item-3"))).status).toBe(404);
  });
  it("no answer contains a full Social Security number", async () => {
    const review = await (await getReview(request(partner))).text();
    expect(review).toContain("•••-••-7730");
    expect(review).not.toMatch(/\d{3}-\d{2}-\d{4}/);
  });
});

describe("the numbers agree", () => {
  it("between the queue, the season and the preparers", async () => {
    const { rows } = await json<QueueView>(getQueue(request(partner)));
    const { groups } = await json<SeasonView>(getSeason(request(partner)));
    const [everyone, ...preparers] = groups.map((group) => ({ households: group.households, ...group.thisYear.at(-1)! }));
    for (const key of ["households", "papersIn", "started", "finished"] as const) {
      expect(preparers.reduce((sum, p) => sum + p[key], 0)).toBe(everyone[key]);
    }
    expect(rows.filter((r) => r.group === "ready")).toHaveLength(everyone.papersIn - everyone.started);
    expect(rows.filter((r) => r.group !== "ready")).toHaveLength(everyone.households - everyone.papersIn);
  });
});

describe("a client sends papers", () => {
  const send = async (household: string, form: FormData) => json<{ ticked: boolean }>(upload(request(client(household), form)));

  it("ticks off a clear one and sends a dark photo to a person", async () => {
    expect((await send("harper", sample("harper-dark-photo"))).ticked).toBe(false);
    expect((await send("harper", sample("harper-interest"))).ticked).toBe(true);
    const portal = await json<PortalView>(getPortal(request(client("harper"))));
    expect(portal.lines.find((l) => l.name.startsWith("1099-INT"))?.state).toBe("received");
  });
  it("cannot use a sample that belongs to someone else", async () => {
    expect((await upload(request(client("moreau"), sample("harper-interest")))).status).toBe(404);
  });
  it("sends a real photo to a person, who opens it through a signed link", async () => {
    expect((await send("harper", photo())).ticked).toBe(false);
    const { documents } = await json<ReviewView>(getReview(request(partner)));
    const link = documents.find((d) => d.fileName === "IMG_1.jpg")!.fileUrl!;
    const id = link.split("?")[0].split("/").at(-1)!;
    expect((await getFile(new Request(`http://localhost${link}`), at(id))).status).toBe(200);
    expect((await getFile(new Request(`http://localhost${link}0`), at(id))).status).toBe(404);
    const old = fileLink(id, Date.now() - 6 * 60 * 1000);
    expect((await getFile(new Request(`http://localhost${old}`), at(id))).status).toBe(404);
  });
  it("refuses other kinds of files", async () => {
    expect((await upload(request(client("harper"), photo("text/html")))).status).toBe(400);
  });
  it("a new client's yes adds a line, no takes it away", async () => {
    const answer = (value: string) => patchQuestion(request(client("okafor"), { answer: value }, "PATCH"), at("okafor-question-1"));
    await answer("yes");
    await answer("yes");
    expect(ofHousehold("okafor").items).toHaveLength(1);
    expect((await send("okafor", sample("okafor-w2"))).ticked).toBe(true);
    expect(ofHousehold("okafor").items[0].payer).toBe("Elmgate Hospital");
    await answer("no");
    expect(ofHousehold("okafor").items).toHaveLength(1);
  });
});

describe("the office works the queue", () => {
  const act = (id: string, body: unknown) => patchHousehold(request(partner, body, "PATCH"), at(id));
  const resolve = (id: string, body: unknown) => decide(request(partner, body), at(id));

  it("starts only a return that has everything", async () => {
    expect((await act("harper", { action: "start" })).status).toBe(409);
    expect((await act("aldridge", { action: "start" })).status).toBe(200);
    expect((await act("aldridge", { action: "start" })).status).toBe(409);
    expect((await act("aldridge", { action: "finish" })).status).toBe(200);
  });
  it("reminds once and then waits a week", async () => {
    expect(await json(remind(request(partner, { householdIds: ["moreau", "moreau"] })))).toEqual({ sent: 1 });
    expect(await json(remind(request(partner, { householdIds: ["moreau"] })))).toEqual({ sent: 0 });
  });
  it("filing a checked paper makes the household ready", async () => {
    expect((await resolve("second-w2", { action: "file", kind: "W-2", payer: "Corvid Software", line: "extra" })).status).toBe(200);
    expect((await json<HouseholdView>(getHousehold(request(partner), at("whitaker")))).group).toBe("ready");
  });
  it("a paper from a new payer can add a line", async () => {
    await resolve("new-client-1099", { action: "file", kind: "1099-NEC", payer: "Harrow Lane Studio", line: "new" });
    const view = await json<HouseholdView>(getHousehold(request(partner), at("boateng")));
    expect(view.lines.at(-1)).toMatchObject({ name: "1099-NEC from Harrow Lane Studio", state: "received" });
  });
  it("cannot put a paper on a line of another type or on a ticked line", async () => {
    expect((await resolve("old-interest", { action: "file", kind: "1099-INT", payer: null, line: "castellano-item-3" })).status).toBe(400);
    expect((await resolve("second-w2", { action: "file", kind: "W-2", payer: null, line: "whitaker-item-1" })).status).toBe(409);
  });
  it("takes back a paper that was filed wrongly", async () => {
    expect((await resolve("aldridge-file-1", { action: "reopen" })).status).toBe(200);
    expect((await act("aldridge", { action: "start" })).status).toBe(409);
    expect((await resolve("aldridge-file-1", { action: "file", kind: "W-2", payer: "Merrow Insurance", line: "aldridge-item-1" })).status).toBe(200);
    expect((await act("aldridge", { action: "start" })).status).toBe(200);
  });
  it("tells the client what to send instead, and only once", async () => {
    expect((await resolve("old-interest", { action: "return", reason: "wrong-year" })).status).toBe(200);
    expect((await resolve("old-interest", { action: "return", reason: "wrong-year" })).status).toBe(409);
    const portal = await json<PortalView>(getPortal(request(client("castellano"))));
    expect(portal.otherUploads[0]).toMatchObject({ needsAction: true, note: expect.stringContaining("2026") });
  });
  it("answers a broken request with 400", async () => {
    expect((await act("harper", { action: "delete" })).status).toBe(400);
    expect((await remind(request(partner, { householdIds: [] }))).status).toBe(400);
  });
});
