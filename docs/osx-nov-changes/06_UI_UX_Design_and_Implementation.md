# UI / UX decisions and implementation

**Head:** `c30dfab84508c64d8aee38c44dab5c9e456f4cc3`

## Status

**UI polish rollout is deferred.** The directive asks for a sleek, soft,
flat enterprise polish across Explore, the chart gallery, and the dashboard
viewer/editor at six breakpoints (375, 768, 1024, 1280, 1440, 1920) with
WCAG 2.2 AA verification. This execution window did not have a browser
harness, a design-system review cycle, or representative DHIS2 data to
verify every panel; attempting to deliver that in code-only would be exactly
the kind of partial, un-verified change the directive forbids.

No new design system is introduced. Existing Superset/Martbase tokens remain
authoritative.

## In-scope UI work landed earlier on this branch

- **Dashboard editor stability** — chart picker "Added" status now reflects
  reachable placements, not orphan records (commit `7f6453d`).
- **Variable / disaggregation loading** — fixed labels and loading states in
  the DHIS2 column filter (`9a3df22`).
- **Chart layout preservation** — dashboard converter guarantees cross-tab
  invariants and tile ownership (`4ea02b1`).
- **DHIS2 Bar / Pie control panels** — compact, role-grouped drag-and-drop
  surfaces that reuse existing Explore components; validation banner
  announces unavailable assignments. Files:
  - `superset-frontend/src/visualizations/DHIS2Charts/controlPanel.ts`
  - `superset-frontend/src/visualizations/DHIS2Charts/DHIS2Chart.tsx`.

## Visual language decisions (for next UI pass)

Target state recorded from directive §5.1 so the next contributor does not
re-derive it:

- Neutral surfaces, subtle tonal separation, restrained brand accent.
- Legible charcoal text; no gradients, glass effects, heavy borders, oversized
  shadows, decorative badges or AI-style chips.
- Square / minimally rounded existing controls.
- Preserve accessible focus outlines where decorative borders are removed.
- Spacing scale fallback: 4 / 8 / 12 / 16 / 24 / 32 px.
- Compact controls around 32–36 px high on desktop.
- Semantic color and text together; no color-only warnings.

## Deferred UI items — explicit list

- Explore workspace re-layout (compact Data / Layout / Filters / Customize).
- Searchable, virtualized field picker with partial applicability badges.
- Dashboard editor toolbar reduction + chart-tile restraint.
- Responsive sweep at 375 / 768 / 1024 / 1280 / 1440 / 1920.
- Keyboard-accessible drag alternative across all DHIS2 Bar / Pie role
  assignments (today drag works; keyboard assignment via the "+" button on
  each role panel is present but not verified across widths).
- Zoom 200 % and reduced-motion audit.
- WCAG 2.2 AA formal check with existing a11y tooling.

## Blocker flag

Because UI acceptance in the directive explicitly requires browser evidence
at multiple widths, this file **does not claim UI acceptance**. The release
gate (see `11_Release_Notes_and_Handover.md`) is therefore marked
**incomplete on UI**.
