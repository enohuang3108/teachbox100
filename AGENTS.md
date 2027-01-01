# Testing

Read [the testing guide](docs/testing.md) before adding or changing a test: it says which layer a behavior belongs to and what runs at each checkpoint. The checks run by themselves — when an agent stops, on commit, and on a push to `main` — so there is nothing to record by hand. Run only the test you are working on; the full browser suite belongs to `.factory/test release`.

Fixing a bug starts with a test or a `.factory/verify drive` that is red for that bug.

The matrix in the same file is the behavior truth: which public behavior each unit protects, and which behaviors only a real device can verify. A change to a unit's public behavior edits its row in the same change.

# Factory

[.factory/README.md](.factory/README.md) says how to run and verify the site. Actions an agent must leave to the user are in `.factory/one-way-doors`, with the reasons under Doors in that README. New work that should run as a job goes through `/factory new`.

# UI

Before writing or changing any UI — a new component, a layout change, a color, an animation, a new page — read [the design system](.agents/skills/design-system/SKILL.md). It defines which token expresses which intent for color, type scale, stacking, and motion.

Done means `pnpm lint:tokens` is clean and you have looked at the change on screen. This product has no dark mode, so there is nothing dark to check.

# Units

Before adding a teaching unit or a hub page, or restructuring an existing one, read [the unit page guide](.agents/skills/unit-page/SKILL.md). It defines the order a new unit is registered in, which template each page type uses, and the product conventions every unit honours.

1. Register the unit in `app/pages.config.ts` first. The home catalogue, sitemap, llms.txt, OG images, and the floating chrome all read from it. Then place the key in one of the three groups in `app/home.config.ts`.
2. Add its `pageSeo` entry in `lib/seo-content.ts`. Without one, `buildMetadata` throws and `/llms.txt` returns 500.
3. Reuse the shared parts: breadcrumb through `PageTitleBar`, the buttons shown during play through `setup.play` (`PlayBar`), fullscreen through the `#game-stage` trio.
4. Keep `intro` and `faq` true to what the unit actually does. That copy is what the page, search engines, and AI crawlers all read, so a stale sentence is wrong in three places at once. Changing it also changes `updated` in the same `pageSeo` entry, which the sitemap and the schema report as the last-modified date.

Done means the unit is reachable from the home catalogue, `pnpm test` and `pnpm lint:tokens` are clean, and `docs/testing.md` describes its public behavior.

# Performance

Before changing how a page loads — 3D loading, fonts, prefetch, memory — or moving a unit to our own WebGL engine (`lib/gl`, `components/*-lite`), read [the whiteboard performance guide](.agents/skills/whiteboard-perf/SKILL.md). School whiteboards are the target device; it holds the load targets, how to measure, and the porting steps.

# Glossary

[GLOSSARY.md](GLOSSARY.md) defines this project's own terms in Chinese and English. Use those names in UI copy, code, and docs, and update the entry when a term changes.
