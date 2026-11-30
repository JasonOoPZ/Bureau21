import { cx } from "@/components/ui/cx";
import { VaultDoorGraphic } from "./bank-graphics";
import {
  AmountInput,
  CtaButton,
  HUE,
  LABEL,
  QUICK_AMOUNTS,
  QuickChip,
  READOUT,
  SectionIntro,
  SubPanel,
  compactAmount,
  type BankAction,
  type BankHue,
} from "./bank-shared";

const PERCENTS = [10, 25, 50, 75, 100];
const EXCHANGE_AMOUNTS = [10, 50, 100, 500, 1000, 5000];

interface VaultTabProps {
  credits: number;
  bank: number;
  tokens: number;
  amount: number;
  setAmount: (value: number) => void;
  buyRate: number;
  sellRate: number;
  bankTreasury: number;
  loading: boolean;
  api: BankAction;
}

interface QuickRowsProps {
  hue: BankHue;
  amount: number;
  setAmount: (value: number) => void;
  /** Balance the percentage chips are taken from. */
  base: number;
}

/** Fixed quick amounts plus 10–100% of a balance. */
function QuickRows({ hue, amount, setAmount, base }: QuickRowsProps) {
  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {QUICK_AMOUNTS.map((q) => (
          <QuickChip key={q} hue={hue} active={amount === q} onClick={() => setAmount(q)}>
            {q.toLocaleString("en-US")}
          </QuickChip>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {PERCENTS.map((pct) => (
          <QuickChip
            key={pct}
            hue={hue}
            tinted
            onClick={() => setAmount(Math.max(1, Math.floor(base * pct / 100)))}
          >
            {pct}%
          </QuickChip>
        ))}
      </div>
    </>
  );
}

function ExchangeBlock({ credits, tokens, amount, setAmount, buyRate, sellRate, loading, api }: VaultTabProps) {
  return (
    <SubPanel hue="violet">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">🪙</span>
        <span className={cx(LABEL, HUE.violet.text)}>Sovereign Exchange</span>
        <span className="ml-auto text-[11px] text-ink-faint">Buy {buyRate}₡ · Sell {sellRate}₡</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className={cx(READOUT, "p-3 text-center")}>
          <div className="text-[11px] uppercase text-ink-faint">Your Credits</div>
          <div className="truncate font-mono text-lg font-black text-warning">{credits.toLocaleString("en-US")} ₡</div>
        </div>
        <div className={cx(READOUT, "p-3 text-center")}>
          <div className="text-[11px] uppercase text-ink-faint">Your Sovereigns</div>
          <div className={cx("truncate font-mono text-lg font-black", HUE.violet.text)}>{tokens.toLocaleString("en-US")} SVN</div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {EXCHANGE_AMOUNTS.map((q) => (
          <QuickChip key={q} hue="violet" active={amount === q} onClick={() => setAmount(q)}>
            {compactAmount(q)}
          </QuickChip>
        ))}
      </div>
      <AmountInput label="Amount" value={amount} onValue={setAmount} min={1} />
      <div className="grid grid-cols-2 gap-3">
        <CtaButton hue="violet" onClick={() => api("buy_tokens")} disabled={loading || credits < amount * buyRate}>
          🪙 Buy {amount.toLocaleString("en-US")} SVN
          <span className="block text-[11px] font-normal opacity-80">Cost: {(amount * buyRate).toLocaleString("en-US")} ₡</span>
        </CtaButton>
        <CtaButton hue="warning" onClick={() => api("sell_tokens")} disabled={loading || tokens < amount}>
          💰 Sell {amount.toLocaleString("en-US")} SVN
          <span className="block text-[11px] font-normal opacity-80">Get: {(amount * sellRate).toLocaleString("en-US")} ₡</span>
        </CtaButton>
      </div>
    </SubPanel>
  );
}

/** Vault tab: deposit, withdraw, Sovereign exchange and the bank treasury. */
export function VaultTab(props: VaultTabProps) {
  const { credits, bank, amount, setAmount, bankTreasury, loading, api } = props;
  const fee = Math.ceil(amount * 0.025);
  return (
    <>
      <SectionIntro graphic={<VaultDoorGraphic />} title="Secure Vault" hue="accent">
        <p className="mt-1 text-[12px] text-ink-muted">Credits stored in the vault are protected from theft, death penalties, and combat losses.</p>
        <div className="mt-2 flex flex-wrap gap-3">
          <div className="text-[11px]"><span className="text-ink-faint">Balance: </span><span className="font-mono font-bold text-accent">{bank.toLocaleString("en-US")} ₡</span></div>
          <div className="text-[11px]"><span className="text-ink-faint">Withdraw fee: </span><span className="font-mono text-danger">2.5%</span></div>
        </div>
      </SectionIntro>

      <SubPanel hue="accent">
        <div className="flex items-center gap-2">
          <span className="text-sm">⬇️</span>
          <span className={cx(LABEL, "text-accent")}>Deposit to Vault</span>
          <span className="ml-auto text-[11px] text-success">No fees</span>
        </div>
        <QuickRows hue="accent" amount={amount} setAmount={setAmount} base={credits} />
        <AmountInput label="Amount" value={amount} onValue={setAmount} min={1} />
        <CtaButton hue="accent" onClick={() => api("deposit")} disabled={loading || amount > credits || amount < 1}>
          ⬇️ Deposit {amount.toLocaleString("en-US")} ₡
        </CtaButton>
      </SubPanel>

      <SubPanel hue="warning">
        <div className="flex items-center gap-2">
          <span className="text-sm">⬆️</span>
          <span className={cx(LABEL, "text-warning")}>Withdraw to Pocket</span>
          <span className="ml-auto text-[11px] text-danger">2.5% fee</span>
        </div>
        <QuickRows hue="warning" amount={amount} setAmount={setAmount} base={bank} />
        <AmountInput label="Amount" value={amount} onValue={setAmount} min={1} />
        {amount > 0 && (
          <div className={cx(READOUT, "flex flex-wrap justify-between gap-2 p-2.5 text-xs")}>
            <div>
              <span className="text-ink-faint">Fee: </span>
              <span className="font-mono font-bold text-danger">{fee.toLocaleString("en-US")} ₡</span>
            </div>
            <div>
              <span className="text-ink-faint">You receive: </span>
              <span className="font-mono font-bold text-warning">{(amount - fee).toLocaleString("en-US")} ₡</span>
            </div>
          </div>
        )}
        <CtaButton hue="warning" onClick={() => api("withdraw")} disabled={loading || amount > bank || amount < 1}>
          ⬆️ Withdraw {amount.toLocaleString("en-US")} ₡
        </CtaButton>
      </SubPanel>

      <ExchangeBlock {...props} />

      <div className={cx(READOUT, "flex items-center gap-3 p-3")}>
        <span className="text-xl">🏛️</span>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold uppercase tracking-[0.15em] text-ink-faint">Bureau Bank Treasury</div>
          <div className="text-[11px] text-ink-muted">Accumulated from all pilot withdrawal fees</div>
        </div>
        <div className="font-mono text-lg font-black text-warning">{bankTreasury.toLocaleString("en-US")} ₡</div>
      </div>
    </>
  );
}
