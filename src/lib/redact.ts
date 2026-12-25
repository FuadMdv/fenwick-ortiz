const SSN = /\b(?:\d{3}|[X*•]{3})[- ]?(?:\d{2}|[X*•]{2})[- ]?(\d{4})\b|(?:[X*•]{3})[- ](?:[X*•]{2})[- ](\d{4})\b/g;
const MONEY = /\$\s?\d[\d,]*(?:\.\d{1,2})?|\b\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?\b|\b\d+\.\d{2}\b/g;

/**
 * Runs on every text before it is saved or shown to the AI.
 * Social Security numbers keep their last four digits; money disappears, so the AI cannot read an amount.
 */
export function redact(text: string) {
  return text
    .replace(SSN, (_, full?: string, masked?: string) => `•••-••-${full ?? masked}`)
    .replace(MONEY, "[amount]");
}
