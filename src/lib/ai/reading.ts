import { z } from "zod";
import { FORM_KINDS } from "../forms";

/** All the AI may say about a paper. There is no field for an amount or for a decision. */
export const readingSchema = z.object({
  kind: z.enum(FORM_KINDS),
  taxYear: z.number().int().nullable(),
  payer: z.string().nullable(),
  itemId: z.string().nullable(),
  confidence: z.enum(["high", "medium", "low"]),
});
export type Reading = z.infer<typeof readingSchema>;
