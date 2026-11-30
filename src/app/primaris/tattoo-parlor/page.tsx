import { authOptions } from "@/auth";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { TopBar } from "@/components/layout/top-bar";
import { getOrCreatePilotState } from "@/lib/game-state";
import { starterCharacters } from "@/lib/starter-characters";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { StarterCharacterPortrait } from "@/components/game/starter-character-portrait";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function TattooParlor() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  const cost = 500;
  const currentChar = starterCharacters.find((c) => c.slug === pilot.characterSlug);

  async function changeAppearance(formData: FormData) {
    "use server";
    const sess = await getServerSession(authOptions);
    if (!sess?.user?.id) return;
    const slug = formData.get("slug") as string;
    if (!starterCharacters.find((c) => c.slug === slug)) return;

    const p = await prisma.pilotState.findUnique({ where: { userId: sess.user.id } });
    if (!p || p.credits < cost) return;
    if (p.characterSlug === slug) return;

    await prisma.pilotState.update({
      where: { userId: sess.user.id },
      data: { characterSlug: slug, credits: { decrement: cost } },
    });

    redirect("/primaris/tattoo-parlor");
  }

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          <Breadcrumb items={[{ label: "Primaris", href: "/primaris" }, { label: "Tattoo Parlor" }]} />
          <PixelBanner scene="tattoo-parlor" title="Tattoo Parlor" subtitle="Customize your pilot's appearance and flair." />

          <div className="ui-panel p-4">
            <p className="text-[12px] text-ink-muted">
              Want a new look? The Tattoo Parlor can reshape your entire chassis. Each transformation costs{" "}
              <span className="text-warning">{cost} credits</span>. Choose carefully — your appearance
              determines your combat perk.
            </p>
            <p className="mt-2 text-[11px] text-ink-faint">
              Current appearance: <span className="font-bold text-accent">{currentChar?.name || pilot.characterSlug}</span>
              {currentChar && <span className="text-ink-muted"> — {currentChar.title}</span>}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {starterCharacters.map((char) => {
              const isActive = char.slug === pilot.characterSlug;
              return (
                <form key={char.slug} action={changeAppearance}>
                  <input type="hidden" name="slug" value={char.slug} />
                  <button
                    type="submit"
                    disabled={isActive || pilot.credits < cost}
                    className={`w-full rounded-control border p-4 text-left transition ${
                      isActive
                        ? "border-accent/40 bg-accent/10"
                        : "border-edge bg-surface-sunken hover:border-edge-strong disabled:opacity-50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-12 shrink-0">
                        <StarterCharacterPortrait slug={char.slug} size="md" />
                      </div>
                      <div>
                        <p className="text-[12px] font-bold" style={{ color: char.glow }}>
                          {char.name}
                        </p>
                        <p className="text-[10px] text-ink-faint">{char.title}</p>
                        <p className="mt-0.5 text-[10px] text-ink-muted">{char.perk.name}: {char.perk.value}</p>
                      </div>
                    </div>
                    {isActive && (
                      <p className="mt-2 text-[10px] font-bold text-accent">CURRENT</p>
                    )}
                  </button>
                </form>
              );
            })}
          </div>
        </div>
      </main>
    </>
  );
}
