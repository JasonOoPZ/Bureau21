import Link from "next/link";
import { HERO_MAX_ACTIVE, HERO_TEMPLATES } from "@/lib/hero-data";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { MechaPortrait } from "./mecha-portrait";

interface ActiveCorpsProps {
  heroes: Array<{ id: string; heroSlug: string; level: number }>;
}

/** The pilot's active mechas, shown on the battle screen as portrait art. */
export function ActiveCorps({ heroes }: ActiveCorpsProps) {
  return (
    <Panel padding="sm">
      <SectionHeader
        level={3}
        title={`Battle Corps (${heroes.length}/${HERO_MAX_ACTIVE})`}
        action={
          <Link href="/heroes" className="inline-flex min-h-[44px] items-center text-accent hover:underline">
            Manage →
          </Link>
        }
      />
      <ul className="mt-1 grid grid-cols-3 gap-2">
        {Array.from({ length: HERO_MAX_ACTIVE }, (_, i) => {
          const hero = heroes[i];
          const template = hero ? HERO_TEMPLATES.find((t) => t.slug === hero.heroSlug) : undefined;
          if (!hero || !template) {
            return (
              <li
                key={`empty-${i}`}
                className="flex min-h-[96px] flex-col items-center justify-center rounded-control border border-dashed border-edge text-[11px] text-ink-faint"
              >
                Empty bay
              </li>
            );
          }
          return (
            <li key={hero.id} className={`rarity-${template.rarity} flex flex-col items-center gap-1 text-center`}>
              <MechaPortrait slug={template.slug} rarity={template.rarity} alt="" size="md" className="w-full" />
              <p className="w-full truncate text-[12px] font-semibold rarity-text">{template.name}</p>
              <p className="text-[11px] text-ink-faint">Lvl {hero.level}</p>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
