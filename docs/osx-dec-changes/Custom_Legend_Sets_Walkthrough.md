# Custom Legend Sets — Walkthrough

**Audience:** Admin palette authors + dashboard builders

Reusable colour palettes you author once and pick from any chart's
**Customize → Color scheme**. On maps they also drive the choropleth
shading via the staged legend picker.

---

## 1. Authoring a legend set

1. Navigate **Data Engine → Custom Legend Sets**.
2. Click **+ New legend set**.
3. Fill in:
   - **Name** — appears in every chart's Color scheme picker.
   - **Description** — optional note for other authors.
   - **Scheme type:**
     - **Categorical** — ordered list of colours only.
     - **Linear (value-range)** — bands carry start/end values; shows up in the DHIS2 Map's staged legend picker.
   - **Bands** — reorderable rows, each with a colour swatch, a label, and (for linear) start/end numeric values.
4. Click **Save**. Changes take effect immediately — no app restart, no cache purge.

### Band editor tips

- Use the **↑ / ↓** arrows on the left of each row to reorder.
- Click the colour swatch to open the system colour picker.
- Leave `end_value` blank on the last linear band to mean "and above".
- You can start with 1 band and add more via **+ Add band**.

---

## 2. Picking a legend set on a chart

### Categorical schemes (any chart type)

1. Open any chart in **Explore → Customize**.
2. **Color scheme** → look for your set under the `Custom:` prefix (e.g. `Custom: Malaria RAG`).
3. Save the chart. The scheme id stored is `custom_legendset_<uuid>` — stable across tenants that import the same bundle.

### Linear schemes on maps (dhis2_map, ug_maps)

1. Open a DHIS2 Map in Explore.
2. Customize → **Legend Type** → **Staged**.
3. **DHIS2 staged legend** → pick `<your set name> (Custom legend set)`.
4. Save. The map paints each boundary using the band whose
   `[start_value, end_value)` range contains the aggregated metric
   value.

---

## 3. Lifecycle

| Action | Effect |
|---|---|
| **Edit** | Updates bands + metadata in-place. Charts already using the set repaint on next render. |
| **Duplicate** | Clones the set with `(copy)` appended to the name and a fresh UUID. |
| **Archive** | Soft-deletes (`is_active=false`). Existing charts' `color_scheme` still resolves until the row is physically dropped — nothing breaks mid-session. Archived sets stop appearing in the picker. |

---

## 4. Moving sets between environments

The admin page's **Export** / **Import** buttons round-trip a portable
JSON bundle keyed by UUID:

```json
{
  "version": 1,
  "legend_sets": [
    {
      "uuid": "ac32e586-bbcf-4e49-bc4f-1584a96e9044",
      "name": "Malaria RAG",
      "description": null,
      "scheme_type": "categorical",
      "bands": [
        { "sort_order": 0, "label": "Low", "color": "#2e7d32",
          "start_value": 0, "end_value": 50 },
        ...
      ]
    }
  ]
}
```

**On import:** rows are upserted by `uuid` — known uuids update in
place (band list replaced wholesale), unknown uuids get new rows.
Soft-deleted rows re-activate when their uuid is in the bundle.

**Typical porting flow:**

1. On **source tenant:** Data Engine → Custom Legend Sets → **Export** → save `custom_legend_sets.json`.
2. On **target tenant:** Data Engine → Custom Legend Sets → **Import** → pick the file.
3. Then export/import your chart or dashboard using the normal Superset asset export — its `color_scheme: custom_legendset_<uuid>` field now resolves because the referenced set lives on both sides.

---

## 5. REST API reference

All routes gated on `CustomLegendSet.can_read` (list / detail / registry
/ export) or `can_write` (create / update / archive / duplicate /
import). Prefix: `/api/v1/custom_legend_set/`.

| Verb | Path | Notes |
|---|---|---|
| GET | `/` | Lists active sets; `?include_inactive=true` to see archived. |
| POST | `/` | Create. Body: `{ name, scheme_type, description?, bands[] }`. |
| GET | `/<id>` | Detail with bands. |
| PUT | `/<id>` | Replace. Omitting `bands` keeps them; including replaces. |
| DELETE | `/<id>` | Soft-delete. |
| POST | `/<id>/duplicate` | Clone. |
| GET | `/_registry` | Lightweight bootstrap payload (uuid + scheme_id + bands) the frontend scheme loader fetches. |
| GET | `/_export` | JSON bundle of every active set (includes uuid). |
| POST | `/_import` | Upsert bundle by uuid. Response: `{ inserted, updated }`. |

---

## 6. Where things live (for maintainers)

| Concern | Path |
|---|---|
| Models | `superset/dhis2/custom_legend_set_models.py` |
| Alembic migration | `superset/migrations/versions/2026_12_03_add_custom_legend_sets.py` |
| REST API | `superset/dhis2/custom_legend_set_api.py` |
| Scheme registry bridge | `superset-frontend/src/utils/customLegendColorSchemes.ts` |
| Bootstrap hook | wired into `src/pages/Chart/index.tsx` + `src/dashboard/components/DashboardBuilder/DashboardContainer.tsx` |
| Deferred-scheme guard | `isDeferredColorScheme` in `superset-frontend/src/utils/dhis2LegendColorSchemes.ts` |
| Admin SPA | `superset-frontend/src/pages/CustomLegendSets/index.tsx` |
| Map legend-field choice builder | `getStagedLegendChoices` in `src/visualizations/{DHIS2Map,UGMaps}/controlPanel.ts` |
| Map legend-field resolver | `resolveSelectedStagedLegendDefinition` in `src/visualizations/{DHIS2Map,UGMaps}/transformProps.ts` |
| Nav menu link | `superset/initialization/__init__.py` + `src/features/home/Menu.tsx` (`dataWorkspaceChildren`) |

---

## 7. Known limitations (follow-ups)

- Chart / dashboard YAML export does **not** yet embed the legend sets they reference. For now, author uses the dedicated Export / Import flow above.
- No per-dashboard override — the set is tenant-wide.
- Linear bands only expose start / end; no explicit "and above" marker on the UI (empty end_value serves as sentinel but could be clearer).
- The "Custom:" prefix in the Color scheme picker isn't themed — it reads as flat text. A grouped sub-section would be cleaner.
