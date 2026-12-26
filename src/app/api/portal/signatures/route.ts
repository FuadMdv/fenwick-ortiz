import { z } from "zod";
import { readBody, respondAndSave } from "@/lib/http";
import { signReturn } from "@/lib/portal";
import { clientFrom } from "@/lib/session";

const bodySchema = z.object({ signer: z.string().max(80), typedName: z.string().max(80) });

export const POST = (request: Request) =>
  respondAndSave(async () => {
    const { signer, typedName } = await readBody(request, bodySchema);
    signReturn(clientFrom(request), signer, typedName);
  });
