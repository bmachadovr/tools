import assert from 'node:assert/strict';
import {payment, principal, periods, rate, rateWithFirstPeriod, paymentWithFirstPeriod, principalWithFirstPeriod, periodsWithFirstPeriod, annualEquivalent} from '../js/core/price.js';
import {solve} from '../js/features/calculator.js';
import {buildSchedule} from '../js/core/schedule.js';
import {updateBalance} from '../js/features/update-balance.js';
import {amortizeBalance} from '../js/features/amortize-balance.js';
import {compareCredit} from '../js/features/compare-credit.js';
import {debtExchange} from '../js/features/debt-exchange.js';
import {creditToAmortize} from '../js/features/credit-to-amortize.js';
import {offerInsights} from '../js/features/offer-insights.js';
import {simulateCredit} from '../js/features/simulate-credit.js';
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const pv=50000,i=.015,n=36,pmt=payment(pv,i,n);
near(principal(pmt,i,n),pv,1e-6); near(periods(pv,pmt,i),n,1e-8); near(rate(pv,pmt,n),i,1e-10); near(payment(12000,0,12),1000); near(annualEquivalent(.01),Math.pow(1.01,12)-1);
// Recover a rate from a payment rounded to cents, as happens in real contracts.
const contractPv=37850, contractRate=.0187, contractN=48;
const roundedPmt=Math.round(payment(contractPv,contractRate,contractN)*100)/100;
const recovered=rate(contractPv,roundedPmt,contractN);
near(payment(contractPv,recovered,contractN),roundedPmt,1e-8);
const low=rate(contractPv,roundedPmt-0.005,contractN), high=rate(contractPv,roundedPmt+0.005,contractN);
assert.ok(contractRate>=low && contractRate<=high, 'Taxa original fora do intervalo monetário.');
assert.equal(Math.round(recovered*10000), Math.round(contractRate*10000));
near(rate(100,33.33,3),0);
near(rateWithFirstPeriod(100,33.33,3,21),0);
assert.throws(()=>rate(100,33.32,3),/compatível/);
assert.throws(()=>payment(100,NaN,3),/Taxa/);
assert.throws(()=>rateWithFirstPeriod(100,40,3,0),/Dias/);
for (const n of [1,2,12,48,96,420]) for (const days of [1,15,21,30,45,60,90]) for (const r of [0,1e-12,0.000001,.0187,.1]) {
  const pv=37850, p=paymentWithFirstPeriod(pv,r,n,days);
  // Referência independente: soma dos fluxos descontados individualmente.
  const expectedFactor=Array.from({length:n},(_,k)=>Math.exp(-(days/30+k)*Math.log1p(r))).reduce((a,b)=>a+b,0);
  near(p*expectedFactor,pv,1e-7);
  near(principalWithFirstPeriod(p,r,n,days),pv,1e-7);
  if (r && Math.exp(-n*Math.log1p(r))<1e-12) {
    assert.throws(()=>periodsWithFirstPeriod(pv,p,r,days),/amortizar|indeterminado/);
  } else {
    near(periodsWithFirstPeriod(pv,p,r,days),n,0.00001);
    near(solve({pv,pmt:p,n:null,i:r,firstPeriodDays:days}).value,n,0.00001);
  }
  near(rateWithFirstPeriod(pv,p,n,days),r,1e-10);
  for (const [key,expected] of [['pv',pv],['pmt',p],['i',r]]) {
    near(solve({pv,pmt:p,n,i:r,firstPeriodDays:days,[key]:null}).value,expected,1e-7);
  }
  const rounded=Math.round(p*100)/100;
  const inferred=rateWithFirstPeriod(pv,rounded,n,days);
  near(paymentWithFirstPeriod(pv,inferred,n,days),rounded,0.005000001);
}
for(const days of [1,21,30,45,90]){
  const pv=20000,r=.02,n=48,p=paymentWithFirstPeriod(pv,r,n,days);
  const schedule=buildSchedule(pv,r,p,n,days);
  near(schedule.rows[0].interest,pv*Math.expm1(Math.log1p(r)*days/30),1e-8);
  near(schedule.finalBalance,0,1e-6);
}
const realCase=rateWithFirstPeriod(11265.12,383.66,87,21);
near(realCase,.03220067051966365,1e-12);
assert.equal(Math.round(realCase*10000)/100,3.22);
// Caso real validado contra simulação do Banco do Brasil em 01/10/2026.
const bbCredit=simulateCredit({kind:'new',requestedAmount:10000,periods:96,monthlyRate:.018,contractDate:new Date(2026,9,1),firstDue:new Date(2026,10,5)});
near(bbCredit.iof,314.06,0.001);
near(bbCredit.payment,227.05,0.001);
const base=new Date(2026,0,1), due=new Date(2026,0,31);
const upd=updateBalance({principal:12000,monthlyRate:.01,payment:payment(12000,.01,12),periods:12,baseDate:base,nextDue:due,targetDate:new Date(2026,0,31)});
assert.equal(upd.paid,1); assert.equal(upd.remaining,11); near(upd.balance,12120-payment(12000,.01,12),1e-6);
const sameDay=updateBalance({principal:12000,monthlyRate:.01,payment:payment(12000,.01,12),periods:12,baseDate:base,nextDue:due,targetDate:base});
near(sameDay.balance,12000,1e-8); assert.equal(sameDay.paid,0);
assert.throws(()=>updateBalance({principal:12000,monthlyRate:.01,payment:1000,periods:12,baseDate:base,nextDue:due,targetDate:new Date(2025,11,31)}),/anterior/);
const amort=amortizeBalance({principal:50000,currentPayment:pmt,remainingPeriods:36,monthlyRate:.015,extraPayment:10000});
near(amort.newBalance,40000); near(amort.newPayment,payment(40000,.015,36),1e-8); assert.ok(amort.reducedPeriods<36); assert.ok(amort.periodsSaved>0); assert.ok(amort.paymentReduction>0); assert.ok(amort.interestSavingTerm>0); assert.ok(amort.interestSavingPayment>0);
const amort45=amortizeBalance({principal:50000,currentPayment:pmt,remainingPeriods:36,monthlyRate:.015,extraPayment:10000,firstPeriodDays:45});
assert.ok(amort45.newPayment>amort.newPayment, 'Primeiro período maior deve elevar a parcela mantendo o prazo.');
assert.throws(()=>amortizeBalance({principal:50000,currentPayment:pmt,remainingPeriods:36,monthlyRate:.015,extraPayment:50000}),/menor/);
const comparison=compareCredit(
  {amount:20000,payment:1000,periods:24,monthlyRate:.015},
  {amount:20000,payment:850,periods:30,monthlyRate:.012}
);
near(comparison.A.totalPaid,24000); near(comparison.B.totalPaid,25500);
near(comparison.diff.payment,-150); near(comparison.diff.periods,6); near(comparison.diff.totalPaid,1500);
near(comparison.diff.totalCost,1500); assert.ok(comparison.pct.payment<0);
const comparisonIof=compareCredit({amount:10000,payment:500,periods:24,monthlyRate:.01,iof:100},{amount:10000,payment:500,periods:24,monthlyRate:.01,iof:150});
near(comparisonIof.diff.iof,50); near(comparisonIof.diff.financedAmount,50);
assert.throws(()=>compareCredit({amount:0,payment:1,periods:1,monthlyRate:.01},{amount:1,payment:1,periods:1,monthlyRate:.01}),/valores válidos/);
const exchange=debtExchange({currentBalance:18000,currentPayment:900,currentPeriods:24,newAmount:18000,newPayment:850,newPeriods:24});
assert.equal(exchange.operationType,'liquidation');
near(exchange.currentRemaining,21600); near(exchange.newRemaining,20400);
near(exchange.adjustedCurrentRemaining,0); near(exchange.adjustedCurrentPeriods,0);
near(exchange.financialDifference,1200); near(exchange.paymentDifference,-50);
const extra=debtExchange({currentBalance:18000,currentPayment:900,currentPeriods:24,newAmount:19000,newPayment:900,newPeriods:24});
near(extra.cashAvailable,1000); near(extra.adjustedCurrentRemaining,0);
assert.ok(offerInsights('exchange',extra).some(x=>x.type==='value'&&x.metric===1000));
const partial=debtExchange({currentBalance:18000,currentPayment:900,currentPeriods:24,newAmount:9000,newPayment:450,newPeriods:24});
assert.equal(partial.operationType,'amortization'); near(partial.adjustedCurrentPayment,450); near(partial.adjustedCurrentRemaining,10800); near(partial.financialDifference,0); near(partial.paymentDifference,0);
assert.ok(!offerInsights('exchange',partial).some(x=>x.type==='payment'));
const exchangeAdvanced=debtExchange({currentBalance:18000,currentPayment:900,currentPeriods:24,newAmount:9000,newPayment:500,newPeriods:24,currentRate:.02,newRate:.015,currentFirstPeriodDays:20,newFirstPeriodDays:40,newContractDate:new Date(2026,9,1),newFirstDue:new Date(2026,10,10)});
assert.ok(exchangeAdvanced.newIof>0); near(exchangeAdvanced.currentRate,.02); near(exchangeAdvanced.newRate,.015);
const term=debtExchange({currentBalance:50000,currentPayment:pmt,currentPeriods:36,newAmount:10000,newPayment:500,newPeriods:24,currentRate:.015,amortizationMode:'term'});
const termRef=amortizeBalance({principal:50000,currentPayment:pmt,remainingPeriods:36,monthlyRate:.015,extraPayment:10000,firstPeriodDays:30});
near(term.adjustedCurrentRemaining,pmt*termRef.fullReducedPeriods+termRef.residualPayment);
// Última prestação parcial: o argumento mensal deve usar o residual, não a parcela cheia.
const lastResidual=debtExchange({currentBalance:1000,currentPayment:1020,currentPeriods:1,currentRate:.02,newAmount:950,newPayment:100,newPeriods:12,amortizationMode:'term'});
near(lastResidual.adjustedCurrentRemaining,70);
near(lastResidual.adjustedCurrentPayment,70);
near(lastResidual.paymentDifference,-850);
assert.equal(lastResidual.adjustedCurrentPeriods,1);
assert.ok(offerInsights('exchange',lastResidual).some(x=>x.type==='payment'&&x.metric===850));
assert.throws(()=>debtExchange({currentBalance:1,currentPayment:0,currentPeriods:1,newAmount:1,newPayment:1,newPeriods:1}),/valores válidos/);
const converterPayment=payment(25000,.015,36);
const converterAmount=principal(converterPayment,.015,36);
near(converterAmount,25000,1e-6);
const ca=creditToAmortize({targetBalance:30000,targetPayment:1200,targetPeriods:30,targetRate:.02,newCreditAmount:10000,newCreditPeriods:24,newCreditRate:.01,contractDate:new Date(2026,9,1),firstDue:new Date(2026,9,31),targetFirstPeriodDays:30});
assert.ok(ca.credit.payment>0); assert.ok(ca.credit.iof>0); near(ca.amort.newBalance,20000); assert.ok(Number.isFinite(ca.economyTerm)); assert.ok(Number.isFinite(ca.economyPayment));
assert.throws(()=>creditToAmortize({targetBalance:10000,targetPayment:500,targetPeriods:24,targetRate:.02,newCreditAmount:10000,newCreditPeriods:12,newCreditRate:.01,contractDate:new Date(2026,9,1),firstDue:new Date(2026,9,31)}),/menor/);
const cmpInsights=offerInsights('comparison',comparison);
assert.ok(cmpInsights.length>=2); assert.ok(cmpInsights.every(x=>x.text&&Number.isFinite(x.metric)));
const exInsights=offerInsights('exchange',exchange); assert.ok(exInsights.some(x=>x.type==='cost'));
const caInsights=offerInsights('creditAmortization',ca); assert.ok(caInsights.length>0);
console.log('OK', {pmt, recoveredRate:rate(pv,pmt,n), comparison, exchange, converterPayment, converterAmount, creditAmortization:ca, cmpInsights});