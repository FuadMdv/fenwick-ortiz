import { respond } from "@/lib/http";
import { portalView } from "@/lib/portal";
import { clientFrom } from "@/lib/session";

export const GET = (request: Request) => respond(() => portalView(clientFrom(request)));
