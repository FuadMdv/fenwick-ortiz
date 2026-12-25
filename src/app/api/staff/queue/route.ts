import { respond } from "@/lib/http";
import { queueView } from "@/lib/office";
import { staffFrom } from "@/lib/session";

export const GET = (request: Request) => respond(() => queueView(staffFrom(request)));
