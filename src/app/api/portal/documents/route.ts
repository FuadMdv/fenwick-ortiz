import { z } from "zod";
import { AppError } from "@/lib/errors";
import { idSchema, respond } from "@/lib/http";
import { acceptsFiles, receiveFile, receiveSample } from "@/lib/intake";
import { redact } from "@/lib/redact";
import { clientFrom } from "@/lib/session";

const MAX_BYTES = 10 * 1024 * 1024;
const ROOM_FOR_FORM_FIELDS = 10_000;

const fileSchema = z.object({
  name: z.string().trim().min(1).max(120),
  type: z.enum(["application/pdf", "image/jpeg", "image/png", "image/heic", "text/plain"]),
});

export const POST = (request: Request) =>
  // The paper is read first and saved after that, so nobody waits for the AI while a change is open.
  respond(async () => {
    const household = clientFrom(request);
    if (Number(request.headers.get("content-length")) > MAX_BYTES + ROOM_FOR_FORM_FIELDS) throw new AppError(413, "This file is too large. The limit is 10 MB.");
    const form = await request.formData().catch(() => new FormData());

    const file = form.get("file");
    if (!(file instanceof File)) return receiveSample(household, idSchema.parse(form.get("sample")));
    if (!acceptsFiles()) throw new AppError(403, "This demo is open to everyone, so it takes the sample papers only.");

    if (file.size > MAX_BYTES) throw new AppError(413, "This file is too large. The limit is 10 MB.");
    const checked = fileSchema.safeParse({ name: file.name, type: file.type });
    if (!checked.success || file.size === 0) throw new AppError(400, "Please send a photo, a PDF or a text file.");
    const stored = { type: checked.data.type, bytes: await file.arrayBuffer() };
    return receiveFile(household, redact(checked.data.name), stored);
  });
