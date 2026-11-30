import type { HeroRarity } from "@/lib/hero-data";

/**
 * Portrait art for each mecha template. The nine renders in public/game/mechas
 * come from Artwork/Mecha Base Characters (see docs/game-assets.md). There are
 * twenty templates, so renders repeat; `hue` shifts a repeat's paint so two
 * mechas sharing a render still read as different units.
 */
export interface MechaArt {
  src: string;
  hue: number;
}

const ART = {
  gr39Vi: "/game/mechas/gr39-vi.webp",
  gr39Vii: "/game/mechas/gr39-vii.webp",
  gr39Viii: "/game/mechas/gr39-viii.webp",
  gr39Vivv: "/game/mechas/gr39-vivv.webp",
  centurionIii: "/game/mechas/centurion-iii.webp",
  centurionVi: "/game/mechas/centurion-vi.webp",
  centurionVii: "/game/mechas/centurion-vii.webp",
  centurionViv: "/game/mechas/centurion-viv.webp",
  abss: "/game/mechas/abss-iii.webp",
} as const;

const BY_SLUG: Record<string, MechaArt> = {
  // Common: GR39 field frames.
  "patrol-unit": { src: ART.gr39Viii, hue: 0 },
  "iron-shell": { src: ART.gr39Vivv, hue: 0 },
  "power-node": { src: ART.gr39Vii, hue: 0 },
  "relay-drone": { src: ART.gr39Vi, hue: 0 },
  "data-miner": { src: ART.gr39Viii, hue: 150 },
  scrapper: { src: ART.gr39Vi, hue: 190 },
  "shockwave-unit": { src: ART.gr39Vii, hue: 230 },
  "vanguard-mk1": { src: ART.gr39Vivv, hue: 300 },
  // Rare: Centurion line and the ABSS heavy.
  "void-scout": { src: ART.centurionVi, hue: 0 },
  "steel-guardian": { src: ART.centurionIii, hue: 0 },
  "plasma-striker": { src: ART.abss, hue: 0 },
  "surge-capacitor": { src: ART.centurionIii, hue: 150 },
  "delta-tank": { src: ART.abss, hue: 200 },
  // Epic.
  "voidborn-echo": { src: ART.centurionVii, hue: 60 },
  "quantum-shield": { src: ART.centurionVii, hue: 0 },
  "inferno-core": { src: ART.abss, hue: 25 },
  "ghost-protocol": { src: ART.centurionVi, hue: 240 },
  // Legendary: the gilded Centurion.
  "apex-titan": { src: ART.centurionViv, hue: 0 },
  "null-sovereign": { src: ART.centurionViv, hue: 230 },
  "the-architect": { src: ART.centurionViv, hue: 140 },
};

const BY_RARITY: Record<HeroRarity, MechaArt> = {
  common: { src: ART.gr39Vii, hue: 0 },
  rare: { src: ART.centurionIii, hue: 0 },
  epic: { src: ART.centurionVii, hue: 0 },
  legendary: { src: ART.centurionViv, hue: 0 },
};

export function getMechaArt(slug: string, rarity: HeroRarity): MechaArt {
  return BY_SLUG[slug] ?? BY_RARITY[rarity];
}
