"""Tests for the Python mirror of lib/sections/registry.ts."""
import uuid

import pytest

from agents.sections_registry import (
    CANONICAL_SECTION_ORDER,
    SECTION_COLUMNS,
    SECTION_REGISTRY,
    record_to_sections,
)


def _full_row() -> dict:
    """Row with every legacy column populated — mirrors a brain-completed proposal."""
    return {
        "executive_summary": {"overview_paragraphs": ["p1"], "cards": []},
        "problem_section": {"title": "T", "paragraphs": ["p"]},
        "features": {"intro": "i", "items": []},
        "architecture": {"intro": "i", "rows": [], "note": "n"},
        "tech_stack": [{"name": "Python", "role": "backend"}],
        "timeline": [{"phase": "Build", "duration": "2 weeks"}],
        "pricing": {
            "intro": "i", "rows": [], "total_label": "Total",
            "total_amount": "$10k", "notes": [],
        },
        "about_section": {"paragraphs": ["p"], "stats": []},
        "next_steps": {"steps": [], "footer": "f"},
        "comparison": {"intro": "i", "rows": []},
    }


def test_full_row_emits_ten_sections_in_canonical_order():
    sections = record_to_sections(_full_row())
    assert [s["type"] for s in sections] == CANONICAL_SECTION_ORDER
    assert len(sections) == 10


def test_section_ids_are_uuid_strings():
    sections = record_to_sections(_full_row())
    for s in sections:
        uuid.UUID(s["id"])  # raises if not a valid UUID


def test_missing_required_section_is_skipped():
    row = _full_row()
    del row["features"]
    sections = record_to_sections(row)
    assert "features" not in [s["type"] for s in sections]
    # Other required sections still present
    assert "summary" in [s["type"] for s in sections]


def test_missing_comparison_is_skipped():
    row = _full_row()
    del row["comparison"]
    sections = record_to_sections(row)
    assert "comparison" not in [s["type"] for s in sections]
    assert len(sections) == 9


def test_sections_included_filter_emits_only_listed():
    row = _full_row()
    row["sections_included"] = ["Summary", "Pricing", "Next Steps"]
    sections = record_to_sections(row)
    assert [s["type"] for s in sections] == ["summary", "pricing", "next_steps"]


def test_empty_sections_included_means_no_filter():
    row = _full_row()
    row["sections_included"] = []
    sections = record_to_sections(row)
    # Empty list is treated as "no filter" — match the TS guard
    # (Array.isArray(included) && included.length > 0)
    assert len(sections) == 10


def test_template_labels_override_defaults():
    row = _full_row()
    row["template_labels"] = {"Timeline": "Project Phases", "Pricing": "Investment"}
    sections = record_to_sections(row)
    by_type = {s["type"]: s for s in sections}
    assert by_type["timeline"]["label"] == "Project Phases"
    assert by_type["pricing"]["label"] == "Investment"
    # Untouched labels keep their defaults
    assert by_type["summary"]["label"] == "Executive Summary"


def test_legacy_column_data_is_passed_through():
    row = _full_row()
    sections = record_to_sections(row)
    by_type = {s["type"]: s for s in sections}
    assert by_type["tech_stack"]["data"] == [{"name": "Python", "role": "backend"}]
    assert by_type["summary"]["data"]["overview_paragraphs"] == ["p1"]


def test_section_columns_constant_matches_registry():
    expected = [SECTION_REGISTRY[t]["legacy_column"] for t in CANONICAL_SECTION_ORDER]
    assert SECTION_COLUMNS == expected
