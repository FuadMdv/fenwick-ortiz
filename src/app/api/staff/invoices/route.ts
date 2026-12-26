import { invoicesView } from "@/lib/filing-office";
import { respond } from "@/lib/http";
import { staffFrom } from "@/lib/session";

export const GET = (request: Request) => respond(() => invoicesView(staffFrom(request)));
