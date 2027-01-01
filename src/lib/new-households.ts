import { randomUUID } from "node:crypto";
import { z } from "zod";
import { buildChecklist, questionsForNewClient } from "./checklist";
import { data } from "./data/store";

const names = z.array(z.string().trim().min(1).max(80)).default([]);

const lastYearSchema = z.strictObject({
  employers: names, freelanceClients: names, banks: names, brokers: names, lenders: names, partnerships: names,
  marketplaceHealth: z.boolean().default(false),
  gaveToCharity: z.boolean().default(false),
  dependents: z.number().int().min(0).default(0),
  childrenInCare: z.number().int().min(0).default(0),
});

const householdsSchema = z.array(z.strictObject({
  name: z.string().trim().min(1).max(80),
  /** "Cole and Tess Jamison". Everyone named here signs the return. */
  members: z.string().trim().regex(/\S \S/, "Write first and last names"),
  state: z.string().regex(/^[A-Z]{2}$/),
  preparer: z.string(),
  extensionFiled: z.boolean().default(false),
  /** Null for a new client, who gets a few short questions instead of a checklist. */
  lastYear: lastYearSchema.nullable(),
})).min(1);

/** Adds clients at the start of a season. Returns how many. */
export function newHouseholds(list: unknown): number {
  const added = householdsSchema.parse(list);
  for (const { preparer, ...facts } of added) {
    const person = data().staff.find((s) => s.name === preparer);
    if (!person) throw new Error(`${facts.name}: there is nobody named ${preparer} in the office.`);
    const id = randomUUID();
    data().households.push({ ...facts, id, preparerId: person.id, pastSeason: null, startedOn: null, finishedOn: null, sentBack: null });
    data().items[id] = buildChecklist(id, facts.lastYear, facts.state);
    if (!facts.lastYear) data().questions.push(...questionsForNewClient(id));
  }
  return added.length;
}
