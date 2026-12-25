import { respond } from "@/lib/http";
import { reviewView } from "@/lib/office";
import { staffFrom } from "@/lib/session";

export const GET = (request: Request) => respond(() => reviewView(staffFrom(request)));
