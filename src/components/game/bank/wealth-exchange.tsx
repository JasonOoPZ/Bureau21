import { ActionButton } from "@/components/ui/action-button";
import { cx } from "@/components/ui/cx";
import { AmountInput, HUE, LABEL, QuickChip, READOUT, compactAmount, type BankAction } from "./bank-shared";

const SVN_AMOUNTS = [500, 1000, 5000, 25000, 100000, 500000, 1000000];

interface WealthExchangeProps {
  credits: number;
  tokens: number;
  amount: number;
  setAmount: (value: number) => void;
  buyRate: number;
  sellRate: number;
  loading: boolean;
  api: BankAction;
}

/** Quick SVN buy/sell desk at the top of the wealth tab. */
export function WealthExchange({ credits, tokens, amount, setAmount, buyRate, sellRate, loading, api }: WealthExchangeProps) {
  return (
    <div className={cx("space-y-3 rounded-control border p-4", HUE.yellow.tint, HUE.yellow.border)}>
      <div className="grid grid-cols-2 gap-3">
        <div className={cx("rounded-control border bg-surface-sunken/60 p-3 text-center", HUE.violet.border)}>
          <div className={cx(LABEL, HUE.violet.text)}>Your Sovereigns</div>
          <div className={cx("mt-1 truncate font-mono text-xl font-black sm:text-2xl", HUE.violet.text)}>{tokens.toLocaleString("en-US")}</div>
          <div className="text-[11px] text-ink-faint">SVN</div>
        </div>
        <div className="rounded-control border border-warning/40 bg-surface-sunken/60 p-3 text-center">
          <div className={cx(LABEL, "text-warning")}>Credits On Hand</div>
          <div className="mt-1 truncate font-mono text-xl font-black text-warning sm:text-2xl">{credits.toLocaleString("en-US")}</div>
          <div className="text-[11px] text-ink-faint">₡ · buys up to {Math.floor(credits / buyRate).toLocaleString("en-US")} SVN</div>
        </div>
      </div>

      <div className={cx(LABEL, HUE.yellow.text)}>Buy SVN</div>

      <div className="flex flex-wrap gap-1.5">
        {SVN_AMOUNTS.map((q) => (
          <QuickChip key={q} hue="yellow" active={amount === q} onClick={() => setAmount(q)}>
            {compactAmount(q)}
          </QuickChip>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <AmountInput label="Amount" value={amount} onValue={setAmount} min={1} placeholder="SVN amount..." className="sm:flex-1" />
        <ActionButton
          variant="primary"
          className={cx("whitespace-nowrap text-sm normal-case tracking-normal", HUE.yellow.cta)}
          onClick={() => api("buy_tokens")}
          disabled={loading || credits < amount * buyRate}
        >
          🪙 Buy {amount.toLocaleString("en-US")} SVN
        </ActionButton>
      </div>

      <div className={cx(READOUT, "flex flex-wrap justify-between gap-2 p-2.5 text-[11px]")}>
        <span className="text-ink-faint">Rate: <span className={cx("font-mono font-bold", HUE.yellow.text)}>{buyRate} ₡</span>/SVN</span>
        <span className="text-ink-faint">Cost: <span className="font-mono font-bold text-warning">{(amount * buyRate).toLocaleString("en-US")} ₡</span></span>
        <span className="text-ink-faint">Remaining: <span className="font-mono font-bold text-warning">{Math.max(0, credits - amount * buyRate).toLocaleString("en-US")} ₡</span></span>
      </div>

      <div className="space-y-2 rounded-control border border-warning/40 bg-warning/10 p-3">
        <div className={cx(LABEL, "text-warning")}>Sell SVN</div>
        <ActionButton
          variant="primary"
          block
          className={cx("text-sm normal-case tracking-normal", HUE.warning.cta)}
          onClick={() => api("sell_tokens")}
          disabled={loading || tokens < amount}
        >
          💰 Sell {amount.toLocaleString("en-US")} SVN → {(amount * sellRate).toLocaleString("en-US")} ₡
        </ActionButton>
        <div className="text-[11px] text-ink-faint">Sell rate: <span className="font-mono font-bold text-warning">{sellRate} ₡</span>/SVN</div>
      </div>
    </div>
  );
}
