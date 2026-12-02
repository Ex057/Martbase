"""Fold dhis2_bar and dhis2_pie into core Bar and Pie plugins.

The native DHIS2 Bar / Pie chart plugins are no longer registered —
their flexibility (Selected variables axis, Compare regions, DHIS2 Data
Filters, per-metric formatter / colour editors, reference lines) is now
applied to every chart via chartEnhancements + chartCapability. This
migration rewrites the `viz_type` of any saved chart that still points
at the retired keys so they keep rendering after the upgrade.

Revision ID: 2026_12_02_merge_dhis2_bar_pie_into_core
Revises: 2026_04_03_fix_ai_insights_encrypted_secrets_type
Create Date: 2026-12-02 06:30:00.000000
"""
from __future__ import annotations

from alembic import op


revision = "2026_12_02_merge_dhis2_bar_pie_into_core"
down_revision = "2026_04_03_fix_ai_insights_encrypted_secrets_type"
branch_labels = None
depends_on = None


_MAPPING = (
    ("dhis2_bar", "echarts_timeseries_bar"),
    ("dhis2_pie", "pie"),
)


def upgrade() -> None:
    bind = op.get_bind()
    for old_viz, new_viz in _MAPPING:
        bind.exec_driver_sql(
            "UPDATE slices SET viz_type = %s WHERE viz_type = %s",
            (new_viz, old_viz),
        )


def downgrade() -> None:
    # One-way migration — the native plugins are gone. Restoring the
    # old keys would leave saved charts unresolvable at load time, so
    # downgrade is a no-op.
    pass
