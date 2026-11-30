"use client";

interface Props {
  report: {
    elapsedHours: number;
    autoHarvests: number;
    autoReplants: number;
    wagesDeducted: number;
    firedStaff: string[];
    eventsOccurred: string[];
    rpEarned: number;
    cropsSummary: Record<string, number>;
    creditsDelta: number;
  };
  onClose: () => void;
}

export function WelcomeBackModal({ report, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-backdrop/80" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm rounded-panel border border-success/40 bg-surface-sunken p-6 shadow-2xl shadow-emerald-900/20">
        <h2 className="text-center text-sm font-bold text-success font-[family-name:var(--font-orbitron)]">
          Welcome Back, Pilot
        </h2>
        <p className="mt-1 text-center text-[10px] text-ink-faint">
          You were away for {report.elapsedHours.toFixed(1)} hours.
        </p>

        <div className="mt-4 space-y-2">
          {report.autoHarvests > 0 && (
            <Row icon="🌾" label="Auto-harvested" value={`${report.autoHarvests} crops`} color="text-success" />
          )}
          {report.autoReplants > 0 && (
            <Row icon="🌱" label="Auto-replanted" value={`${report.autoReplants} plots`} color="text-accent" />
          )}
          {report.rpEarned > 0 && (
            <Row icon="🔬" label="Research earned" value={`+${report.rpEarned} RP`} color="text-purple-400" />
          )}
          {report.wagesDeducted > 0 && (
            <Row icon="💰" label="Wages paid" value={`-${report.wagesDeducted.toLocaleString("en-US")} cr`} color="text-danger" />
          )}
          {report.eventsOccurred.length > 0 && (
            <Row icon="⚡" label="Events occurred" value={`${report.eventsOccurred.length}`} color="text-warning" />
          )}
          {report.firedStaff.length > 0 && (
            <Row icon="👤" label="Staff auto-fired" value={report.firedStaff.join(", ")} color="text-danger" />
          )}
        </div>

        <button
          onClick={onClose}
          className="mt-5 w-full rounded-control bg-emerald-700 py-2 text-[11px] font-bold text-white hover:bg-emerald-600 transition-colors"
          aria-label="Dismiss welcome back"
        >
          Continue
        </button>
      </div>
    </div>
  );
}

function Row({ icon, label, value, color }: { icon: string; label: string; value: string; color: string }) {
  return (
    <div className="flex items-center justify-between ui-tile px-3 py-2">
      <span className="text-[10px] text-ink-muted">
        <span className="mr-1.5">{icon}</span>{label}
      </span>
      <span className={`text-[10px] font-mono font-semibold ${color}`}>{value}</span>
    </div>
  );
}
