import { z } from "zod";
import { moveExtension } from "@/lib/extension-office";
import { idSchema, readBody, respondAndSave } from "@/lib/http";
import { staffFrom } from "@/lib/session";

const dollars = z.int().min(0).max(9_999_999);
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("ask"), tax: dollars, paid: dollars }),
  z.object({ action: z.literal("take-back") }),
  z.object({ action: z.literal("file") }),
]);

export const PATCH = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  respondAndSave(async () => moveExtension(staffFrom(request), idSchema.parse((await params).id), await readBody(request, actionSchema)));
