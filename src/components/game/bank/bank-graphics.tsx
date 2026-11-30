/* Inline SVG illustrations for the bank tabs: painted art with fixed hues, by design. */

/* Large vault door illustration for the vault tab */
export const VaultDoorGraphic = () => (
  <svg viewBox="0 0 120 120" fill="none" className="w-20 h-20 flex-shrink-0">
    <circle cx="60" cy="60" r="56" stroke="url(#vaultGrad)" strokeWidth="3" fill="#0e1a24"/>
    <circle cx="60" cy="60" r="48" stroke="#22d3ee" strokeWidth="1.5" strokeDasharray="6 4" opacity="0.4"/>
    <circle cx="60" cy="60" r="38" stroke="#22d3ee" strokeWidth="1" strokeDasharray="3 6" opacity="0.25"/>
    <circle cx="60" cy="60" r="16" stroke="#22d3ee" strokeWidth="2.5" fill="#164e63" fillOpacity="0.3"/>
    <path d="M60 32V28M60 92V88M32 60H28M92 60H88" stroke="#22d3ee" strokeWidth="2" strokeLinecap="round" opacity="0.6"/>
    <path d="M60 48V72M48 60H72" stroke="#22d3ee" strokeWidth="3" strokeLinecap="round"/>
    <path d="M42 42l-3-3M78 42l3-3M42 78l-3 3M78 78l3 3" stroke="#22d3ee" strokeWidth="1.5" strokeLinecap="round" opacity="0.4"/>
    <defs><linearGradient id="vaultGrad" x1="0" y1="0" x2="120" y2="120"><stop stopColor="#22d3ee" stopOpacity="0.8"/><stop offset="1" stopColor="#0891b2" stopOpacity="0.3"/></linearGradient></defs>
  </svg>
);

/* Transfer arrows graphic */
export const TransferGraphic = () => (
  <svg viewBox="0 0 120 80" fill="none" className="w-20 h-14 flex-shrink-0">
    <path d="M15 28H95" stroke="#a855f7" strokeWidth="2" strokeDasharray="4 3" opacity="0.3"/>
    <path d="M15 52H95" stroke="#a855f7" strokeWidth="2" strokeDasharray="4 3" opacity="0.3"/>
    <path d="M20 28l75 0" stroke="url(#tfGrad1)" strokeWidth="3" strokeLinecap="round"/>
    <path d="M88 20l10 8-10 8" stroke="#c084fc" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="#c084fc" fillOpacity="0.15"/>
    <path d="M100 52l-75 0" stroke="url(#tfGrad2)" strokeWidth="3" strokeLinecap="round"/>
    <path d="M32 44l-10 8 10 8" stroke="#c084fc" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="#c084fc" fillOpacity="0.15"/>
    <circle cx="60" cy="40" r="10" fill="#7c3aed" fillOpacity="0.15" stroke="#a855f7" strokeWidth="1.5"/>
    <text x="60" y="44" textAnchor="middle" fill="#c084fc" fontSize="11" fontWeight="bold">₡</text>
    <defs>
      <linearGradient id="tfGrad1" x1="20" y1="28" x2="95" y2="28"><stop stopColor="#7c3aed" stopOpacity="0.2"/><stop offset="1" stopColor="#c084fc"/></linearGradient>
      <linearGradient id="tfGrad2" x1="100" y1="52" x2="25" y2="52"><stop stopColor="#7c3aed" stopOpacity="0.2"/><stop offset="1" stopColor="#c084fc"/></linearGradient>
    </defs>
  </svg>
);

/* Loan credit card graphic */
export const LoanGraphic = () => (
  <svg viewBox="0 0 120 80" fill="none" className="w-20 h-14 flex-shrink-0">
    <rect x="10" y="10" width="100" height="60" rx="8" fill="url(#loanGrad)" stroke="#f97316" strokeWidth="1.5"/>
    <rect x="10" y="26" width="100" height="10" fill="#f97316" fillOpacity="0.3"/>
    <rect x="20" y="46" width="30" height="4" rx="2" fill="#fb923c" fillOpacity="0.5"/>
    <rect x="20" y="54" width="50" height="3" rx="1.5" fill="#fb923c" fillOpacity="0.3"/>
    <circle cx="90" cy="52" r="8" fill="#f97316" fillOpacity="0.15" stroke="#fb923c" strokeWidth="1"/>
    <circle cx="82" cy="52" r="8" fill="#f97316" fillOpacity="0.1" stroke="#fb923c" strokeWidth="1"/>
    <defs><linearGradient id="loanGrad" x1="10" y1="10" x2="110" y2="70"><stop stopColor="#431407"/><stop offset="1" stopColor="#1c0a00"/></linearGradient></defs>
  </svg>
);

/* Bond chart graphic */
export const BondGraphic = () => (
  <svg viewBox="0 0 120 80" fill="none" className="w-20 h-14 flex-shrink-0">
    <path d="M15 65V20M15 65H110" stroke="#10b981" strokeWidth="1" opacity="0.3"/>
    <path d="M15 60l15-5 15 3 15-12 15-8 15-15 15-3" stroke="url(#bondGrad)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M15 60l15-5 15 3 15-12 15-8 15-15 15-3V65H15Z" fill="url(#bondFill)" opacity="0.15"/>
    <circle cx="105" cy="20" r="5" fill="#10b981" fillOpacity="0.2" stroke="#34d399" strokeWidth="1.5"/>
    <circle cx="105" cy="20" r="2" fill="#34d399"/>
    {[25, 40, 55, 70, 85].map((x) => (
      <line key={x} x1={x} y1="65" x2={x} y2="62" stroke="#10b981" strokeWidth="0.5" opacity="0.3"/>
    ))}
    <defs>
      <linearGradient id="bondGrad" x1="15" y1="60" x2="105" y2="20"><stop stopColor="#059669"/><stop offset="1" stopColor="#34d399"/></linearGradient>
      <linearGradient id="bondFill" x1="60" y1="20" x2="60" y2="65"><stop stopColor="#34d399"/><stop offset="1" stopColor="#10b981" stopOpacity="0"/></linearGradient>
    </defs>
  </svg>
);

/* Wealth crown graphic */
export const WealthGraphic = () => (
  <svg viewBox="0 0 120 80" fill="none" className="w-20 h-14 flex-shrink-0">
    <path d="M25 55l10-30 15 15 10-20 10 20 15-15 10 30z" fill="url(#crownGrad)" stroke="#eab308" strokeWidth="1.5" strokeLinejoin="round"/>
    <rect x="22" y="55" width="76" height="8" rx="2" fill="url(#crownBase)" stroke="#eab308" strokeWidth="1"/>
    <circle cx="60" cy="38" r="4" fill="#fde047" fillOpacity="0.4" stroke="#eab308" strokeWidth="1"/>
    <circle cx="40" cy="43" r="2.5" fill="#fde047" fillOpacity="0.3"/>
    <circle cx="80" cy="43" r="2.5" fill="#fde047" fillOpacity="0.3"/>
    <defs>
      <linearGradient id="crownGrad" x1="60" y1="25" x2="60" y2="55"><stop stopColor="#854d0e" stopOpacity="0.6"/><stop offset="1" stopColor="#422006" stopOpacity="0.3"/></linearGradient>
      <linearGradient id="crownBase" x1="22" y1="55" x2="98" y2="63"><stop stopColor="#854d0e"/><stop offset="1" stopColor="#713f12"/></linearGradient>
    </defs>
  </svg>
);
