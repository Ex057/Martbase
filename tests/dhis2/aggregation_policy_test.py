"""
Licensed to the Apache Software Foundation (ASF) under one
or more contributor license agreements.  See the NOTICE file
distributed with this work for additional information
regarding copyright ownership.  The ASF licenses this file
to you under the Apache License, Version 2.0 (the
"License"); you may not use this file except in compliance
with the License.  You may obtain a copy of the License at

  http://www.apache.org/licenses/LICENSE-2.0
"""

from superset.dhis2.aggregation_policy import (
    AggregationPolicy,
    annotate_column_extra,
    detect_total_component_overlap,
    resolve_policy,
)


def test_indicator_with_num_den_returns_weighted():
    policy = resolve_policy(
        {
            "dhis2_variable_type": "indicator",
            "dhis2_indicator_numerator": "num_col",
            "dhis2_indicator_denominator": "den_col",
        }
    )
    assert isinstance(policy, AggregationPolicy)
    assert policy.method == "weighted"
    assert policy.additive is False
    assert policy.weighted_by == "den_col"


def test_indicator_without_num_den_returns_none():
    policy = resolve_policy({"dhis2_variable_type": "indicator"})
    assert policy.method == "none"
    assert policy.additive is False


def test_sum_data_element():
    policy = resolve_policy(
        {
            "dhis2_variable_type": "dataelement",
            "dhis2_aggregation_type": "SUM",
        }
    )
    assert policy.method == "sum"
    assert policy.additive is True


def test_metadata_average_hint():
    policy = resolve_policy(
        {
            "dhis2_variable_type": "dataelement",
            "dhis2_aggregation_type": "AVERAGE",
        }
    )
    assert policy.method == "avg"
    assert policy.additive is False


def test_unknown_policy_is_none():
    policy = resolve_policy({})
    assert policy.method == "none"
    assert policy.additive is False


def test_annotate_column_extra_embeds_policy():
    enriched = annotate_column_extra(
        {
            "dhis2_variable_type": "dataelement",
            "dhis2_aggregation_type": "SUM",
        }
    )
    assert "dhis2_aggregation_policy" in enriched
    assert enriched["dhis2_aggregation_policy"]["method"] == "sum"


def test_total_component_overlap_detected():
    columns = [
        {
            "column_name": "tests_total",
            "extra": {"dhis2_is_total": True, "dhis2_total_of": ["tests_positive"]},
        },
        {
            "column_name": "tests_positive",
            "extra": {"dhis2_component_of": "tests_total"},
        },
    ]
    result = detect_total_component_overlap(columns)
    assert result.overlap is True
    assert result.offending_total == "tests_total"
    assert "tests_positive" in result.offending_components


def test_total_alone_no_overlap():
    columns = [
        {
            "column_name": "tests_total",
            "extra": {"dhis2_is_total": True, "dhis2_total_of": ["tests_positive"]},
        }
    ]
    assert detect_total_component_overlap(columns).overlap is False


def test_components_without_total_no_overlap():
    columns = [
        {"column_name": "a", "extra": {}},
        {"column_name": "b", "extra": {}},
    ]
    assert detect_total_component_overlap(columns).overlap is False


def test_extra_can_be_string_json():
    columns = [
        {"column_name": "tests_total", "extra": '{"dhis2_is_total": true, "dhis2_total_of": ["a"]}'},
        {"column_name": "a", "extra": "{}"},
    ]
    assert detect_total_component_overlap(columns).overlap is True
