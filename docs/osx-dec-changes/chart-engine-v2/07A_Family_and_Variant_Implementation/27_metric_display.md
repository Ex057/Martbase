# Metric Display — family implementation

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## Variants and legacy coverage

| Legacy key | Variant | Status |
|---|---|---|
| `marquee_kpi` | ticker | NOT_STARTED |
| `slideshow` | slideshow | NOT_STARTED |
| `summary` | summary | NOT_STARTED |

## Role and control contract
ticker/slideshow/summary; measures, optional group/time

card arrangement, trend, interval, playback, pause, accessible navigation

## Original chart requirements
- `marquee_kpi`: measures/cards, optional delta and subtitle — Stable order, per-card format/colour, responsive wrapping, pause/reduced motion, no variable-axis pivot.
- `slideshow`: measures/slides, optional grouping — Slide identity, per-slide format, autoplay pause/reduced motion, export/static fallback.
- `summary`: measures, groups, optional temporal trend — Correct per-group trends, card ordering, independent format, no synthetic pivot on authored layout.

## Delivery gates
Implement variant-specific roles, query, analysis, encoding, style, interactions and serialization. Test each original key independently, variant switching, migration, mixed dashboards, export, permission and performance. Record evidence per feature, not merely per family. All gates pending.
