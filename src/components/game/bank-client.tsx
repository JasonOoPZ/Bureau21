"use client";

import { claimYield } from "@/lib/interest";
import { useState, useEffect } from "react";
import { useNow } from "@/components/use-now";
import { Panel, type PanelVariant } from "@/components/ui/panel";
import { cx } from "@/components/ui/cx";
import { BalanceCards, StatusBanners } from "./bank/balance-summary";
import { BondTab } from "./bank/bond-tab";
import { HUE, type BankHue, type Tab, type WealthInvestmentData } from "./bank/bank-shared";
import { LoanTab } from "./bank/loan-tab";
import { TransferTab } from "./bank/transfer-tab";
import { VaultTab } from "./bank/vault-tab";
import { WealthTab } from "./bank/wealth-tab";

interface Props {
  initialCredits: number;
  initialCreditsBank: number;
  initialTokens: number;
  initialLoanAmount: number;
  initialLoanCreatedAt: string | null;
  initialBondAmount: number;
  initialBondRate: number;
  initialBondDays: number;
  initialBondMaturesAt: string | null;
  initialBondCreatedAt: string | null;
  initialBondLastClaimedAt: string | null;
  buyRate: number;
  sellRate: number;
  initialBankTreasury: number;
  hasVentureCard: boolean;
  hasLimitlessCard: boolean;
  initialWealthInvestments: WealthInvestmentData[];
  /** Server render time (epoch ms), so the first client render matches the server. */
  serverNow: number;
}

interface TabDef {
  key: Tab;
  label: string;
  icon: string;
  hue: BankHue;
  /** Panel variant for the tab body; decorative hues add their own border and wash. */
  variant: PanelVariant;
}

const BASE_TABS: TabDef[] = [
  { key: "vault",    label: "Vault",    icon: "🔒", hue: "accent",  variant: "accent" },
  { key: "transfer", label: "Transfer", icon: "⚡", hue: "purple",  variant: "default" },
  { key: "loan",     label: "Loans",    icon: "💳", hue: "orange",  variant: "default" },
  { key: "bond",     label: "Bonds",    icon: "📊", hue: "success", variant: "success" },
];
const WEALTH_TAB: TabDef = { key: "wealth", label: "Wealth", icon: "👑", hue: "yellow", variant: "warning" };

export function BankClient({
  initialCredits, initialCreditsBank, initialTokens,
  initialLoanAmount,
  initialBondAmount, initialBondRate, initialBondDays,
  initialBondMaturesAt, initialBondCreatedAt, initialBondLastClaimedAt,
  buyRate, sellRate, initialBankTreasury, hasVentureCard, hasLimitlessCard: initialHasLimitlessCard,
  initialWealthInvestments,
  serverNow,
}: Props) {
  const [tab, setTab] = useState<Tab>("vault");
  const nowMs = useNow(serverNow);
  const [credits, setCredits] = useState(initialCredits);
  const [bank, setBank] = useState(initialCreditsBank);
  const [tokens, setTokens] = useState(initialTokens);
  const [loanAmount, setLoanAmount] = useState(initialLoanAmount);
  const [bondAmount, setBondAmount] = useState(initialBondAmount);
  const [bondRate, setBondRateState] = useState(initialBondRate);
  const [activeBondDays, setActiveBondDays] = useState(initialBondDays);
  const [bondMaturesAt, setBondMaturesAt] = useState(initialBondMaturesAt);
  const [bondCreatedAt, setBondCreatedAt] = useState(initialBondCreatedAt);
  const [bondLastClaimedAt, setBondLastClaimedAt] = useState(initialBondLastClaimedAt);
  const [amount, setAmount] = useState(100);
  const [transferTo, setTransferTo] = useState("");
  const [bondDays, setBondDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [bankTreasury, setBankTreasury] = useState(initialBankTreasury);
  const [wealthInvestments, setWealthInvestments] = useState<WealthInvestmentData[]>(initialWealthInvestments);
  const [wealthDays, setWealthDays] = useState(30);
  const [wealthAmount, setWealthAmount] = useState(500);
  const [hasLimitlessCard, setHasLimitlessCard] = useState(initialHasLimitlessCard);

  // Verify limitless card status on mount (in case SSR prop was stale)
  useEffect(() => {
    fetch("/api/game/wealth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "check_status" }),
    })
      .then((r) => r.json())
      .then((d) => { if (typeof d.hasLimitlessCard === "boolean") setHasLimitlessCard(d.hasLimitlessCard); })
      .catch(() => {});
  }, []);

  const api = async (action: string, extra: Record<string, unknown> = {}) => {
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/game/bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, amount, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) { setMsg({ text: data.error, ok: false }); return null; }
      setMsg({ text: data.message, ok: true });
      if (data.credits != null) setCredits(data.credits);
      if (data.creditsBank != null) setBank(data.creditsBank);
      if (data.tokens != null) setTokens(data.tokens);
      if (data.loanAmount != null) setLoanAmount(data.loanAmount);
      if (data.bondAmount != null) setBondAmount(data.bondAmount);
      if (data.bondRate != null) setBondRateState(data.bondRate);
      if (data.bondDays != null) setActiveBondDays(data.bondDays);
      if (data.bondMaturesAt !== undefined) setBondMaturesAt(data.bondMaturesAt);
      if (data.bondCreatedAt !== undefined) setBondCreatedAt(data.bondCreatedAt);
      if (data.bondLastClaimedAt !== undefined) setBondLastClaimedAt(data.bondLastClaimedAt);
      if (data.fee != null) setBankTreasury((prev) => prev + data.fee);
      return data;
    } catch {
      setMsg({ text: "Connection error.", ok: false });
      return null;
    } finally {
      setLoading(false);
    }
  };

  const wealthApi = async (action: string, extra: Record<string, unknown> = {}) => {
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/game/wealth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, amount: wealthAmount, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) { setMsg({ text: data.error, ok: false }); return null; }
      setMsg({ text: data.message, ok: true });
      if (data.credits != null) setCredits(data.credits);
      if (data.creditsBank != null) setBank(data.creditsBank);
      if (data.tokens != null) setTokens(data.tokens);
      if (data.investments) setWealthInvestments(data.investments);
      if (typeof data.hasLimitlessCard === "boolean") setHasLimitlessCard(data.hasLimitlessCard);
      return data;
    } catch {
      setMsg({ text: "Connection error.", ok: false });
      return null;
    } finally {
      setLoading(false);
    }
  };

  const tabDefs: TabDef[] = hasVentureCard ? [...BASE_TABS, WEALTH_TAB] : BASE_TABS;

  const bondMatures = bondMaturesAt ? new Date(bondMaturesAt) : null;
  const bondMature = bondMatures ? bondMatures.getTime() <= nowMs : false;

  // Calculate accrued yield for active bond
  const bondCreatedDate = bondCreatedAt ? new Date(bondCreatedAt) : null;
  const bondLastClaimedDate = bondLastClaimedAt ? new Date(bondLastClaimedAt) : null;
  let accruedYield = 0;
  let accruedDays = 0;
  if (bondAmount > 0 && activeBondDays > 0 && bondCreatedDate && bondLastClaimedDate) {
    // Same rule the server pays by (src/lib/interest.ts), so the UI never offers a claim early.
    // nowMs comes from useNow(serverNow), so render stays hydration-safe.
    const claim = claimYield(
      { principal: bondAmount, ratePct: bondRate, termDays: activeBondDays, createdAt: bondCreatedDate, lastClaimedAt: bondLastClaimedDate },
      new Date(nowMs)
    );
    accruedDays = claim.days;
    accruedYield = claim.amount;
  }

  const activeTab = tabDefs.find((t) => t.key === tab)!;

  return (
    <div className="space-y-4">
      <BalanceCards credits={credits} bank={bank} tokens={tokens} />

      <StatusBanners
        loanAmount={loanAmount}
        bondAmount={bondAmount}
        bondRate={bondRate}
        bondMature={bondMature}
        bondMatures={bondMatures}
        loading={loading}
        api={api}
      />

      {/* ── Tab Navigation ─────────────────────────────────────────── */}
      <div className={`grid gap-1.5 ${tabDefs.length === 5 ? "grid-cols-5" : "grid-cols-4"}`}>
        {tabDefs.map((t) => {
          const isActive = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={isActive}
              onClick={() => { setTab(t.key); setMsg(null); }}
              className={cx(
                "relative min-h-[44px] overflow-hidden rounded-control border px-1 py-3 text-center transition-colors duration-200",
                isActive ? HUE[t.hue].selected : "border-edge bg-surface-sunken/60 hover:border-edge-strong",
              )}
            >
              <div aria-hidden="true" className="mb-0.5 text-xl">{t.icon}</div>
              <div className={cx(
                "text-[11px] font-bold uppercase sm:tracking-wider",
                isActive ? "text-ink" : "text-ink-faint",
              )}>{t.label}</div>
              {isActive && <div aria-hidden="true" className={cx("bank-glow-line absolute bottom-0 left-1/4 right-1/4 h-0.5 rounded-full", HUE[t.hue].bar)} />}
            </button>
          );
        })}
      </div>

      {/* Messages */}
      {msg && (
        <Panel
          as="div"
          role="status"
          variant={msg.ok ? "success" : "danger"}
          padding="none"
          className={cx("flex items-center gap-2 px-4 py-2.5 text-xs", msg.ok ? "text-success" : "text-danger")}
        >
          <span aria-hidden="true">{msg.ok ? "✅" : "❌"}</span>
          {msg.text}
        </Panel>
      )}

      {/* ── Tab Content ────────────────────────────────────────────── */}
      <Panel
        as="div"
        variant={activeTab.variant}
        padding="lg"
        className={cx("space-y-4", activeTab.variant === "default" && HUE[activeTab.hue].border)}
      >
        {tab === "vault" && (
          <VaultTab
            credits={credits} bank={bank} tokens={tokens}
            amount={amount} setAmount={setAmount}
            buyRate={buyRate} sellRate={sellRate}
            bankTreasury={bankTreasury} loading={loading} api={api}
          />
        )}
        {tab === "transfer" && (
          <TransferTab
            credits={credits} amount={amount} setAmount={setAmount}
            transferTo={transferTo} setTransferTo={setTransferTo}
            loading={loading} api={api}
          />
        )}
        {tab === "loan" && (
          <LoanTab
            credits={credits} bank={bank} loanAmount={loanAmount}
            amount={amount} setAmount={setAmount} loading={loading} api={api}
          />
        )}
        {tab === "bond" && (
          <BondTab
            bank={bank}
            bond={{ amount: bondAmount, rate: bondRate, days: activeBondDays, matures: bondMatures, mature: bondMature, accruedYield, accruedDays }}
            amount={amount} setAmount={setAmount}
            bondDays={bondDays} setBondDays={setBondDays}
            loading={loading} api={api}
          />
        )}
        {tab === "wealth" && (
          <WealthTab
            credits={credits} tokens={tokens}
            amount={amount} setAmount={setAmount}
            buyRate={buyRate} sellRate={sellRate}
            hasLimitlessCard={hasLimitlessCard}
            investments={wealthInvestments}
            wealthDays={wealthDays} setWealthDays={setWealthDays}
            wealthAmount={wealthAmount} setWealthAmount={setWealthAmount}
            nowMs={nowMs} loading={loading} api={api} wealthApi={wealthApi}
          />
        )}
      </Panel>
    </div>
  );
}
