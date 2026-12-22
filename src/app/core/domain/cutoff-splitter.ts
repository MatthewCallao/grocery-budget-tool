import { CadenceLabel, CutoffPolicy } from '../models/grocery-models';

export function cadenceLabelFor(policy: CutoffPolicy): CadenceLabel {
  return policy === 'frontload_c1' ? 'Buy once (Days 1–15)' : 'Split 50/50';
}

export interface CutoffQtySplit {
  cutoff1: number;
  cutoff2: number;
}

/**
 * split_even rounds up on Cutoff 1 so cutoff1 + cutoff2 always reconciles
 * to monthlyQty (e.g. 15 kg -> 8 + 7).
 * frontload_c1 buys the full monthly quantity in Cutoff 1; Cutoff 2 buys 0
 * and the row is marked coveredInCutoff1.
 */
export function splitMonthlyQty(monthlyQty: number, policy: CutoffPolicy): CutoffQtySplit {
  if (policy === 'frontload_c1') {
    return { cutoff1: monthlyQty, cutoff2: 0 };
  }
  const cutoff1 = Math.ceil(monthlyQty / 2);
  return { cutoff1, cutoff2: monthlyQty - cutoff1 };
}
