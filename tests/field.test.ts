import { beforeEach, describe, expect, it } from "vitest";
import { GET as getQueue } from "@/app/api/staff/queue/route";
import { POST as decide } from "@/app/api/staff/review/[id]/route";
import { data, resetData } from "@/lib/data/store";
import { addDays } from "@/lib/clock";
import { seasonField, type FieldPaper } from "@/lib/field";
import type { QueueView } from "@/lib/office";

beforeEach(() => void resetData());
const home = async (person: string) => (await (await getQueue(new Request("http://localhost", { headers: { cookie: `fenwick-staff=${person}` } }))).json()) as QueueView;

describe("the season as a field of papers", () => {
  it("runs from late January to the deadline, completing papers at the bottom", () => {
    const paper = (id: string, state: FieldPaper["state"], on: string) => ({ id, state, on, householdId: "home", name: "W-2" });
    const field = seasonField([paper("a", "other", "2027-02-03"), paper("b", "completes", "2027-02-03"), paper("late", "missing", "2027-10-15")]);
    expect([field[0].day, field.at(-1)!.day, field.length]).toEqual(["2027-01-25", "2027-04-15", 81]);
    expect(field.flatMap((day) => day.papers.map((p) => p.id))).toEqual(["b", "a"]);
  });
  it("shows every arrived paper once, and one completing paper for each complete household", async () => {
    const view = await home("marisol");
    const papers = view.field.flatMap((day) => day.papers);
    const ready = view.rows.filter((row) => row.group === "ready").length;
    expect(papers.filter((paper) => paper.state === "completes" || paper.state === "other")).toHaveLength(data().documents.length);
    expect(papers.filter((paper) => paper.state === "completes")).toHaveLength(view.started + view.finished + ready);
    expect(view.started + view.finished + view.rows.length).toBe(view.total);
  });
  it("puts missing papers on the due day only", async () => {
    const { field, rows } = await home("marisol");
    const missing = field.flatMap((day) => day.papers).filter((paper) => paper.state === "missing");
    const due = rows.filter((row) => row.deadline === "2027-04-15");
    expect(new Set(missing.map((paper) => paper.on))).toEqual(new Set(["2027-04-15"]));
    expect(missing).toHaveLength(due.reduce((sum, row) => sum + row.missingNames.length, 0));
  });
  it("shows last year after today only, from the same dates that say how far ahead we are", async () => {
    const view = await home("marisol");
    const shown = view.field.flatMap((day) => day.papers).filter((paper) => paper.state === "last-year");
    const past = data().households.flatMap((h) => (h.pastSeason ? [h.pastSeason] : []));
    const sameTuesday = addDays(view.today, -364);
    expect(shown.every((paper) => paper.on > view.today)).toBe(true);
    expect(shown).toHaveLength(past.flatMap((season) => season.papers).filter((paper) => paper.on > sameTuesday).length);

    const completeLastYear = past.filter((season) => season.papers.every((paper) => paper.on <= sameTuesday)).length;
    const completeNow = view.field.flatMap((day) => day.papers).filter((paper) => paper.state === "completes").length;
    expect(view.completeByNowLastYear).toBe(completeLastYear);
    expect(completeNow - completeLastYear).toBe(12);
  });
});

describe("the paper offered for filing", () => {
  it("is always a sure reading, and then there is none", async () => {
    for (const id of ["surprise-k1", "new-client-1099"]) {
      const { document } = (await home("marisol")).filing!;
      expect(document).toMatchObject({ id, confidence: "high" });
      const body = JSON.stringify({ action: "file", kind: document.kind, payer: document.payer, line: "new" });
      const request = new Request("http://localhost", { method: "POST", body, headers: { cookie: "fenwick-staff=marisol" } });
      expect((await decide(request, { params: Promise.resolve({ id }) })).status).toBe(200);
    }
    expect((await home("marisol")).filing).toBeNull();
  });
  it("stays with the preparer of that household", async () => {
    const view = await home("dan");
    expect(Object.keys(view.names)).toHaveLength(view.total);
    expect(view.names).not.toHaveProperty("bergstrom");
    expect(view.filing).toBeNull();
  });
});
