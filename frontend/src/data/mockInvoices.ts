export interface InvoiceLine {
  label: string;
  /** "Jan 20, 2026 – Jan 20, 2027" or "One-time". */
  period?: string;
  amount: number;
}

export interface Invoice {
  id: string;
  number: string;
  date: string; // ISO
  /** Short description for the table: "App Growth · Yearly". */
  plan: string;
  amount: number;
  status: "paid" | "pending" | "failed" | "refunded";
  lines: InvoiceLine[];
  /** The card it was charged to: "Visa •••• 4242". */
  paidWith?: string;
}

const d = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString();

/** A year of history: the yearly App plan, monthly Ann Plus, one top-up, one refund. */
export const mockInvoices: Invoice[] = [
  { id: "inv_012", number: "ANX-2026-0112", date: d(5), plan: "Ann Plus 500 · Monthly", amount: 49, status: "paid", paidWith: "Visa •••• 4242", lines: [{ label: "Ann Plus · 500 credits / month", period: "Monthly", amount: 49 }] },
  { id: "inv_011", number: "ANX-2026-0101", date: d(22), plan: "Credit top-up · 500", amount: 55, status: "paid", paidWith: "Visa •••• 4242", lines: [{ label: "Ann credits top-up · 500 credits", period: "One-time", amount: 55 }] },
  { id: "inv_010", number: "ANX-2026-0098", date: d(35), plan: "Ann Plus 500 · Monthly", amount: 49, status: "paid", paidWith: "Visa •••• 4242", lines: [{ label: "Ann Plus · 500 credits / month", period: "Monthly", amount: 49 }] },
  { id: "inv_009", number: "ANX-2026-0085", date: d(66), plan: "Ann Plus 500 · Monthly", amount: 49, status: "paid", paidWith: "Visa •••• 4242", lines: [{ label: "Ann Plus · 500 credits / month", period: "Monthly", amount: 49 }] },
  { id: "inv_008", number: "ANX-2026-0071", date: d(96), plan: "Ann Plus 250 → 500", amount: 18, status: "paid", paidWith: "Visa •••• 4242", lines: [{ label: "Ann Plus upgrade, 250 → 500 credits (prorated)", period: "Rest of month", amount: 18 }] },
  { id: "inv_007", number: "ANX-2026-0063", date: d(127), plan: "Ann Plus 250 · Monthly", amount: 25, status: "paid", paidWith: "Visa •••• 4242", lines: [{ label: "Ann Plus · 250 credits / month", period: "Monthly", amount: 25 }] },
  { id: "inv_006", number: "ANX-2026-0052", date: d(158), plan: "Ann Plus 250 · Monthly", amount: 25, status: "refunded", paidWith: "Visa •••• 4242", lines: [{ label: "Ann Plus · 250 credits / month", period: "Monthly", amount: 25 }] },
  { id: "inv_005", number: "ANX-2026-0040", date: d(188), plan: "Ann Plus 250 · Monthly", amount: 25, status: "paid", paidWith: "Visa •••• 4242", lines: [{ label: "Ann Plus · 250 credits / month", period: "Monthly", amount: 25 }] },
  { id: "inv_004", number: "ANX-2026-0031", date: d(219), plan: "Credit top-up · 100", amount: 12, status: "paid", paidWith: "Mastercard •••• 5454", lines: [{ label: "Ann credits top-up · 100 credits", period: "One-time", amount: 12 }] },
  { id: "inv_003", number: "ANX-2026-0012", date: d(335), plan: "App Growth · Yearly", amount: 4992, status: "paid", paidWith: "Visa •••• 4242", lines: [{ label: "App plan · Growth, billed yearly ($416/mo)", period: "12 months", amount: 4992 }] },
  { id: "inv_002", number: "ANX-2025-0118", date: d(366), plan: "App Starter · Monthly", amount: 199, status: "paid", paidWith: "Mastercard •••• 5454", lines: [{ label: "App plan · Starter, billed monthly", period: "Monthly", amount: 199 }] },
  { id: "inv_001", number: "ANX-2025-0104", date: d(396), plan: "App Starter · Monthly", amount: 199, status: "paid", paidWith: "Mastercard •••• 5454", lines: [{ label: "App plan · Starter, billed monthly", period: "Monthly", amount: 199 }] },
];
