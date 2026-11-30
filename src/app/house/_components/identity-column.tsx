import Link from "next/link";
import { StarterCharacterPortrait } from "@/components/game/starter-character-portrait";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { actionButtonClass } from "@/components/ui/action-button";
import type { getStarterCharacter } from "@/lib/starter-characters";
import { TIER_COLORS, TYPE_ICONS, type HousePilot } from "./house-ui";

type EquippedItem = HousePilot["inventory"][number] | undefined;

interface IdentityColumnProps {
  pilot: HousePilot;
  character: ReturnType<typeof getStarterCharacter>;
  role: string;
  accountAgeDays: number;
  weaponItem: EquippedItem;
  armorItem: EquippedItem;
  engineItem: EquippedItem;
}

/** Left column: portrait, identity summary and the equipped loadout. */
export function IdentityColumn({
  pilot,
  character,
  role,
  accountAgeDays,
  weaponItem,
  armorItem,
  engineItem,
}: IdentityColumnProps) {
  return (
    <div className="space-y-3">
      <Panel variant="raised" glow padding="md">
        <div className="flex justify-center">
          <StarterCharacterPortrait slug={pilot.characterSlug} size="lg" />
        </div>
        <div className="mt-3 text-center">
          <p className="font-display text-lg font-semibold tracking-[0.04em] text-accent">{pilot.callsign}</p>
          <p className="text-[11px] uppercase tracking-[0.18em] text-ink-faint">
            {character.title}
          </p>
          <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
            {character.summary}
          </p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1 border-t border-edge pt-3 text-[12px]">
          <span className="text-ink-faint">Role</span>
          <span className="text-right capitalize text-ink">{role}</span>
          <span className="text-ink-faint">Sector</span>
          <span className="text-right text-ink">{pilot.currentSector}</span>
          <span className="text-ink-faint">Account Age</span>
          <span className="text-right text-ink">{accountAgeDays}d</span>
          <span className="text-ink-faint">Kills</span>
          <span className="text-right text-ink">{pilot.kills}</span>
          <span className="text-ink-faint">Bounty</span>
          <span className="text-right text-warning">{pilot.bounty} Cr</span>
        </div>
      </Panel>

      {/* Equipment */}
      <Panel padding="sm">
        <SectionHeader level={3} title="Equipped Loadout" className="mb-2" />
        <ul className="space-y-1.5">
          {[
            { label: "Weapon", item: weaponItem },
            { label: "Armor", item: armorItem },
            { label: "Engine", item: engineItem },
          ].map(({ label, item }) => (
            <li
              key={label}
              className="flex items-center justify-between gap-2 rounded-control border border-edge bg-surface-sunken/60 px-2.5 py-2"
            >
              <span className="text-[11px] uppercase tracking-wide text-ink-muted">
                {label}
              </span>
              {item ? (
                <span className={`truncate text-[12px] font-medium ${TIER_COLORS[item.tier] ?? "text-ink"}`}>
                  {TYPE_ICONS[item.type]} {item.name}
                </span>
              ) : (
                <span className="text-[12px] text-ink-faint">— empty —</span>
              )}
            </li>
          ))}
        </ul>
        <Link
          href="/inventory"
          className={actionButtonClass({ variant: "secondary", size: "sm", block: true, className: "mt-3" })}
        >
          Manage Inventory →
        </Link>
      </Panel>
    </div>
  );
}
