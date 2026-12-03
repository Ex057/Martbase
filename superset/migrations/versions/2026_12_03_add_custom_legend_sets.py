"""Add custom legend sets + bands.

Introduces author-managed, reusable legend sets that get registered as
categorical colour schemes at runtime (same pattern as the DHIS2-synced
legend sets but owned by the local Superset admin instead of pulled
from a DHIS2 server).

Revision ID: 2026_12_03_add_custom_legend_sets
Revises: 2026_12_02_merge_dhis2_bar_pie_into_core
Create Date: 2026-12-03 11:00:00.000000
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op


revision = "2026_12_03_add_custom_legend_sets"
down_revision = "2026_12_02_merge_dhis2_bar_pie_into_core"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "custom_legend_sets",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("uuid", sa.String(36), nullable=False, unique=True),
        sa.Column("name", sa.String(128), nullable=False),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column(
            "scheme_type",
            sa.String(16),
            nullable=False,
            server_default="categorical",
        ),
        sa.Column(
            "is_active",
            sa.Boolean,
            nullable=False,
            server_default=sa.text("true"),
        ),
        sa.Column(
            "created_by_fk",
            sa.Integer,
            sa.ForeignKey("ab_user.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "changed_by_fk",
            sa.Integer,
            sa.ForeignKey("ab_user.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "created_on",
            sa.DateTime,
            nullable=True,
        ),
        sa.Column(
            "changed_on",
            sa.DateTime,
            nullable=True,
        ),
    )
    op.create_index(
        "ix_custom_legend_sets_is_active",
        "custom_legend_sets",
        ["is_active"],
    )

    op.create_table(
        "custom_legend_set_bands",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column(
            "legend_set_id",
            sa.Integer,
            sa.ForeignKey(
                "custom_legend_sets.id", ondelete="CASCADE"
            ),
            nullable=False,
        ),
        sa.Column("sort_order", sa.Integer, nullable=False),
        sa.Column("label", sa.String(128), nullable=False),
        sa.Column("color", sa.String(16), nullable=False),
        sa.Column("start_value", sa.Float, nullable=True),
        sa.Column("end_value", sa.Float, nullable=True),
    )
    op.create_index(
        "ix_custom_legend_set_bands_legend_set_id",
        "custom_legend_set_bands",
        ["legend_set_id"],
    )
    op.create_unique_constraint(
        "uq_custom_legend_set_bands_order",
        "custom_legend_set_bands",
        ["legend_set_id", "sort_order"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_custom_legend_set_bands_order",
        "custom_legend_set_bands",
        type_="unique",
    )
    op.drop_index(
        "ix_custom_legend_set_bands_legend_set_id",
        table_name="custom_legend_set_bands",
    )
    op.drop_table("custom_legend_set_bands")
    op.drop_index(
        "ix_custom_legend_sets_is_active",
        table_name="custom_legend_sets",
    )
    op.drop_table("custom_legend_sets")
