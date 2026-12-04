export function buildSchedule(principal, monthlyRate, payment, maxPeriods = 600, firstPeriodDays = 30) {
  if (!Number.isFinite(firstPeriodDays) || firstPeriodDays <= 0) throw new Error('Primeiro período inválido.');
  const rows = []; let balance = principal; let totalInterest = 0;
  for (let n = 1; n <= maxPeriods && balance > 0.005; n++) {
    const interest = balance * (n === 1 ? Math.expm1(Math.log1p(monthlyRate)*firstPeriodDays/30) : monthlyRate);
    const actualPayment = Math.min(payment, balance + interest);
    const amortization = actualPayment - interest;
    // Uma carência maior pode gerar capitalização na primeira prestação.
    // Nos períodos mensais seguintes, a prestação precisa amortizar o saldo.
    if (amortization <= 0 && !(n === 1 && firstPeriodDays > 30)) throw new Error('A parcela não amortiza o saldo.');
    const closing = Math.max(0, balance - amortization);
    rows.push({ n, opening: balance, interest, amortization, payment: actualPayment, closing });
    totalInterest += interest; balance = closing;
  }
  return { rows, totalInterest, finalBalance: balance };
}