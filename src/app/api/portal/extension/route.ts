import { z } from "zod";
import { agreeToExtension } from "@/lib/extension-office";
import { readBody, respondAndSave } from "@/lib/http";
import { clientFrom } from "@/lib/session";

const bodySchema = z.object({ pays: z.int().min(0).max(9_999_999) });

export const POST = (request: Request) => respondAndSave(async () => agreeToExtension(clientFrom(request), (await readBody(request, bodySchema)).pays));
