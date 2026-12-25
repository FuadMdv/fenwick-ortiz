import { z } from "zod";
import { FORM_KINDS } from "@/lib/forms";
import { idSchema, readBody, respondAndSave } from "@/lib/http";
import { resolveDocument } from "@/lib/office";
import { redact } from "@/lib/redact";
import { staffFrom } from "@/lib/session";

const decisionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("reopen") }),
  z.object({ action: z.literal("return"), reason: z.enum(["wrong-year", "unreadable", "not-needed"]) }),
  z.object({
    action: z.literal("file"),
    kind: z.enum(FORM_KINDS),
    // Typed by hand, so it gets the same cleaning as an uploaded text.
    payer: z.string().trim().max(80).transform((name) => redact(name) || null).nullable(),
    line: idSchema,
  }),
]);

export const POST = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  respondAndSave(async () => {
    const id = idSchema.parse((await params).id);
    resolveDocument(staffFrom(request), id, await readBody(request, decisionSchema));
  });
