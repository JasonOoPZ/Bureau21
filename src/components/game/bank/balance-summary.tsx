import type { ReactNode } from "react";
import { formatGameDate } from "@/components/format";
import { ActionButton } from "@/components/ui/action-button";
import { Panel, type PanelVariant } from "@/components/ui/panel";
import { cx } from "@/components/ui/cx";
import { HUE, LABEL, type BankAction, type BankHue } from "./bank-shared";

interface BalanceCardProps {
  label: string;
  value: number;
  unit: string;
  hue: BankHue;
  variant: PanelVariant;
  icon: ReactNode;
}

function BalanceCard({ label, value, unit, hue, variant, icon }: BalanceCardProps) {
  return (
    <Panel
      as="div"
      variant={variant}
      padding="none"
      className={cx("relative min-w-0 overflow-hidden p-3 sm:p-4", variant === "default" && HUE[hue].border)}
    >
      <div aria-hidden="true" className={cx("absolute -bottom-2 -right-2 h-16 w-16 opacity-20", HUE[hue].text)}>
        {icon}
      </div>
      <div className={cx("text-[11px] font-semibold uppercase tracking-[0.16em]", HUE[hue].text)}>{label}</div>
      <div className={cx("mt-1 truncate font-mono text-lg font-black tabular-nums sm:text-2xl", HUE[hue].text)}>
        {value.toLocaleString("en-US")}
      </div>
      <div className="mt-0.5 text-[11px] text-ink-faint">{unit}</div>
    </Panel>
  );
}

const COIN_ICON = (
  <svg className="h-16 w-16" viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M14.5 9.5A3 3 0 0012 8.5c-1.7 0-3 1.3-3 3s1.3 3 3 3a3 3 0 002.5-1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M12 6.5v1M12 16.5v1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);

const SHIELD_ICON = (
  <svg className="h-16 w-16" viewBox="0 0 24 24" fill="none">
    <path d="M12 2L3 7v6c0 5.5 3.8 10.7 9 12 5.2-1.3 9-6.5 9-12V7l-9-5z" stroke="currentColor" strokeWidth="1.5"/>
    <rect x="10" y="10" width="4" height="5" rx="1" stroke="currentColor" strokeWidth="1.2"/>
    <circle cx="12" cy="12" r="0.8" fill="currentColor"/>
  </svg>
);

const STAR_ICON = (
  <svg className="h-16 w-16" viewBox="0 0 24 24" fill="none">
    <path d="M12 2l2.5 6.5H22l-6 4.5 2.5 7L12 16l-6.5 4 2.5-7-6-4.5h7.5L12 2z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
  </svg>
);

/** On hand / In vault / Sovereigns balance cards. */
export function BalanceCards({ credits, bank, tokens }: { credits: number; bank: number; tokens: number }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      <BalanceCard label="On Hand" value={credits} unit="₡ credits" hue="warning" variant="warning" icon={COIN_ICON} />
      <BalanceCard label="In Vault" value={bank} unit="₡ secured" hue="accent" variant="accent" icon={SHIELD_ICON} />
      <BalanceCard label="Sovereigns" value={tokens} unit="SVN" hue="violet" variant="default" icon={STAR_ICON} />
    </div>
  );
}

interface StatusBannersProps {
  loanAmount: number;
  bondAmount: number;
  bondRate: number;
  bondMature: boolean;
  bondMatures: Date | null;
  loading: boolean;
  api: BankAction;
}

/** Outstanding-debt and active-bond banners above the tabs. */
export function StatusBanners({ loanAmount, bondAmount, bondRate, bondMature, bondMatures, loading, api }: StatusBannersProps) {
  return (
    <>
      {loanAmount > 0 && (
        <Panel as="div" variant="danger" padding="none" className="flex items-center gap-2 px-4 py-2.5">
          <span className="text-lg">⚠️</span>
          <div>
            <div className={cx(LABEL, "text-danger")}>Outstanding Debt</div>
            <div className="text-sm font-bold text-danger">{loanAmount.toLocaleString("en-US")} ₡</div>
          </div>
        </Panel>
      )}
      {bondAmount > 0 && (
        <Panel
          as="div"
          variant="success"
          padding="none"
          glow={bondMature}
          className={cx("flex flex-wrap items-center gap-2 px-4 py-2.5", bondMature && "motion-safe:animate-pulse")}
        >
          <span className="text-lg">{bondMature ? "🎉" : "📈"}</span>
          <div className="min-w-0 flex-1">
            <div className={cx(LABEL, "text-success")}>
              {bondMature ? "Bond Matured!" : "Active Investment"}
            </div>
            <div className="text-sm font-bold text-success">
              {bondAmount.toLocaleString("en-US")} ₡ at {bondRate}%
              {!bondMature && bondMatures && (
                <span className="ml-2 text-xs font-normal text-ink-faint">matures {formatGameDate(bondMatures)}</span>
              )}
            </div>
          </div>
          {bondMature && (
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => api("collect_bond")}
              disabled={loading}
              className={cx("whitespace-nowrap normal-case tracking-normal", HUE.success.cta)}
            >
              Collect {Math.floor(bondAmount * (1 + bondRate / 100)).toLocaleString("en-US")} ₡
            </ActionButton>
          )}
        </Panel>
      )}
    </>
  );
}
