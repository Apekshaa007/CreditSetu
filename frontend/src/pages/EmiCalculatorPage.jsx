import { Calculator, ShieldCheck, Scale } from 'lucide-react';
import EmiCalculator from '../components/finance/EmiCalculator.jsx';

export default function EmiCalculatorPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5E7DF] pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#28785B]">
          Repayment Planning
        </p>
        <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-[#173F35]">
          EMI Calculator
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#68736B]">
          Compute deterministic reducing-balance monthly installments and review the reconciled
          amortization schedule from CreditSetu&rsquo;s backend financial engine.
        </p>
      </div>

      <EmiCalculator currency="INR" />

      <div className="grid gap-4 text-xs sm:grid-cols-3">
        <div className="rounded-xl border border-[#E5E7DF] bg-[#F1EFE6]/60 p-4">
          <div className="flex items-center gap-2 font-semibold text-[#173F35]">
            <Calculator className="h-3.5 w-3.5 text-[#28785B]" aria-hidden="true" />
            <span>Exact Decimal Arithmetic</span>
          </div>
          <p className="mt-1.5 leading-relaxed text-[#68736B]">
            Principal and rate inputs are transmitted as exact strings — never converted to
            approximate floating-point numbers.
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E7DF] bg-[#F1EFE6]/60 p-4">
          <div className="flex items-center gap-2 font-semibold text-[#173F35]">
            <Scale className="h-3.5 w-3.5 text-[#C76D4B]" aria-hidden="true" />
            <span>Final-Installment Reconciliation</span>
          </div>
          <p className="mt-1.5 leading-relaxed text-[#68736B]">
            Rounding variance across the tenure is reconciled in the final installment so the
            closing balance lands exactly on zero.
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E7DF] bg-[#F1EFE6]/60 p-4">
          <div className="flex items-center gap-2 font-semibold text-[#173F35]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#5552A6]" aria-hidden="true" />
            <span>Server-Verified Outputs</span>
          </div>
          <p className="mt-1.5 leading-relaxed text-[#68736B]">
            All schedules and totals come directly from the CreditSetu FastAPI engine with no
            browser-side loan math.
          </p>
        </div>
      </div>
    </div>
  );
}
