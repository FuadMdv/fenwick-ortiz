import { storedFile } from "@/lib/data/store";
import { isValidLink } from "@/lib/file-links";

/** The signature is the permission: links are only handed out by routes that have checked the person. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const query = new URL(request.url).searchParams;
  const isValid = isValidLink(id, Number(query.get("expires")), query.get("signature") ?? "");
  const file = isValid ? await storedFile(id) : null;
  if (!file) {
    return new Response("This link has expired.", { status: 404 });
  }
  return new Response(file.bytes, {
    headers: {
      "Content-Type": file.type,
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
