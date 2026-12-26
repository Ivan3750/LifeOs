import type { Rec } from './schema';

const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const inRange = (r: Rec, from: string, to: string) => String(r.d.date ?? '') >= from && String(r.d.date ?? '') <= to;
const round = (x: number) => Math.round(x * 100) / 100;

export const vatOf = (inv: Rec) => round(n(inv.d.net) * n(inv.d.vatRate) / 100);
export const grossOf = (inv: Rec) => round(n(inv.d.net) + vatOf(inv));

/** Business figures for a period. VAT is money owed to Skat, not income; drafts do not count. */
export function business(invoices: Rec[], expenses: Rec[], from: string, to: string) {
  const inv = invoices.filter(i => i.d.status !== 'draft' && inRange(i, from, to));
  const exp = expenses.filter(e => inRange(e, from, to));
  const revenue = round(inv.reduce((s, i) => s + n(i.d.net), 0));
  const vatOut = round(inv.reduce((s, i) => s + vatOf(i), 0));
  const costs = round(exp.reduce((s, e) => s + n(e.d.net), 0));
  const vatIn = round(exp.reduce((s, e) => s + n(e.d.vat), 0));
  const unpaid = round(inv.filter(i => i.d.status !== 'paid').reduce((s, i) => s + grossOf(i), 0));
  const cashIn = round(inv.filter(i => i.d.status === 'paid').reduce((s, i) => s + grossOf(i), 0));
  const cashOut = round(costs + vatIn);
  return { revenue, vatOut, vatIn, vatDue: round(vatOut - vatIn), costs, profit: round(revenue - costs), unpaid, cashFlow: round(cashIn - cashOut) };
}

export function personal(tx: Rec[], from: string, to: string) {
  const list = tx.filter(t => inRange(t, from, to));
  const sum = (type: string) => round(list.filter(t => t.d.type === type).reduce((s, t) => s + n(t.d.amount), 0));
  const income = sum('income'), spent = sum('expense');
  const byCategory: Record<string, number> = {};
  for (const t of list) if (t.d.type === 'expense') byCategory[String(t.d.category)] = round((byCategory[String(t.d.category)] ?? 0) + n(t.d.amount));
  return { income, spent, left: round(income - spent), byCategory };
}

export const monthRange = (date: string) => { const m = date.slice(0, 7); return [`${m}-01`, `${m}-31`] as const; };
export const quarterRange = (date: string) => { const y = date.slice(0, 4), q = Math.floor((+date.slice(5, 7) - 1) / 3); const p = (x: number) => String(x).padStart(2, '0'); return [`${y}-${p(q * 3 + 1)}-01`, `${y}-${p(q * 3 + 3)}-31`] as const; };

/** Months left to a savings goal at the planned monthly amount, or null when that cannot be said. */
export const monthsLeft = (g: Rec) => { const left = n(g.d.target) - n(g.d.saved); if (left <= 0) return 0; return n(g.d.monthly) > 0 ? Math.ceil(left / n(g.d.monthly)) : null; };
