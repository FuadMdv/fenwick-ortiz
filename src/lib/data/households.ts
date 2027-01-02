import type { LastYearReturn } from "../types";

/** One made-up household, written short: what it filed last year and what has not arrived this year. */
export type Entry = {
  name: string;
  members: string;
  preparer: "dan" | "nina" | "theo" | "june";
  state?: string;
  last: Partial<LastYearReturn> | null;
  /** Lines still missing, by payer, title or form. Everything else has arrived. */
  missing?: string[];
  /** Lines the client said will not come this year. */
  notThisYear?: string[];
  /** Day the latest paper arrived. */
  until: string;
  started?: string;
  finished?: string;
  /** What the preparer estimated, and how far the form got. */
  extension?: { tax: number; paid: number; askedOn: string; agreedOn?: string; filedOn?: string };
  /** The day in 2026 the last paper came. K-1s are the late ones. Without it the days are spread over the season. */
  lastPaperCame?: string;
  question?: string;
  reminded?: string;
};

const STOCK = "Did you sell any stock in 2026?";
const MOVED = "Did you move to another state in 2026?";

export const entries: Entry[] = [
  // Finished
  { name: "Abbott", members: "Grace Abbott", preparer: "dan", last: { employers: ["Elmgate Hospital"], banks: ["Prairie Savings"] }, until: "02-01", started: "02-04", finished: "02-11" },
  { name: "Bianchi", members: "Luca and Ada Bianchi", preparer: "nina", last: { employers: ["Halvorsen Print", "Northgate Schools"], banks: ["Cobalt Bank"] }, until: "02-03", started: "02-08", finished: "02-16" },
  { name: "Chaudhry", members: "Imran Chaudhry", preparer: "theo", last: { employers: ["Corvid Software"], brokers: ["Meridian Invest"] }, until: "02-05", started: "02-09", finished: "02-17" },
  { name: "Dunmore", members: "Ellis Dunmore", preparer: "june", last: { employers: ["Bellwether Freight"] }, until: "02-06", started: "02-10", finished: "02-19" },
  { name: "Eriksen", members: "Maja and Tor Eriksen", preparer: "dan", last: { employers: ["Alder Health"], lenders: ["Stillwater Mortgage"], banks: ["Prairie Savings"] }, until: "02-09", started: "02-15", finished: "02-23" },
  { name: "Farrow", members: "Joan Farrow", preparer: "nina", last: { banks: ["Lantern Credit Union"], brokers: ["Foxglove Funds"], gaveToCharity: true }, until: "02-11", started: "02-16", finished: "02-24" },
  { name: "Gupta", members: "Anil and Reena Gupta", preparer: "theo", last: { employers: ["Juniper Labs", "Alder Health"], childrenInCare: 1, dependents: 1 }, until: "02-12", started: "02-17", finished: "02-26" },
  { name: "Hollis", members: "Peter Hollis", preparer: "june", state: "WI", last: { employers: ["Tamarack Foods"], lenders: ["Hearthline Loans"] }, until: "02-15", started: "02-19", finished: "03-01" },
  { name: "Iverson", members: "Beth Iverson", preparer: "dan", last: { freelanceClients: ["Osprey Studio"], marketplaceHealth: true }, until: "02-16", started: "02-22", finished: "03-02" },
  { name: "Jamison", members: "Cole and Tess Jamison", preparer: "nina", last: { employers: ["Merrow Insurance"], banks: ["Cobalt Bank"], lenders: ["Hearthline Loans"] }, until: "02-18", started: "02-23", finished: "03-03" },
  { name: "Kowalski", members: "Hanna Kowalski", preparer: "theo", last: { employers: ["Northgate Schools"], gaveToCharity: true }, until: "02-19", started: "02-24", finished: "03-04" },
  { name: "Lattimer", members: "Owen Lattimer", preparer: "june", last: { employers: ["Corvid Software"], brokers: ["Meridian Invest"], banks: ["Prairie Savings"] }, until: "02-20", started: "02-25", finished: "03-05" },
  { name: "Mbeki", members: "Thandi Mbeki", preparer: "dan", last: { employers: ["Elmgate Hospital"], partnerships: ["Ridge & Vale LP"] }, until: "02-22", started: "02-26", finished: "03-08" },
  { name: "Nakamura", members: "Ken and Yui Nakamura", preparer: "nina", last: { employers: ["Juniper Labs"], lenders: ["Stillwater Mortgage"], brokers: ["Foxglove Funds"] }, until: "02-23", started: "03-01", finished: "03-09" },

  // In preparation
  { name: "Osborne", members: "Ruth Osborne", preparer: "dan", last: { banks: ["Lantern Credit Union"], brokers: ["Meridian Invest"], gaveToCharity: true }, until: "02-24", started: "03-02" },
  { name: "Pruitt", members: "Wade and Lena Pruitt", preparer: "nina", last: { employers: ["Bellwether Freight", "Northgate Schools"], dependents: 2 }, until: "02-25", started: "03-02" },
  { name: "Quintero", members: "Sofia Quintero", preparer: "theo", last: { freelanceClients: ["Tallgrass Events", "Osprey Studio"], marketplaceHealth: true }, until: "02-25", started: "03-03" },
  { name: "Rasmussen", members: "Nils Rasmussen", preparer: "june", last: { employers: ["Tamarack Foods"], banks: ["Cobalt Bank"] }, until: "02-26", started: "03-03" },
  { name: "Sandoval", members: "Diego and Ana Sandoval", preparer: "june", last: { employers: ["Merrow Insurance"], lenders: ["Hearthline Loans"], childrenInCare: 2, dependents: 2 }, until: "02-26", started: "03-04" },
  { name: "Thackeray", members: "Iris Thackeray", preparer: "dan", last: { employers: ["Juniper Labs"], brokers: ["Foxglove Funds"] }, until: "02-27", started: "03-04" },
  { name: "Umansky", members: "Lev Umansky", preparer: "nina", last: { employers: ["Corvid Software"], partnerships: ["Cedar Row Partners"] }, until: "03-01", started: "03-05" },
  { name: "Vasquez", members: "Marta Vasquez", preparer: "theo", last: { employers: ["Alder Health"], banks: ["Prairie Savings"] }, notThisYear: ["Prairie Savings"], until: "03-01", started: "03-08" },
  { name: "Winslow", members: "Hugh and Eve Winslow", preparer: "june", last: { banks: ["Cobalt Bank"], brokers: ["Meridian Invest", "Foxglove Funds"], gaveToCharity: true }, until: "03-02", started: "03-09" },

  // Everything is in
  { name: "Aldridge", members: "Tom and Jill Aldridge", preparer: "dan", last: { employers: ["Merrow Insurance", "Elmgate Hospital"], banks: ["Prairie Savings"], lenders: ["Stillwater Mortgage"] }, until: "03-02" },
  { name: "Bergstrom", members: "Freya Bergstrom", preparer: "nina", last: { employers: ["Juniper Labs"], brokers: ["Meridian Invest"] }, until: "03-03" },
  { name: "Carmody", members: "Neil Carmody", preparer: "theo", last: { freelanceClients: ["Brightwater Media"], banks: ["Lantern Credit Union"], marketplaceHealth: true }, until: "03-04" },
  { name: "Dimitrov", members: "Vera and Ivan Dimitrov", preparer: "june", last: { employers: ["Halvorsen Print"], childrenInCare: 1, dependents: 1 }, until: "03-04" },
  { name: "Eastman", members: "Paul Eastman", preparer: "dan", last: { banks: ["Cobalt Bank"], brokers: ["Foxglove Funds"], partnerships: ["Ridge & Vale LP"], gaveToCharity: true }, until: "03-05" },
  { name: "Fontaine", members: "Claire Fontaine", preparer: "theo", last: { employers: ["Northgate Schools"], lenders: ["Hearthline Loans"] }, notThisYear: ["Property tax bill"], until: "03-06" },
  { name: "Garrity", members: "Sean and Una Garrity", preparer: "june", last: { employers: ["Bellwether Freight", "Tamarack Foods"], banks: ["Prairie Savings"] }, until: "03-07" },
  { name: "Hashemi", members: "Dara Hashemi", preparer: "nina", last: { employers: ["Corvid Software"], brokers: ["Meridian Invest"], gaveToCharity: true }, until: "03-08" },
  { name: "Ingram", members: "Louise Ingram", preparer: "dan", last: { freelanceClients: ["Tallgrass Events"], partnerships: ["Cedar Row Partners"] }, until: "03-01", extension: { tax: 11_800, paid: 9_600, askedOn: "02-18", agreedOn: "02-19", filedOn: "02-22" } },

  // One thing is open
  { name: "Whitaker", members: "Dean Whitaker", preparer: "dan", last: { employers: ["Corvid Software"], lenders: ["Stillwater Mortgage"], banks: ["Cobalt Bank"] }, until: "03-05" },
  { name: "Novak", members: "Petra Novak", preparer: "nina", last: { employers: ["Halvorsen Print"], brokers: ["Foxglove Funds"] }, until: "03-04" },
  { name: "Jefferies", members: "Marcus Jefferies", preparer: "theo", last: { employers: ["Alder Health"], brokers: ["Meridian Invest"] }, question: STOCK, until: "03-01", reminded: "03-05" },
  { name: "Kessler", members: "Amy and Rob Kessler", preparer: "dan", last: { employers: ["Merrow Insurance", "Juniper Labs"], lenders: ["Hearthline Loans"], childrenInCare: 2, dependents: 2 }, missing: ["Hearthline Loans"], until: "03-03", reminded: "02-26" },
  { name: "Lombardi", members: "Enzo Lombardi", preparer: "june", last: { freelanceClients: ["Osprey Studio"], banks: ["Lantern Credit Union"], marketplaceHealth: true }, missing: ["1095-A"], until: "03-02", reminded: "03-04" },
  { name: "Moreau", members: "Celine Moreau", preparer: "nina", last: { employers: ["Elmgate Hospital"], banks: ["Prairie Savings"], gaveToCharity: true }, missing: ["Charity receipts"], until: "02-26" },
  { name: "Nyberg", members: "Karl and Siv Nyberg", preparer: "theo", last: { banks: ["Cobalt Bank"], brokers: ["Foxglove Funds"], partnerships: ["Ridge & Vale LP"] }, missing: ["K-1"], until: "02-24", reminded: "02-25", lastPaperCame: "04-10" },
  { name: "Oyelaran", members: "Tola Oyelaran", preparer: "june", last: { employers: ["Northgate Schools", "Alder Health"], banks: ["Lantern Credit Union"] }, missing: ["Lantern Credit Union"], until: "03-06" },
  { name: "Pemberton", members: "Rose Pemberton", preparer: "dan", state: "IN", last: { employers: ["Tamarack Foods"], brokers: ["Meridian Invest"], lenders: ["Stillwater Mortgage"] }, missing: ["1099-DIV"], until: "02-27", reminded: "03-03" },
  { name: "Reinholt", members: "Max and Ida Reinholt", preparer: "nina", last: { employers: ["Bellwether Freight"], lenders: ["Hearthline Loans"], dependents: 1 }, missing: ["Property tax bill"], until: "03-01", reminded: "02-22" },
  { name: "Soto", members: "Elena Soto", preparer: "theo", last: { freelanceClients: ["Brightwater Media", "Tallgrass Events"] }, missing: ["Business expenses"], until: "03-05" },

  // Several things are open
  { name: "Harper", members: "Nora and Sam Harper", preparer: "dan", last: { employers: ["Alder Health", "Northgate Schools"], freelanceClients: ["Brightwater Media"], banks: ["Lantern Credit Union"], gaveToCharity: true, childrenInCare: 2, dependents: 2 }, missing: ["Lantern Credit Union", "Childcare costs"], question: STOCK, until: "03-06", reminded: "03-02" },
  { name: "Lindgren", members: "Karin Lindgren", preparer: "june", last: { employers: ["Tamarack Foods"], banks: ["Prairie Savings"], lenders: ["Stillwater Mortgage"] }, missing: ["Tamarack Foods", "1098"], until: "02-25", reminded: "03-01", lastPaperCame: "04-07", extension: { tax: 8_300, paid: 8_640, askedOn: "03-05", agreedOn: "03-08" } },
  { name: "Castellano", members: "Rosa Castellano", preparer: "nina", last: { employers: ["Merrow Insurance"], banks: ["Cobalt Bank"], brokers: ["Foxglove Funds"] }, missing: ["1099-INT", "1099-DIV"], until: "02-23", reminded: "02-24", lastPaperCame: "04-08" },
  { name: "Boateng", members: "Kwame and Efua Boateng", preparer: "theo", last: { employers: ["Elmgate Hospital"], freelanceClients: ["Osprey Studio"], marketplaceHealth: true }, missing: ["1095-A", "Business expenses"], until: "03-03", lastPaperCame: "04-09", extension: { tax: 9_200, paid: 7_850, askedOn: "03-08" } },
  { name: "Petrov", members: "Anton Petrov", preparer: "dan", last: { employers: ["Bellwether Freight"], brokers: ["Meridian Invest"], gaveToCharity: true }, missing: ["1099-DIV"], until: "02-20", reminded: "02-23" },
  { name: "Delacroix", members: "Simone and Yves Delacroix", preparer: "june", last: { employers: ["Juniper Labs", "Corvid Software"], lenders: ["Hearthline Loans"], childrenInCare: 1, dependents: 1 }, missing: ["Corvid Software"], until: "03-02" },
  { name: "Yamada", members: "Hiro Yamada", preparer: "nina", last: { employers: ["Halvorsen Print"], banks: ["Lantern Credit Union"], brokers: ["Foxglove Funds"], partnerships: ["Cedar Row Partners"] }, missing: ["1099-INT", "1099-DIV", "K-1"], question: MOVED, until: "02-12", reminded: "02-22", lastPaperCame: "04-12" },
  { name: "Vandermeer", members: "Joost and Lies Vandermeer", preparer: "theo", last: { freelanceClients: ["Tallgrass Events"], partnerships: ["Ridge & Vale LP", "Cedar Row Partners"], lenders: ["Stillwater Mortgage"] }, missing: ["Ridge & Vale LP", "Cedar Row Partners", "1098"], until: "03-01", reminded: "03-03", extension: { tax: 31_400, paid: 27_000, askedOn: "03-01", agreedOn: "03-02", filedOn: "03-04" }, lastPaperCame: "04-12" },
  { name: "Okafor", members: "Tobe Okafor", preparer: "dan", last: null, until: "03-08" },
];
