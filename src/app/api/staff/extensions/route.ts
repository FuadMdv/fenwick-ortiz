import { extensionsView } from "@/lib/extension-office";
import { respond } from "@/lib/http";
import { staffFrom } from "@/lib/session";

export const GET = (request: Request) => respond(() => extensionsView(staffFrom(request)));
