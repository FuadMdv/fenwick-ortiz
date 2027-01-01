import { z } from "zod";
import { moveFiling } from "@/lib/filing-office";
import { idSchema, readBody, respondAndSave } from "@/lib/http";
import { staffFrom } from "@/lib/session";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve") }),
  z.object({ action: z.literal("send-back"), note: z.string().trim().min(3).max(300) }),
  z.object({ action: z.literal("file") }),
  z.object({ action: z.literal("answer"), reason: z.string().trim().min(3).max(300).nullable() }),
]);

export const PATCH = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  respondAndSave(async () => moveFiling(staffFrom(request), idSchema.parse((await params).id), await readBody(request, actionSchema)));
