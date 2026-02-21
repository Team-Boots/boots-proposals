"""Tests for the Research Node — prospect website scraping + profile extraction."""
import json
import pytest
from unittest.mock import MagicMock, patch
from datetime import datetime, timezone, timedelta


def _make_state(**overrides):
    """Create a minimal ProposalState dict for testing."""
    base = {
        "proposal_id": "p-1",
        "org_id": "o-1",
        "client_name": "Johnson Auto",
        "requirements_context": None,
        "client_id": None,
        "website_url": None,
        "org_context": "",
        "client_intel": {},
        "cold_start": True,
        "prospect_research": None,
        "research_method": None,
        "strategy": None,
        "proposal_json": None,
        "review_passed": False,
        "review_gaps": [],
        "iteration_count": 0,
        "needs_human_review": False,
    }
    base.update(overrides)
    return base


def _mock_db_no_cache():
    """Return a mock DB that returns no cached prospect_intelligence."""
    db = MagicMock()
    # prospect_intelligence select returns empty
    prospect_select = MagicMock()
    prospect_select.eq.return_value = prospect_select
    prospect_select.limit.return_value = prospect_select
    prospect_select.execute.return_value = MagicMock(data=[])
    # clients select returns empty
    client_select = MagicMock()
    client_select.eq.return_value = client_select
    client_select.limit.return_value = client_select
    client_select.execute.return_value = MagicMock(data=[])
    # insert returns success
    insert_mock = MagicMock()
    insert_mock.execute.return_value = MagicMock(data=[])

    def table_side_effect(name):
        mock = MagicMock()
        if name == "prospect_intelligence":
            mock.select.return_value = prospect_select
            mock.insert.return_value = insert_mock
            mock.update.return_value = MagicMock(eq=MagicMock(return_value=MagicMock(execute=MagicMock())))
        elif name == "clients":
            mock.select.return_value = client_select
        return mock

    db.table.side_effect = table_side_effect
    return db


class TestResearchWithUrl:
    """test_research_with_url — scrapes + extracts + caches."""

    @patch("agents.research_node._extract_profile")
    @patch("agents.research_node._scrape_website")
    def test_scrape_extract_cache(self, mock_scrape, mock_extract):
        mock_scrape.return_value = "# Johnson Auto\nWe fix cars."
        mock_extract.return_value = {
            "company_name": "Johnson Auto",
            "industry": "Auto Repair",
            "services": ["Oil Change", "Brake Repair"],
            "target_audience": "Local car owners",
            "differentiator": "Family owned since 1985",
            "size_signals": "3 locations",
            "tone": "friendly, trustworthy",
        }

        db = _mock_db_no_cache()
        state = _make_state(website_url="https://johnsonauto.com")

        from agents.research_node import run_research_node
        result = run_research_node(state, db)

        assert result["research_method"] == "jina_scrape"
        assert result["prospect_research"]["company_name"] == "Johnson Auto"
        assert result["prospect_research"]["industry"] == "Auto Repair"
        mock_scrape.assert_called_once_with("https://johnsonauto.com")
        mock_extract.assert_called_once()


class TestResearchNoUrl:
    """test_research_no_url — graceful skip, returns empty."""

    def test_no_url_returns_empty(self):
        db = _mock_db_no_cache()
        state = _make_state()  # No website_url, no requirements_context, no client_id

        from agents.research_node import run_research_node
        result = run_research_node(state, db)

        assert result["research_method"] == "no_url"
        assert result["prospect_research"] == {}


class TestResearchCached:
    """test_research_cached — uses cached result, no Jina call."""

    @patch("agents.research_node._scrape_website")
    def test_cached_skips_scrape(self, mock_scrape):
        db = MagicMock()
        cached_profile = {
            "company_name": "Johnson Auto",
            "industry": "Auto Repair",
            "services": ["Oil Change"],
        }
        fresh_time = datetime.now(timezone.utc).isoformat()

        # prospect_intelligence returns cached data
        prospect_select = MagicMock()
        prospect_select.eq.return_value = prospect_select
        prospect_select.limit.return_value = prospect_select
        prospect_select.execute.return_value = MagicMock(data=[{
            "profile": cached_profile,
            "cached_at": fresh_time,
        }])
        table_mock = MagicMock()
        table_mock.select.return_value = prospect_select
        db.table.return_value = table_mock

        state = _make_state(website_url="https://johnsonauto.com")

        from agents.research_node import run_research_node
        result = run_research_node(state, db)

        assert result["research_method"] == "cached"
        assert result["prospect_research"]["company_name"] == "Johnson Auto"
        mock_scrape.assert_not_called()


class TestResearchJinaFailure:
    """test_research_jina_failure — Jina 500 → returns empty, pipeline continues."""

    @patch("agents.research_node._scrape_website")
    def test_jina_failure_returns_empty(self, mock_scrape):
        mock_scrape.return_value = None  # Simulates Jina failure

        db = _mock_db_no_cache()
        state = _make_state(website_url="https://johnsonauto.com")

        from agents.research_node import run_research_node
        result = run_research_node(state, db)

        assert result["research_method"] == "scrape_failed"
        assert result["prospect_research"] == {}


class TestResearchHaikuFailure:
    """test_research_haiku_failure — bad JSON → returns empty, pipeline continues."""

    @patch("agents.research_node._extract_profile")
    @patch("agents.research_node._scrape_website")
    def test_haiku_failure_returns_empty(self, mock_scrape, mock_extract):
        mock_scrape.return_value = "# Some content"
        mock_extract.side_effect = json.JSONDecodeError("bad json", "", 0)

        db = _mock_db_no_cache()
        state = _make_state(website_url="https://johnsonauto.com")

        from agents.research_node import run_research_node
        result = run_research_node(state, db)

        # The outer try/except catches the JSONDecodeError
        assert result["research_method"] == "error"
        assert result["prospect_research"] == {}


class TestUrlExtraction:
    """Test the URL extraction helper for different input formats."""

    def test_extract_url_from_requirements(self):
        from agents.research_node import _extract_url_from_text
        assert _extract_url_from_text("Check out https://example.com/about for details") == "https://example.com/about"

    def test_extract_bare_domain(self):
        from agents.research_node import _extract_url_from_text
        result = _extract_url_from_text("Their site is johnsonauto.com")
        assert result == "https://johnsonauto.com"

    def test_no_url_returns_none(self):
        from agents.research_node import _extract_url_from_text
        assert _extract_url_from_text("No website here, just a description") is None
