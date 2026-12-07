# Performance, security and accessibility

**Status:** implementation specification / evidence register; not executed. Reference baseline `1962d14b55abbaf1e22ad369b5436d83d3479d21`. Refresh in WP00. Master plan governs.

## F5. Performance, reliability and security gates

Set initial budgets using measured baseline in the actual supported deployment; the following are proposed review targets, not measured claims. Collect p50/p95 query and rendering latency, browser heap, chart initialization time, CPU/GPU use, request count, payload bytes and error rates on fixed fixtures. Establish small (1k rows), medium (10k), large (100k) and stress scenarios adjusted to chart type. Prefer server aggregation, pagination, streaming where supported, virtualization and worker-based expensive transformations; do not render 100k marks merely to meet an arbitrary row count.

- For representative legacy workflows, target no more than 10% p95 regression in query/render time and memory against comparable baseline; negotiate chart-specific budgets after measurement. No unexpected increase in request count for style-only edits.
- Set configurable limits for query rows, cardinality, series, facets, geometry, layer count, export bytes and client transformation memory. Show meaningful limit diagnostics and cancellation. Never silently truncate exact indicators.
- Use server-side authorization, row-level filters, safe SQL generation, secure cache scoping, export authorization and safe HTML rendering. Treat imports and custom style payloads as untrusted. Validate schema and payload sizes on both client and server.
- Protect sensitive health data: synthetic fixtures, no individual records in screenshots or debug logs, no unauthorized drill-through. Use suppression rules when data governance requires them; do not impose arbitrary suppression without policy.
- Implement structured diagnostics by chart/spec/query revision, source type, warning/error category and performance, without sensitive query parameters or values. Alert on query failures, renderer crashes, migration failures and abnormal memory growth.
- A security/data correctness failure blocks rollout regardless of screenshot appearance or feature completion percentage.

## 12. Accessibility, responsive behavior and performance

Target WCAG 2.2 AA as an implementation and testing goal. All actions keyboard accessible, including drag equivalents, role assignment, layer order and series selection. Visible focus, semantic labels, screen reader announcements for validation/loading/save, dialog focus trap and restoration, meaningful alternative data views. Do not rely on color only. Respect reduced motion and pause autoplay. Test dark/light, long labels, localization, decimal separators, RTL where host supports it, narrow panels, zoom 200%, empty/high cardinality data and dashboard resizing. Measure UI latency, query count, render duration and memory on representative baseline fixtures; style-only changes must not issue queries unless documented. Use deterministic fixtures and screenshot baselines; do not trade analytical correctness for speed. No sensitive data in telemetry, browser cache or exported diagnostics.

### WP11 — reliability, security, accessibility and performance
- Benchmark representative legacy/V2 queries and rendering with fixed fixtures; proposed no more than 10% p95 regression in comparable legacy flows, establish chart-specific V2 budgets before enabling. Measure heap, network, query count, cache hits, CPU/GPU, payload, render times and repeated mount/unmount. Bound cardinality, geometry, exports and work queues; cancellation and stale response protection; no query storm or global repaint.
- Enforce server-side auth/RLS on all paths, safe expressions, sanitized tooltips/templates/exports, cache isolation, no sensitive logs. Test guest tokens and denied access. Use synthetic health data only.
- Keyboard and screen reader navigation, non-colour signals, contrast, reduced motion, responsive/print/mobile, accessible data table and appropriate error states. Record deviations with evidence; do not weaken checks.
- Gate: security and performance gates, resource leak tests, accessibility checks and full legacy regression suite pass.
