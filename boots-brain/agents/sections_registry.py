"""
Python mirror of lib/sections/registry.ts.

Used by commit_node.py to dual-write the proposals.sections jsonb array
alongside the legacy 9-JSONB-column model. Keep this file in lockstep
with lib/sections/registry.ts and lib/sections/types.ts — drift here
silently corrupts the new array.

Phase 3/4 contract: every save derives `sections` from the merged row
state. IDs are regenerated on each derive (not yet stable across saves);
Phase 4b's editor will start preserving incoming IDs.
"""
from __future__ import annotations

import uuid
from typing import Any

SECTION_REGISTRY: dict[str, dict[str, Any]] = {
    "summary": {
        "type": "summary",
        "default_label": "Executive Summary",
        "legacy_name": "Summary",
        "legacy_column": "executive_summary",
        "required": True,
    },
    "problem": {
        "type": "problem",
        "default_label": "Problem",
        "legacy_name": "Problem",
        "legacy_column": "problem_section",
        "required": True,
    },
    "features": {
        "type": "features",
        "default_label": "Features",
        "legacy_name": "Features",
        "legacy_column": "features",
        "required": True,
    },
    "architecture": {
        "type": "architecture",
        "default_label": "Architecture",
        "legacy_name": "Architecture",
        "legacy_column": "architecture",
        "required": True,
    },
    "tech_stack": {
        "type": "tech_stack",
        "default_label": "Tech Stack",
        "legacy_name": "Tech Stack",
        "legacy_column": "tech_stack",
        "required": True,
    },
    "timeline": {
        "type": "timeline",
        "default_label": "Timeline",
        "legacy_name": "Timeline",
        "legacy_column": "timeline",
        "required": True,
    },
    "pricing": {
        "type": "pricing",
        "default_label": "Pricing",
        "legacy_name": "Pricing",
        "legacy_column": "pricing",
        "required": True,
    },
    "about": {
        "type": "about",
        "default_label": "About",
        "legacy_name": "About",
        "legacy_column": "about_section",
        "required": True,
    },
    "next_steps": {
        "type": "next_steps",
        "default_label": "Next Steps",
        "legacy_name": "Next Steps",
        "legacy_column": "next_steps",
        "required": True,
    },
    "comparison": {
        "type": "comparison",
        "default_label": "Comparison",
        "legacy_name": "Comparison",
        "legacy_column": "comparison",
        "required": False,
    },
}

CANONICAL_SECTION_ORDER: list[str] = [
    "summary",
    "problem",
    "features",
    "architecture",
    "tech_stack",
    "timeline",
    "pricing",
    "about",
    "next_steps",
    "comparison",
]

# Columns whose latest values participate in the sections array derivation.
SECTION_COLUMNS: list[str] = [
    meta["legacy_column"] for meta in (SECTION_REGISTRY[t] for t in CANONICAL_SECTION_ORDER)
]


def record_to_sections(row: dict[str, Any]) -> list[dict[str, Any]]:
    """
    Derive the sections array from a proposal row's legacy column state.

    Mirrors `recordToSections` in lib/sections/registry.ts:
    - Canonical order is preserved regardless of input order.
    - If `sections_included` is a non-empty list, only sections whose
      legacy_name is in that list are emitted.
    - `template_labels` (dict keyed by legacy_name) overrides default labels.
    - Sections whose data is None/missing are skipped — same as the TS
      `data === undefined` guard. Required vs. optional doesn't change this
      (required sections without data are still skipped; only comparison
      is `required: False` for documentation).
    """
    included = row.get("sections_included")
    labels = row.get("template_labels") or {}
    filter_set: set[str] | None = (
        set(included) if isinstance(included, list) and len(included) > 0 else None
    )

    out: list[dict[str, Any]] = []
    for section_type in CANONICAL_SECTION_ORDER:
        meta = SECTION_REGISTRY[section_type]
        if filter_set is not None and meta["legacy_name"] not in filter_set:
            continue
        data = row.get(meta["legacy_column"])
        if data is None:
            continue
        label = labels.get(meta["legacy_name"], meta["default_label"])
        out.append({
            "id": str(uuid.uuid4()),
            "type": section_type,
            "label": label,
            "data": data,
        })
    return out
