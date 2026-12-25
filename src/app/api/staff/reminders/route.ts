import { z } from "zod";
import { idSchema, readBody, respondAndSave } from "@/lib/http";
import { sendReminders } from "@/lib/office";
import { staffFrom } from "@/lib/session";

const bodySchema = z.object({ householdIds: z.array(idSchema).min(1).max(200) });

export const POST = (request: Request) =>
  respondAndSave(async () => {
    const { householdIds } = await readBody(request, bodySchema);
    return { sent: sendReminders(staffFrom(request), householdIds) };
  });
