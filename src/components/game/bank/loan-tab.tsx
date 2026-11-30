import { cx } from "@/components/ui/cx";
import { LoanGraphic } from "./bank-graphics";
import {
  AmountInput,
  CtaButton,
  LABEL,
  QUICK_AMOUNTS,
  QuickChip,
  READOUT,
  SectionIntro,
  type BankAction,
} from "./bank-shared";

interface LoanTabProps {
  credits: number;
  bank: number;
  loanAmount: number;
  amount: number;
  setAmount: (value: number) => void;
  loading: boolean;
  api: BankAction;
}

/** Loans tab: repay an outstanding loan, or borrow up to 5% of the vault. */
export function LoanTab({ credits, bank, loanAmount, amount, setAmount, loading, api }: LoanTabProps) {
  const borrowable = Math.floor(bank * 0.05);
  return (
    <>
      <SectionIntro graphic={<LoanGraphic />} title="Emergency Loans" hue="orange">
        <p className="mt-1 text-[12px] text-ink-muted">Borrow up to 5% of your vault balance. 6.9% surcharge.</p>
      </SectionIntro>
      {loanAmount > 0 ? (
        <div className="space-y-3">
          <div className="rounded-control border border-danger/40 bg-danger/10 p-3 text-center">
            <div className={cx(LABEL, "text-danger")}>Amount Owed</div>
            <div className="font-mono text-2xl font-black text-danger">{loanAmount.toLocaleString("en-US")} ₡</div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_AMOUNTS.filter((q) => q <= loanAmount).map((q) => (
              <QuickChip key={q} hue="danger" active={amount === q} onClick={() => setAmount(q)}>
                {q.toLocaleString("en-US")}
              </QuickChip>
            ))}
            <QuickChip hue="danger" tinted onClick={() => setAmount(Math.min(loanAmount, credits))}>
              PAY ALL
            </QuickChip>
          </div>
          <AmountInput label="Amount" value={amount} onValue={setAmount} min={1} />
          <CtaButton hue="danger" onClick={() => api("repay_loan")} disabled={loading || amount > credits}>
            💳 Repay {Math.min(amount, loanAmount).toLocaleString("en-US")} ₡
          </CtaButton>
        </div>
      ) : (
        <div className="space-y-3">
          <div className={cx(READOUT, "p-3")}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-ink-muted">Available to borrow</span>
              <span className="font-mono text-lg font-black text-orange-300 [[data-theme=light]_&]:text-orange-700">
                {Math.max(0, borrowable).toLocaleString("en-US")} ₡
              </span>
            </div>
            <div className="mt-1 text-[11px] text-ink-faint">5% of vault balance · 6.9% surcharge applied</div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_AMOUNTS.filter((q) => q <= borrowable).map((q) => (
              <QuickChip key={q} hue="orange" active={amount === q} onClick={() => setAmount(q)}>
                {q.toLocaleString("en-US")}
              </QuickChip>
            ))}
          </div>
          <AmountInput label="Amount" value={amount} onValue={setAmount} min={1} />
          <CtaButton hue="orange" onClick={() => api("take_loan")} disabled={loading || amount < 1 || bank < 20}>
            💳 Borrow {amount.toLocaleString("en-US")} ₡
            <span className="block text-[11px] font-normal opacity-80">You will owe {Math.ceil(amount * 1.069).toLocaleString("en-US")} ₡</span>
          </CtaButton>
        </div>
      )}
    </>
  );
}
