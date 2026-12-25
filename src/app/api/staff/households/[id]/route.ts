import { z } from "zod";
import { idSchema, readBody, respond, respondAndSave } from "@/lib/http";
import { assignPreparer, finishReturn, householdView, startReturn } from "@/lib/office";
import { staffFrom } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("finish") }),
  z.object({ action: z.literal("assign"), preparerId: idSchema }),
]);

export const GET = (request: Request, { params }: Context) =>
  respond(async () => householdView(staffFrom(request), idSchema.parse((await params).id)));

export const PATCH = (request: Request, { params }: Context) =>
  respondAndSave(async () => {
    const viewer = staffFrom(request);
    const id = idSchema.parse((await params).id);
    const body = await readBody(request, actionSchema);
    if (body.action === "start") startReturn(viewer, id);
    if (body.action === "finish") finishReturn(viewer, id);
    if (body.action === "assign") assignPreparer(viewer, id, body.preparerId);
  });
