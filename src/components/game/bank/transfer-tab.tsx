import { cx } from "@/components/ui/cx";
import { TransferGraphic } from "./bank-graphics";
import {
  AmountInput,
  CtaButton,
  QUICK_AMOUNTS,
  QuickChip,
  SectionIntro,
  TEXT_INPUT_CLASS,
  type BankAction,
} from "./bank-shared";

interface TransferTabProps {
  credits: number;
  amount: number;
  setAmount: (value: number) => void;
  transferTo: string;
  setTransferTo: (value: string) => void;
  loading: boolean;
  api: BankAction;
}

/** Transfer tab: send credits to another pilot by callsign. */
export function TransferTab({ credits, amount, setAmount, transferTo, setTransferTo, loading, api }: TransferTabProps) {
  return (
    <>
      <SectionIntro graphic={<TransferGraphic />} title="Instant Transfer" hue="purple">
        <p className="mt-1 text-[12px] text-ink-muted">Send credits to any pilot instantly. No fees.</p>
      </SectionIntro>
      <div className="space-y-2">
        <div className="relative">
          <span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-sm">🎯</span>
          <input
            type="text"
            aria-label="Recipient callsign"
            placeholder="Recipient callsign..."
            value={transferTo}
            onChange={(e) => setTransferTo(e.target.value)}
            className={cx(TEXT_INPUT_CLASS, "pl-9")}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_AMOUNTS.map((q) => (
            <QuickChip key={q} hue="purple" active={amount === q} onClick={() => setAmount(q)}>
              {q.toLocaleString("en-US")}
            </QuickChip>
          ))}
        </div>
        <AmountInput label="Amount" value={amount} onValue={setAmount} min={1} />
        <CtaButton
          hue="purple"
          onClick={() => api("transfer", { recipientCallsign: transferTo })}
          disabled={loading || amount > credits || !transferTo.trim()}
        >
          ⚡ Send {amount.toLocaleString("en-US")} ₡ to {transferTo || "..."}
        </CtaButton>
      </div>
    </>
  );
}
