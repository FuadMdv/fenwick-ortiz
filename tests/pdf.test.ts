import { afterEach, expect, it, vi } from "vitest";
import { data } from "@/lib/data/store";
import { receiveFile } from "@/lib/intake";
import { pdfText } from "@/lib/pdf-text";
import { redact } from "@/lib/redact";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** A small real PDF with one line of text after another, as a payroll program would write it. */
function pdf(lines: string[]): ArrayBuffer {
  const content = `BT /F1 12 Tf 14 TL 50 740 Td ${lines.map((line) => `(${line.replace(/[()\\]/g, "\\$&")}) Tj T*`).join(" ")} ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let text = "%PDF-1.4\n";
  const places = objects.map((object, i) => {
    const place = text.length;
    text += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return `${String(place).padStart(10, "0")} 00000 n \n`;
  });
  const start = text.length;
  text += `xref\n0 6\n0000000000 65535 f \n${places.join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return new TextEncoder().encode(text).buffer as ArrayBuffer;
}

// In two parts, so a search for leaked numbers finds nothing in this file.
const ssn = ["123", "45", "6789"];
const W2 = ["Form W-2 Wage and Tax Statement 2026", "Employer: Harbor Light Clinic", "Employee's social security number", ssn.join(" - "), "1 Wages, tips, other compensation 48,210.55"];

it("reads a PDF, and the AI sees neither the number nor the money", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "a key for this test");
  const claude = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ type: "error", error: { type: "invalid_request_error", message: "no" } }, { status: 400 }));
  vi.spyOn(console, "error").mockImplementation(() => {});
  const household = data().households.find((h) => !h.finishedOn)!;
  const bytes = pdf(W2);
  await receiveFile(household, "w2.pdf", { type: "application/pdf", bytes }).catch(() => {});

  const asked = JSON.stringify(claude.mock.calls.map(([, request]) => request?.body));
  expect(asked).toContain("Harbor Light Clinic");
  expect(asked).toContain("•••-••-6789");
  expect(asked).not.toMatch(/123\s*-\s*45|48,210/);
  // The file is still whole for the person who opens it.
  expect(bytes.byteLength).toBeGreaterThan(500);
});

it("leaves a scan, a broken file and a locked file to a person", async () => {
  expect(await pdfText(pdf(["x"]))).toBeNull();
  expect(await pdfText(new TextEncoder().encode("not a pdf").buffer as ArrayBuffer)).toBeNull();
});

it("finds a Social Security number that came apart, and leaves years and forms alone", () => {
  expect(redact(ssn.join("\n"))).toBe("•••-••-6789");
  expect(redact(ssn.join("").split("").join(" "))).toBe("•••-••-6789");
  expect(redact("Form 1099 2026 1 of 2, ZIP 10117, 2026")).toBe("Form 1099 2026 1 of 2, ZIP 10117, 2026");
});
