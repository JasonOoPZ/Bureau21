import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HERO_TEMPLATES } from "@/lib/hero-data";
import { getMechaArt } from "./mecha-art";

const publicDir = path.resolve(__dirname, "../../../public");

describe("getMechaArt", () => {
  it("gives every mecha template art that exists in public/", () => {
    for (const template of HERO_TEMPLATES) {
      const art = getMechaArt(template.slug, template.rarity);
      expect(existsSync(path.join(publicDir, art.src)), `${template.slug} -> ${art.src}`).toBe(true);
    }
  });

  it("falls back to the rarity's art for an unknown slug", () => {
    expect(getMechaArt("not-a-mecha", "legendary").src).toBe("/game/mechas/centurion-viv.webp");
  });

  it("never gives two templates the same render and hue", () => {
    const seen = new Set<string>();
    for (const template of HERO_TEMPLATES) {
      const art = getMechaArt(template.slug, template.rarity);
      const key = `${art.src}@${art.hue}`;
      expect(seen.has(key), `${template.slug} duplicates ${key}`).toBe(false);
      seen.add(key);
    }
  });
});
