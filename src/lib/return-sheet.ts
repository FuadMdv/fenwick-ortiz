import { data, ofHousehold } from "./data/store";
import { signersOf } from "./filing";
import { FORM_MEANING, itemName } from "./forms";
import { itemState, lastUpload } from "./readiness";
import type { Household } from "./types";

/** The finished return as one sheet: the papers in it, and a line for everyone who signs. The office and the client see the same sheet. */
export function returnSheet(household: Household) {
  const { items, documents } = ofHousehold(household.id);
  const { checkedBy, checkedOn, signatures } = data().filings[household.id];
  const staffName = (id: string) => data().staff.find((s) => s.id === id)!.name;
  return {
    members: household.members,
    papers: items.filter((item) => itemState(item, documents) === "received").map((item) => ({
      id: item.id, name: itemName(item), meaning: FORM_MEANING[item.kind], arrivedOn: lastUpload(documents.filter((d) => d.itemId === item.id)),
    })),
    signatures: [
      { role: "Prepared by", name: staffName(household.preparerId), on: household.finishedOn },
      { role: "Checked by", name: checkedBy && staffName(checkedBy), on: checkedOn },
      ...signersOf(household.members).map((name) => ({ role: "Taxpayer", name, on: signatures.find((s) => s.name === name)?.on ?? null })),
    ],
  };
}
export type ReturnSheetView = ReturnType<typeof returnSheet>;
