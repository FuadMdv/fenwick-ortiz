import { z } from "zod";
import { idSchema, readBody, respondAndSave } from "@/lib/http";
import { answerQuestion } from "@/lib/portal";
import { clientFrom } from "@/lib/session";

const bodySchema = z.object({ answer: z.enum(["yes", "no"]) });

export const PATCH = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  respondAndSave(async () => {
    const id = idSchema.parse((await params).id);
    const { answer } = await readBody(request, bodySchema);
    answerQuestion(clientFrom(request), id, answer);
  });
