import { respond } from "@/lib/http";
import { menuView } from "@/lib/office";
import { staffFrom } from "@/lib/session";

export const GET = (request: Request) => respond(() => menuView(staffFrom(request)));
