import { extractText, getDocumentProxy } from "unpdf";

const MAX_PAGES = 12;
const MAX_CHARACTERS = 20_000;
/** A scan may carry a few stray letters. Less than this is not a readable paper. */
const MIN_LETTERS = 40;

/**
 * The words of a PDF that a bank or a payroll program made. It runs on our own server, so the text can be redacted
 * before the AI sees it. Null means a person has to look: a scan, a locked or broken file, or a very long one.
 */
export async function pdfText(bytes: ArrayBuffer): Promise<string | null> {
  try {
    // The reader takes over the memory it gets, and the file itself is still needed.
    const pdf = await getDocumentProxy(new Uint8Array(bytes.slice(0)));
    try {
      if (pdf.numPages > MAX_PAGES) return null;
      const { text } = await extractText(pdf, { mergePages: true });
      return text.replace(/[^\p{L}]/gu, "").length < MIN_LETTERS ? null : text.slice(0, MAX_CHARACTERS);
    } finally {
      await pdf.loadingTask.destroy();
    }
  } catch {
    return null;
  }
}
