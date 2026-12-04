function validatePositive(v, name) { if (!Number.isFinite(v) || v <= 0) throw new Error(`${name} deve ser maior que zero.`); }
function validatePeriods(v) { if (!Number.isFinite(v) || v <= 0) throw new Error('Prazo deve ser maior que zero.'); }
function validateRate(v) { if (!Number.isFinite(v) || v < 0) throw new Error('Taxa deve ser finita e não negativa.'); }
function validateDays(v) { if (!Number.isFinite(v) || v <= 0) throw new Error('Dias até o próximo vencimento devem ser maiores que zero.'); }

// Fator de valor presente; log1p/expm1 evitam cancelamento perto de zero.
function factor(r, n, days) {
  if (r === 0) return n;
  const log = Math.log1p(r);
  return (-Math.expm1(-n * log) / r) * Math.exp((1 - days / 30) * log);
}
export function paymentWithFirstPeriod(pv, r, n, days = 30) {
  validatePositive(pv, 'principal'); validateRate(r); validatePeriods(n); validateDays(days);
  return pv / factor(r, n, days);
}
export function principalWithFirstPeriod(pmt, r, n, days = 30) {
  validatePositive(pmt, 'parcela'); validateRate(r); validatePeriods(n); validateDays(days);
  return pmt * factor(r, n, days);
}
export function payment(pv, r, n) { return paymentWithFirstPeriod(pv, r, n); }
export function principal(pmt, r, n) { return principalWithFirstPeriod(pmt, r, n); }
export function periods(pv, pmt, r) { return periodsWithFirstPeriod(pv, pmt, r); }
export function periodsWithFirstPeriod(pv, pmt, r, days = 30) {
  validatePositive(pv, 'saldo'); validatePositive(pmt, 'parcela'); validateRate(r); validateDays(days);
  if (r === 0) return pv / pmt;
  const log = Math.log1p(r);
  const ratio = (pv / pmt) * r * Math.exp((days / 30 - 1) * log);
  if (ratio >= 1) throw new Error('A parcela não é suficiente para amortizar a dívida nessa taxa.');
  if (1 - ratio < 1e-12) throw new Error('Prazo indeterminado com a precisão disponível: a parcela está muito próxima dos juros.');
  return -Math.log1p(-ratio) / log;
}
export function rate(pv, pmt, n) { return rateWithFirstPeriod(pv, pmt, n); }
export function rateWithFirstPeriod(pv, pmt, n, days = 30) {
  validatePositive(pv, 'saldo'); validatePositive(pmt, 'parcela'); validatePeriods(n); validateDays(days);
  const zero = pv / n;
  // Zero é compatível se a prestação sem juros arredonda para o centavo informado.
  const epsilon = 8 * Number.EPSILON * Math.max(1, zero, pmt);
  if (pmt <= zero) {
    if (zero - pmt <= 0.005 + epsilon) return 0;
    throw new Error('Não existe taxa mensal não negativa compatível com esses valores.');
  }
  const f = r => paymentWithFirstPeriod(pv, r, n, days) - pmt;
  let lo = 0, hi = 1;
  while (f(hi) < 0 && hi < 1000) hi = Math.min(1000, hi * 2);
  if (f(hi) < 0) throw new Error('Não foi possível encontrar uma taxa compatível.');
  for (let k = 0; k < 160; k++) {
    const mid = lo + (hi - lo) / 2;
    if (mid === lo || mid === hi) break;
    if (f(mid) > 0) hi = mid; else lo = mid;
  }
  return lo + (hi - lo) / 2;
}
export function annualEquivalent(r) { validateRate(r); return Math.expm1(12 * Math.log1p(r)); }
