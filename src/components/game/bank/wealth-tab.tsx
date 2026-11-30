import { cx } from "@/components/ui/cx";
import { WealthGraphic } from "./bank-graphics";
import {
  AmountInput,
  CtaButton,
  HUE,
  LABEL,
  QuickChip,
  READOUT,
  SectionIntro,
  WEALTH_OPTIONS,
  WEALTH_QUICK_AMOUNTS,
  compactAmount,
  type BankAction,
  type WealthInvestmentData,
} from "./bank-shared";
import { WealthExchange } from "./wealth-exchange";
import { WealthPositionCard } from "./wealth-position-card";

interface WealthTabProps {
  credits: number;
  tokens: number;
  amount: number;
  setAmount: (value: number) => void;
  buyRate: number;
  sellRate: number;
  hasLimitlessCard: boolean;
  investments: WealthInvestmentData[];
  wealthDays: number;
  setWealthDays: (days: number) => void;
  wealthAmount: number;
  setWealthAmount: (value: number) => void;
  nowMs: number;
  loading: boolean;
  api: BankAction;
  wealthApi: BankAction;
}

function PortfolioSummary({ investments }: { investments: WealthInvestmentData[] }) {
  const tile = cx("rounded-control border bg-surface-sunken/60 p-2.5 text-center", HUE.yellow.border);
  return (
    <div className="grid grid-cols-3 gap-2">
      <div className={tile}>
        <div className="text-[11px] uppercase tracking-wider text-ink-faint">Active Positions</div>
        <div className={cx("font-mono text-lg font-black", HUE.yellow.text)}>{investments.length}/5</div>
      </div>
      <div className={tile}>
        <div className="text-[11px] uppercase tracking-wider text-ink-faint">Total Invested</div>
        <div className="font-mono text-lg font-black text-warning">
          {investments.reduce((s, i) => s + i.amount, 0).toLocaleString("en-US")} <span className="text-[11px] text-ink-faint">SVN</span>
        </div>
      </div>
      <div className={tile}>
        <div className="text-[11px] uppercase tracking-wider text-ink-faint">Total Return</div>
        <div className="font-mono text-lg font-black text-success">
          +{investments.reduce((s, i) => s + Math.floor(i.amount * i.rate / 100), 0).toLocaleString("en-US")} <span className="text-[11px] text-ink-faint">SVN</span>
        </div>
      </div>
    </div>
  );
}

type NewPositionProps = Pick<
  WealthTabProps,
  "tokens" | "hasLimitlessCard" | "investments" | "wealthDays" | "setWealthDays" | "wealthAmount" | "setWealthAmount" | "loading" | "wealthApi"
>;

function NewPosition({ tokens, hasLimitlessCard, investments, wealthDays, setWealthDays, wealthAmount, setWealthAmount, loading, wealthApi }: NewPositionProps) {
  const selected = WEALTH_OPTIONS.find((w) => w.days === wealthDays) ?? WEALTH_OPTIONS[2];
  return (
    <div className="space-y-3">
      <div className={cx(LABEL, HUE.yellow.text)}>Open New Position</div>

      <div className="flex items-start gap-3 rounded-control border border-warning/50 bg-warning/10 px-4 py-3">
        <span className="mt-0.5 text-xl leading-none">⚠️</span>
        <div>
          <div className="text-xs font-bold uppercase tracking-wide text-warning">One Position Per Type</div>
          <div className="mt-0.5 text-[12px] text-ink-muted">
            Only <span className="font-bold text-ink">1 investment per tier</span> is allowed. Duplicates are blocked.
            Greyed-out tiers are already active in your portfolio. Yield accrues once every <span className="font-bold text-accent">24 hours</span> from when you invest.
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {WEALTH_OPTIONS.map((w) => {
          const alreadyOwned = investments.some((inv) => inv.days === w.days);
          const isSelected = !alreadyOwned && wealthDays === w.days;
          let stateClass = "border-edge bg-surface-sunken/60 hover:border-edge-strong";
          if (alreadyOwned) stateClass = "cursor-not-allowed border-edge bg-surface-sunken/40 opacity-40";
          else if (isSelected) stateClass = HUE.yellow.selected;
          return (
            <button
              key={w.days}
              type="button"
              aria-pressed={isSelected}
              onClick={() => !alreadyOwned && setWealthDays(w.days)}
              disabled={alreadyOwned}
              className={cx("rounded-control border p-2.5 text-center transition-colors", stateClass)}
            >
              <div className={cx("font-mono text-lg font-black", isSelected ? HUE.yellow.text : "text-ink-muted")}>{w.rate}%</div>
              <div className="text-[11px] text-ink-muted">{alreadyOwned ? "Active" : w.label}</div>
              <div className="font-mono text-[11px] text-ink-faint">{(w.rate / w.days).toFixed(3)}%/day</div>
              <div className={cx("mt-0.5 text-[10px] font-bold uppercase leading-tight tracking-wider", isSelected ? HUE.yellow.text : "text-ink-faint")}>{w.tag}</div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {WEALTH_QUICK_AMOUNTS.filter((q) => q <= tokens).map((q) => (
          <QuickChip key={q} hue="yellow" active={wealthAmount === q} onClick={() => setWealthAmount(q)}>
            {compactAmount(q)}
          </QuickChip>
        ))}
      </div>
      <AmountInput
        label="Investment amount"
        value={wealthAmount}
        onValue={setWealthAmount}
        min={500}
        max={hasLimitlessCard ? undefined : 3000000}
      />

      <div className={cx(READOUT, "grid grid-cols-3 gap-2 p-3 text-center")}>
        <div>
          <div className="text-[11px] text-ink-faint">Daily Yield</div>
          <div className={cx("font-mono text-sm font-black", HUE.yellow.text)}>
            +{Math.floor(wealthAmount * selected.rate / selected.days / 100).toLocaleString("en-US")} SVN
          </div>
        </div>
        <div>
          <div className="text-[11px] text-ink-faint">Total Return</div>
          <div className="font-mono text-sm font-black text-success">
            +{Math.floor(wealthAmount * selected.rate / 100).toLocaleString("en-US")} SVN
          </div>
        </div>
        <div>
          <div className="text-[11px] text-ink-faint">Payout</div>
          <div className="font-mono text-sm font-bold text-ink">
            {Math.floor(wealthAmount * (1 + selected.rate / 100)).toLocaleString("en-US")} SVN
          </div>
        </div>
      </div>

      <CtaButton
        hue="yellow"
        onClick={() => wealthApi("buy_investment", { investmentDays: wealthDays })}
        disabled={loading || wealthAmount > tokens || wealthAmount < 500 || (!hasLimitlessCard && wealthAmount > 3000000) || investments.some((inv) => inv.days === wealthDays)}
      >
        👑 Invest {wealthAmount.toLocaleString("en-US")} SVN in {selected.tag}
        <span className="block text-[11px] font-normal opacity-80">
          {selected.rate}% over {selected.days} days · Guaranteed return · Claim daily
        </span>
      </CtaButton>
      <p className="text-center text-[11px] text-ink-faint">
        Min 500 SVN · {hasLimitlessCard ? "No max limit" : "Max 3,000,000 SVN per issuance"} · 1 per type · Up to 5 concurrent · Funds from Sovereign balance
      </p>
    </div>
  );
}

/** Wealth tab (Centurion Venture Card holders): SVN desk, portfolio and positions. */
export function WealthTab(props: WealthTabProps) {
  const { investments, hasLimitlessCard, nowMs, loading, wealthApi } = props;
  return (
    <>
      <SectionIntro graphic={<WealthGraphic />} title="Wealth Management" hue="yellow">
        <p className="text-[12px] text-ink-muted">Private UHNWI investment desk · Sovereign-denominated · Up to 5 concurrent positions.</p>
      </SectionIntro>

      <div className={cx("mb-2 rounded-control border p-3", HUE.yellow.tint, HUE.yellow.border)}>
        <div className="mb-1 flex items-center gap-2">
          <span className="text-sm">💳</span>
          <span className={cx(LABEL, HUE.yellow.text)}>Centurion Venture Card Holder</span>
        </div>
        <p className="text-[11px] text-ink-muted">Exclusive access to Bureau Bank&apos;s private wealth desk. Investments denominated in Sovereigns — guaranteed returns backed by Bureau reserves.</p>
      </div>

      {hasLimitlessCard && (
        <div className={cx("flex items-center gap-3 rounded-control border-2 p-3", HUE.blue.tint, HUE.blue.border)}>
          <span className="text-lg">♾️</span>
          <div>
            <div className={cx(LABEL, HUE.blue.text)}>Nexus Limitless Yield</div>
            <div className="text-[11px] text-ink-muted">Maximum SVN per position cap waived — invest without limits.</div>
          </div>
        </div>
      )}

      <WealthExchange {...props} />
      <PortfolioSummary investments={investments} />

      {investments.length > 0 && (
        <div className="space-y-2">
          <div className={cx(LABEL, HUE.yellow.text)}>Active Investments</div>
          {investments.map((inv) => (
            <WealthPositionCard key={inv.id} inv={inv} nowMs={nowMs} loading={loading} wealthApi={wealthApi} />
          ))}
        </div>
      )}

      {investments.length < 5 && <NewPosition {...props} />}

      {investments.length >= 5 && (
        <div className="rounded-control border border-danger/40 bg-danger/10 p-3 text-center">
          <div className="text-xs font-bold text-danger">Maximum 5 active positions reached</div>
          <div className="mt-1 text-[11px] text-ink-faint">Collect a matured investment to open a new position.</div>
        </div>
      )}
    </>
  );
}
