# Landing artwork

`public/landing/station-arrival.webp` is original concept artwork generated with the built-in image generation tool for the public homepage. The delivered image is 1536 × 1024, converted to WebP at quality 85 (269,476 bytes); Next Image serves responsive sizes. It is illustrative artwork, not a gameplay screenshot.

Final generation prompt:

> Use case: stylized-concept. Asset type: cinematic background artwork for Bureau21, a browser sci-fi MMORPG landing page. Create a spectacular widescreen 3:2 deep space view of a vast inhabited orbital station: a weathered industrial ring encircling a dense vertical city core, docking arms, layered architectural silhouettes, tiny warm habitation windows, cyan reactor light, with a blue planetary horizon and distant sparse stars. Station occupies the RIGHT two-thirds, leaving the left third dark near-black empty space for website text. Rich physically convincing metal, atmospheric light scattering, mint/cyan rim light and restrained amber industrial lighting. Premium cinematic game key art, exceptionally detailed yet readable silhouette, dramatic perspective from an approaching ship, sophisticated dark palette. No text, no logos, no UI, no frames, no characters, no foreground spacecraft (those will be animated separately). Landscape composition.

The seven operator portraits are the existing unmodified assets from `public/characters/`. Names, summaries, colors, and perks come directly from `src/lib/starter-characters.ts`. The landing selector only previews these characters; account appearance selection remains in the onboarding flow.

Ships are inline SVGs animated with Motion values. Flight pauses off-screen, in hidden tabs, when manually paused, and with reduced motion. Pointer parallax only responds to a mouse; touch scrolling is unaffected.
