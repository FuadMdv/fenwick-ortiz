import { respond } from "@/lib/http";
import { seasonView } from "@/lib/office";
import { staffFrom } from "@/lib/session";

export const GET = (request: Request) => respond(() => seasonView(staffFrom(request)));
