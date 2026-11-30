import { formatGameDate } from "@/components/format";
import { ActionButton } from "@/components/ui/action-button";
import { StatTile } from "@/components/ui/stat-tile";
import { cx } from "@/components/ui/cx";
import { BondGraphic } from "./bank-graphics";
import {
  AmountInput,
  BOND_OPTIONS,
  CtaButton,
  HUE,
  LABEL,
  QUICK_AMOUNTS,
  QuickChip,
  READOUT,
  SectionIntro,
  SubPanel,
  type BankAction,
} from "./bank-shared";

export interface ActiveBond {
  amount: number;
  rate: number;
  days: number;
  matures: Date | null;
  mature: boolean;
  accruedYield: number;
  accruedDays: number;
}

interface BondTabProps {
  bank: number;
  bond: ActiveBond;
  amount: number;
  setAmount: (value: number) => void;
  bondDays: number;
  setBondDays: (days: number) => void;
  loading: boolean;
  api: BankAction;
}

function ActiveBondView({ bond, loading, api }: { bond: ActiveBond; loading: boolean; api: BankAction }) {
  const { amount, rate, days, matures, mature, accruedYield, accruedDays } = bond;
  const penalty = Math.floor(amount * 0.15);
  return (
    <div className="space-y-3">
      <SubPanel hue="success" className="space-y-3 p-4">
        <div className="text-center">
          <div className={cx(LABEL, "text-success")}>Active Bond</div>
          <div className="font-mono text-2xl font-black text-success">{amount.toLocaleString("en-US")} ₡</div>
          <div className="mt-1 text-xs text-ink-muted">
            {rate}% over {days} days · {(rate / days).toFixed(4)}%/day
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center">
          <StatTile label="Status" value={mature ? "🎉 Matured" : "⏳ Active"} tone={mature ? "warning" : "success"} />
          <StatTile label="Matures" value={matures ? formatGameDate(matures) : "—"} />
          <StatTile label="Total Yield" tone="success" valueClassName="font-mono"
            value={`+${Math.floor(amount * rate / 100).toLocaleString("en-US")} ₡`} />
          <StatTile label="Daily Yield" tone="success" valueClassName="font-mono"
            value={`+${Math.floor(amount * (rate / days) / 100).toLocaleString("en-US")} ₡`} />
        </div>
      </SubPanel>

      {!mature && (
        <SubPanel hue="accent" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className={cx(LABEL, "text-accent")}>Accrued Yield</div>
              <div className="text-[11px] text-ink-muted">{accruedDays} day{accruedDays !== 1 ? "s" : ""} unclaimed</div>
            </div>
            <div className="font-mono text-xl font-black text-accent">
              {accruedYield > 0 ? `+${accruedYield.toLocaleString("en-US")} ₡` : "0 ₡"}
            </div>
          </div>
          <div className="flex gap-2">
            <CtaButton hue="accent" className="flex-1" onClick={() => api("claim_yield")} disabled={loading || accruedDays < 1}>
              💰 Claim {accruedYield > 0 ? `${accruedYield.toLocaleString("en-US")} ₡` : "Yield"}
            </CtaButton>
            <ActionButton
              variant="danger"
              size="sm"
              className="normal-case tracking-normal"
              onClick={() => { if (confirm(`Early bond withdrawal?\n\nYou'll receive ${(amount - penalty).toLocaleString("en-US")} ₡ back.\n15% penalty: −${penalty.toLocaleString("en-US")} ₡\n\nAll unclaimed yield is forfeited.`)) api("early_withdraw_bond"); }}
              disabled={loading}
            >
              ⚠️ Withdraw
            </ActionButton>
          </div>
          <p className="text-center text-[11px] text-ink-faint">Yield accrues daily. Early withdrawal: 15% penalty on principal.</p>
        </SubPanel>
      )}

      {mature && (
        <SubPanel hue="warning" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className={cx(LABEL, "text-warning")}>Bond Matured</div>
              <div className="text-[11px] text-ink-muted">Collect principal + unclaimed yield</div>
            </div>
            <div className="font-mono text-xl font-black text-warning">
              {(amount + accruedYield).toLocaleString("en-US")} ₡
            </div>
          </div>
          <CtaButton hue="warning" onClick={() => api("collect_bond")} disabled={loading}>
            🎉 Collect Bond Payout
          </CtaButton>
        </SubPanel>
      )}
    </div>
  );
}

/** Bonds tab: the active bond, or the rate cards to open one. */
export function BondTab({ bank, bond, amount, setAmount, bondDays, setBondDays, loading, api }: BondTabProps) {
  const selected = BOND_OPTIONS.find((b) => b.days === bondDays) ?? BOND_OPTIONS[2];
  return (
    <>
      <SectionIntro graphic={<BondGraphic />} title="Investment Bonds" hue="success">
        <p className="mt-1 text-[12px] text-ink-muted">Lock credits for daily yield. Claim anytime. 1 active bond per pilot.</p>
      </SectionIntro>

      {bond.amount > 0 ? (
        <ActiveBondView bond={bond} loading={loading} api={api} />
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {BOND_OPTIONS.map((b) => {
              const isSelected = bondDays === b.days;
              return (
                <button
                  key={b.days}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setBondDays(b.days)}
                  className={cx(
                    "rounded-control border p-2.5 text-center transition-colors",
                    isSelected ? HUE.success.selected : "border-edge bg-surface-sunken/60 hover:border-edge-strong",
                  )}
                >
                  <div className={cx("font-mono text-lg font-black", isSelected ? "text-success" : "text-ink-muted")}>{b.rate}%</div>
                  <div className="text-[11px] text-ink-muted">{b.label}</div>
                  <div className="font-mono text-[11px] text-ink-faint">{(b.rate / b.days).toFixed(3)}%/day</div>
                  <div className={cx("mt-0.5 text-[10px] font-bold uppercase tracking-wider", isSelected ? "text-success" : "text-ink-faint")}>{b.tag}</div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_AMOUNTS.filter((q) => q >= 100 && q <= bank).map((q) => (
              <QuickChip key={q} hue="success" active={amount === q} onClick={() => setAmount(q)}>
                {q.toLocaleString("en-US")}
              </QuickChip>
            ))}
            {bank >= 100 && (
              <QuickChip hue="success" tinted onClick={() => setAmount(bank)}>
                ALL IN
              </QuickChip>
            )}
          </div>
          <AmountInput label="Amount" value={amount} onValue={setAmount} min={1} />

          <div className={cx(READOUT, "grid grid-cols-3 gap-2 p-3 text-center")}>
            <div>
              <div className="text-[11px] text-ink-faint">Daily Yield</div>
              <div className="font-mono text-sm font-black text-success">
                +{Math.floor(amount * selected.rate / selected.days / 100).toLocaleString("en-US")} ₡
              </div>
            </div>
            <div>
              <div className="text-[11px] text-ink-faint">Total Return</div>
              <div className="font-mono text-sm font-black text-success">
                +{Math.floor(amount * selected.rate / 100).toLocaleString("en-US")} ₡
              </div>
            </div>
            <div>
              <div className="text-[11px] text-ink-faint">Payout</div>
              <div className="font-mono text-sm font-bold text-ink">
                {Math.floor(amount * (1 + selected.rate / 100)).toLocaleString("en-US")} ₡
              </div>
            </div>
          </div>

          <CtaButton hue="success" onClick={() => api("buy_bond", { bondDays })} disabled={loading || amount > bank || amount < 100}>
            📊 Invest {amount.toLocaleString("en-US")} ₡ for {selected.label}
            <span className="block text-[11px] font-normal opacity-80">{selected.rate}% total · {(selected.rate / selected.days).toFixed(3)}%/day · Claim daily</span>
          </CtaButton>
          <p className="text-center text-[11px] text-ink-faint">Minimum 100 ₡ · Funds from vault · 1 bond per pilot · Claim yield daily</p>
        </div>
      )}
    </>
  );
}
