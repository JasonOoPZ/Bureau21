import { claimYield, elapsedDays, maturityPayout } from "@/lib/interest";
import { ActionButton } from "@/components/ui/action-button";
import { cx } from "@/components/ui/cx";
import { HUE, type BankAction, type WealthInvestmentData } from "./bank-shared";

interface WealthPositionCardProps {
  inv: WealthInvestmentData;
  nowMs: number;
  loading: boolean;
  wealthApi: BankAction;
}

const SMALL_CTA = "flex-1 min-h-[44px] text-[11px] normal-case tracking-normal";

/** One open wealth position with its progress, pending yield and actions. */
export function WealthPositionCard({ inv, nowMs, loading, wealthApi }: WealthPositionCardProps) {
  const matures = new Date(inv.maturesAt);
  const created = new Date(inv.createdAt);
  const lastClaimed = new Date(inv.lastClaimedAt);
  const isMatured = matures.getTime() <= nowMs;
  const position = { principal: inv.amount, ratePct: inv.rate, termDays: inv.days, createdAt: created, lastClaimedAt: lastClaimed };
  const nowDate = new Date(nowMs);
  const { days: claimableDays, amount: pendingYield } = claimYield(position, nowDate);
  const totalDaysPassed = elapsedDays(created, nowDate, inv.days);
  const dailyRate = inv.rate / inv.days;
  const { remainingYield } = maturityPayout(position);
  const totalYield = Math.floor(inv.amount * inv.rate / 100);
  const progressPct = Math.min(100, Math.floor((totalDaysPassed / inv.days) * 100));
  const penalty = Math.floor(inv.amount * 0.15);

  return (
    <div
      className={cx(
        "space-y-2 rounded-control border p-3",
        isMatured
          ? "border-warning/60 bg-warning/10 motion-safe:animate-pulse"
          : cx(HUE.yellow.border, "bg-surface-sunken/60"),
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className={cx("text-xs font-bold", HUE.yellow.text)}>{inv.name}</div>
          <div className="text-[11px] text-ink-faint">
            {inv.amount.toLocaleString("en-US")} SVN · {inv.rate}% / {inv.days}d · {dailyRate.toFixed(3)}%/day
          </div>
        </div>
        <div className={cx("shrink-0 text-[11px] font-bold uppercase tracking-wide", isMatured ? "text-warning" : "text-success")}>
          {isMatured ? "🎉 Matured" : `⏳ ${inv.days - totalDaysPassed}d left`}
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken ring-1 ring-inset ring-edge">
        <div
          className={cx("h-full rounded-full motion-safe:transition-all", isMatured ? "bg-warning" : HUE.yellow.bar)}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
        <span className="text-ink-faint">Total yield: <span className="font-mono font-bold text-success">+{totalYield.toLocaleString("en-US")} SVN</span></span>
        {pendingYield > 0 && !isMatured && (
          <span className="font-mono font-bold text-accent">+{pendingYield.toLocaleString("en-US")} SVN pending</span>
        )}
      </div>

      <div className="flex gap-2">
        {!isMatured && (
          <ActionButton
            variant="primary"
            size="sm"
            className={cx(SMALL_CTA, HUE.accent.cta)}
            onClick={() => wealthApi("claim_yield", { investmentId: inv.id })}
            disabled={loading || claimableDays < 1}
          >
            💰 Claim {pendingYield > 0 ? `${pendingYield.toLocaleString("en-US")} SVN` : "Yield"}
          </ActionButton>
        )}
        {!isMatured && (
          <ActionButton
            variant="danger"
            size="sm"
            className="text-[11px] normal-case tracking-normal"
            onClick={() => { if (confirm(`Early withdrawal from ${inv.name}?\n\nYou'll receive ${(inv.amount - penalty).toLocaleString("en-US")} SVN back.\n15% penalty: −${penalty.toLocaleString("en-US")} SVN`)) wealthApi("early_withdraw", { investmentId: inv.id }); }}
            disabled={loading}
          >
            ⚠️ Withdraw
          </ActionButton>
        )}
        {isMatured && (
          <ActionButton
            variant="primary"
            size="sm"
            className={cx(SMALL_CTA, HUE.warning.cta)}
            onClick={() => wealthApi("collect_investment", { investmentId: inv.id })}
            disabled={loading}
          >
            🎉 Collect {(inv.amount + remainingYield).toLocaleString("en-US")} SVN
          </ActionButton>
        )}
      </div>
    </div>
  );
}
