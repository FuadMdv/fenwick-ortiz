import { respond } from "@/lib/http";
import { householdsView } from "@/lib/office";
import { staffFrom } from "@/lib/session";

export const GET = (request: Request) => respond(() => householdsView(staffFrom(request)));
