# Licensed to the Apache Software Foundation (ASF) under one
# or more contributor license agreements.  See the NOTICE file
# distributed with this work for additional information
# regarding copyright ownership.  The ASF licenses this file
# to you under the Apache License, Version 2.0 (the
# "License"); you may not use this file except in compliance
# with the License.  You may obtain a copy of the License at
#
#   http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing,
# software distributed under the License is distributed on an
# "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
# KIND, either express or implied.  See the License for the
# specific language governing permissions and limitations
# under the License.
"""
DHIS2 Admin Views

Provides Flask-AppBuilder admin UI for DHIS2 multi-instance diagnostics.

The views here are intentionally thin: they redirect to the React frontend
that surfaces the full management UI.  Flask-AppBuilder is used only to
integrate with Superset's ``@has_access`` permission machinery and to
register menu entries that admin users can discover.
"""

from __future__ import annotations

from urllib.parse import quote

from flask import Blueprint, abort, current_app, g, redirect, request
from flask_appbuilder import BaseView, expose, has_access

from superset import security_manager
from superset.superset_typing import FlaskResponse
from superset.views.base import BaseSupersetView


class DHIS2AdminView(BaseView):
    """Admin view for DHIS2 multi-instance federation monitoring.

    Mounted at ``/dhis2admin/`` by Flask-AppBuilder; all routes redirect
    to the React-powered pages served at ``/dhis2/*``.
    """

    route_base = "/dhis2admin"
    default_view = "list"

    def _frontend_path(self, path: str) -> str:
        app_root = (current_app.config.get("APPLICATION_ROOT") or "").rstrip("/")
        return f"{app_root}{path}" if app_root else path

    @expose("/list/")
    @has_access
    def list(self) -> object:
        """Redirect to the React instance management page.

        Keeps the default ``can_list`` permission: it is the workspace-wide
        DHIS2 permission that every other guard and the nav gate rely on, and
        this method is the only one that creates it. The instances page itself
        is guarded by ``can_instances`` at the blueprint below, so a role
        without it lands on a 403 rather than the page.
        """
        return redirect(self._frontend_path("/superset/dhis2/instances/"))

    @expose("/health/")
    @has_access
    def health(self) -> object:
        """Redirect to the React federation health page."""
        return redirect(self._frontend_path("/superset/dhis2/health/"))

    @expose("/sync-history/")
    @has_access
    def sync_history(self) -> object:
        """Redirect to the React sync history page."""
        return redirect(self._frontend_path("/superset/dhis2/sync-history/"))

    @expose("/local-metadata/")
    @has_access
    def local_metadata(self) -> object:
        """Redirect to the React local metadata page."""
        return redirect(self._frontend_path("/superset/dhis2/local-metadata/"))

    @expose("/local-data/")
    @has_access
    def local_data(self) -> object:
        """Redirect to the React local staged data page."""
        return redirect(self._frontend_path("/superset/dhis2/local-data/"))

    @expose("/downloads/")
    @has_access
    def downloads(self) -> object:
        """Redirect to the React download datasets page."""
        return redirect(self._frontend_path("/superset/dhis2/downloads/"))

    @expose("/sql-workspace/")
    @has_access
    def sql_workspace(self) -> object:
        """Redirect to the React DHIS2 SQL Workspace page."""
        return redirect(self._frontend_path("/superset/dhis2/sql-workspace/"))

    @expose("/legend-sets/")
    @has_access
    def legend_sets(self) -> object:
        """Redirect to the Custom Legend Sets admin page."""
        return redirect(self._frontend_path("/superset/dhis2/legend-sets/"))

dhis2_frontend_blueprint = Blueprint(
    "dhis2_frontend",
    __name__,
    url_prefix="/superset/dhis2",
)


def _render_authenticated_shell(
    permission: str = "can_list",
) -> FlaskResponse:
    """Render the React shell, gated on a DHIS2AdminView permission.

    Defaults to the workspace-wide ``can_list``; the instances page passes
    ``can_instances`` because it exposes DHIS2 server credentials.
    """
    user = getattr(g, "user", None)
    if user is None or getattr(user, "is_anonymous", True):
        next_target = quote(request.full_path.rstrip("?"))
        return redirect(f"/login/?next={next_target}")
    if not security_manager.can_access(permission, "DHIS2AdminView"):
        abort(403)
    from superset.extensions import appbuilder

    view = BaseSupersetView()
    view.appbuilder = appbuilder
    return view.render_app_template()


@dhis2_frontend_blueprint.route("/instances/")
def dhis2_instances() -> FlaskResponse:
    return _render_authenticated_shell("can_instances")


@dhis2_frontend_blueprint.route("/health/")
def dhis2_health() -> FlaskResponse:
    return _render_authenticated_shell()


@dhis2_frontend_blueprint.route("/sync-history/")
def dhis2_sync_history() -> FlaskResponse:
    return _render_authenticated_shell()


@dhis2_frontend_blueprint.route("/local-metadata/")
def dhis2_local_metadata() -> FlaskResponse:
    return _render_authenticated_shell()


@dhis2_frontend_blueprint.route("/local-data/")
def dhis2_local_data() -> FlaskResponse:
    return _render_authenticated_shell()


@dhis2_frontend_blueprint.route("/downloads/")
def dhis2_downloads() -> FlaskResponse:
    return _render_authenticated_shell()


@dhis2_frontend_blueprint.route("/legend-sets/")
def dhis2_legend_sets() -> FlaskResponse:
    """Render the Custom Legend Sets admin shell.

    Gated on the standard DHIS2 workspace permission so palette authors
    don't need a dedicated Instance-admin role to curate reusable
    colour schemes.
    """
    return _render_authenticated_shell()


@dhis2_frontend_blueprint.route("/sql-workspace/")
def dhis2_sql_workspace() -> FlaskResponse:
    """Render the DHIS2 SQL Workspace shell.

    This page replaces stock SQL Lab, so anyone who can use SQL Lab
    (``can_sqllab`` on ``Superset``) may open it, in addition to DHIS2 admins
    (``can_list`` on ``DHIS2AdminView``).
    """
    user = getattr(g, "user", None)
    if user is None or getattr(user, "is_anonymous", True):
        next_target = quote(request.full_path.rstrip("?"))
        return redirect(f"/login/?next={next_target}")
    if not (
        security_manager.can_access("can_sqllab", "Superset")
        or security_manager.can_access("can_list", "DHIS2AdminView")
    ):
        abort(403)
    from superset.extensions import appbuilder

    view = BaseSupersetView()
    view.appbuilder = appbuilder
    return view.render_app_template()


local_staging_blueprint = Blueprint(
    "local_staging_frontend",
    __name__,
    url_prefix="/superset/local-staging",
)


@local_staging_blueprint.route("/")
def local_staging_settings() -> FlaskResponse:
    return _render_authenticated_shell()
