import { z } from "zod";
import { changeData, withData } from "./data/store";
import { AppError } from "./errors";
import { asVisitor } from "./session";

type Work = () => unknown | Promise<unknown>;

/** Runs a route that only reads. */
export const respond = (work: Work) => answer(() => withData(work));

/** Runs a route that changes something. */
export const respondAndSave = (work: Work) => answer(() => changeData(work));

/** Turns expected refusals into plain answers. Unexpected errors stay on the server. */
async function answer(work: Work) {
  try {
    return Response.json((await asVisitor(work)) ?? { ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof AppError) return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof z.ZodError) return Response.json({ error: "Something in this request is missing or wrong." }, { status: 400 });
    console.error(error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

export async function readBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  return schema.parse(await request.json().catch(() => null));
}

/** Ids in the address. Short and plain, whatever the store uses. */
export const idSchema = z.string().regex(/^[a-z0-9-]{1,80}$/);
