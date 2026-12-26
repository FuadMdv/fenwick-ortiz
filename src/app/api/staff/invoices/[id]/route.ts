import { z } from "zod";
import { setPaid } from "@/lib/filing-office";
import { idSchema, readBody, respondAndSave } from "@/lib/http";
import { staffFrom } from "@/lib/session";

const bodySchema = z.object({ paid: z.boolean() });

export const PATCH = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  respondAndSave(async () => {
    const id = idSchema.parse((await params).id);
    const { paid } = await readBody(request, bodySchema);
    setPaid(staffFrom(request), id, paid);
  });
