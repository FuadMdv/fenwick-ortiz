import { cookies } from "next/headers";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { idSchema, readBody, respond } from "@/lib/http";
import { CLIENT_COOKIE, isDemo, STAFF_COOKIE } from "@/lib/session";

const bodySchema = z.object({ side: z.enum(["staff", "client"]), id: idSchema });

/** Switches between the made-up people of the demo. */
export const POST = (request: Request) =>
  respond(async () => {
    if (!isDemo()) throw new AppError(404, "People sign in here.");
    const { side, id } = await readBody(request, bodySchema);
    const name = side === "staff" ? STAFF_COOKIE : CLIENT_COOKIE;
    (await cookies()).set(name, id, { httpOnly: true, sameSite: "strict", path: "/" });
  });
