import { z } from "zod";
import { idSchema, readBody, respondAndSave } from "@/lib/http";
import { setNotThisYear } from "@/lib/portal";
import { clientFrom } from "@/lib/session";

const bodySchema = z.object({ notThisYear: z.boolean() });

export const PATCH = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  respondAndSave(async () => {
    const id = idSchema.parse((await params).id);
    const { notThisYear } = await readBody(request, bodySchema);
    setNotThisYear(clientFrom(request), id, notThisYear);
  });
