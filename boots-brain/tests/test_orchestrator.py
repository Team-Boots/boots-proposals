import pytest
from unittest.mock import MagicMock, patch, call


@pytest.mark.asyncio
async def test_run_agent_pipeline_completes(mocker):
    """Full pipeline must run without raising, updating agent_runs along the way."""
    mock_db = MagicMock()

    # Stub each node to avoid real API calls — patch where used in orchestrator
    mocker.patch("agents.orchestrator.run_context_node",
                 return_value={"org_context": "React shop", "client_intel": {}, "cold_start": True})
    mocker.patch("agents.orchestrator.run_research_node",
                 return_value={"prospect_research": {}, "research_method": "no_url"})
    mocker.patch("agents.orchestrator.run_strategist",
                 return_value={"strategy": {"positioning": "Test", "key_themes": [],
                                            "pricing_strategy": "fixed-price",
                                            "risks_to_address": [], "tone": "professional"}})
    mocker.patch("agents.orchestrator.run_writer",
                 return_value={"proposal_json": {"project_name": "Test"}, "iteration_count": 1})
    mocker.patch("agents.orchestrator.run_reviewer",
                 return_value={"review_passed": True, "review_gaps": []})
    mocker.patch("agents.orchestrator.run_commit_node", return_value=None)
    mocker.patch("agents.orchestrator.update_agent_run", return_value=None)

    from agents.orchestrator import run_agent_pipeline
    proposal = {
        "id": "p-1", "org_id": "o-1", "client_name": "TechFlow",
        "requirements_context": "React, no Azure", "client_id": None
    }
    await run_agent_pipeline(mock_db, proposal)
    # If it completes without raising, the pipeline is wired correctly


@pytest.mark.asyncio
async def test_orchestrator_logs_failed_status_on_agent_error(mocker):
    """When an agent fails, orchestrator must log a 'failed' status BEFORE re-raising."""
    mock_db = MagicMock()
    logged_statuses = []

    def track_log(db, proposal_id, org_id, status, step, log_entry=None):
        logged_statuses.append(status)

    mocker.patch("agents.orchestrator.update_agent_run", side_effect=track_log)
    mocker.patch("agents.orchestrator.run_context_node",
                 return_value={"org_context": "React shop", "client_intel": {}, "cold_start": True})
    mocker.patch("agents.orchestrator.run_research_node",
                 return_value={"prospect_research": {}, "research_method": "no_url"})
    mocker.patch("agents.orchestrator.run_strategist",
                 side_effect=Exception("529 Overloaded"))

    from agents.orchestrator import run_agent_pipeline
    proposal = {
        "id": "p-1", "org_id": "o-1", "client_name": "TechFlow",
        "requirements_context": "React app", "client_id": None
    }

    with pytest.raises(Exception, match="529 Overloaded"):
        await run_agent_pipeline(mock_db, proposal)

    assert "failed" in logged_statuses, "Orchestrator must log 'failed' status before re-raising agent exceptions"


@pytest.mark.asyncio
async def test_run_agent_pipeline_propagates_exceptions(mocker):
    """Pipeline must propagate exceptions to main.py, which handles brain_status=failed."""
    mock_db = MagicMock()

    mocker.patch("agents.orchestrator.run_context_node",
                 side_effect=Exception("Supabase timeout"))
    mocker.patch("agents.orchestrator.update_agent_run", return_value=None)

    from agents.orchestrator import run_agent_pipeline
    proposal = {
        "id": "p-1", "org_id": "o-1", "client_name": "TechFlow",
        "requirements_context": None, "client_id": None
    }

    # Orchestrator propagates exceptions — main.py poll loop catches them
    # and marks brain_status=failed. This is intentional separation of concerns.
    with pytest.raises(Exception, match="Supabase timeout"):
        await run_agent_pipeline(mock_db, proposal)


@pytest.mark.asyncio
async def test_research_node_called_between_context_and_strategist(mocker):
    """Research node must run after context_node and before strategist."""
    mock_db = MagicMock()
    call_order = []

    def track_context(*args, **kwargs):
        call_order.append("context")
        return {"org_context": "React shop", "client_intel": {}, "cold_start": True}

    def track_research(*args, **kwargs):
        call_order.append("research")
        return {"prospect_research": {"industry": "Auto Repair"}, "research_method": "jina_scrape"}

    def track_strategist(*args, **kwargs):
        call_order.append("strategist")
        return {"strategy": {"positioning": "Test", "key_themes": [],
                              "pricing_strategy": "fixed-price",
                              "risks_to_address": [], "tone": "professional"}}

    mocker.patch("agents.orchestrator.run_context_node", side_effect=track_context)
    mocker.patch("agents.orchestrator.run_research_node", side_effect=track_research)
    mocker.patch("agents.orchestrator.run_strategist", side_effect=track_strategist)
    mocker.patch("agents.orchestrator.run_writer",
                 return_value={"proposal_json": {"project_name": "Test"}, "iteration_count": 1})
    mocker.patch("agents.orchestrator.run_reviewer",
                 return_value={"review_passed": True, "review_gaps": []})
    mocker.patch("agents.orchestrator.run_commit_node", return_value=None)
    mocker.patch("agents.orchestrator.update_agent_run", return_value=None)

    from agents.orchestrator import run_agent_pipeline
    proposal = {
        "id": "p-1", "org_id": "o-1", "client_name": "Johnson Auto",
        "requirements_context": "Need AI phone system", "client_id": None
    }
    await run_agent_pipeline(mock_db, proposal)

    assert call_order == ["context", "research", "strategist"]


@pytest.mark.asyncio
async def test_prospect_research_in_state_when_strategist_runs(mocker):
    """Strategist must receive prospect_research in state after research node runs."""
    mock_db = MagicMock()
    captured_state = {}

    def capture_strategist(state):
        captured_state.update(state)
        return {"strategy": {"positioning": "Test", "key_themes": [],
                              "pricing_strategy": "fixed-price",
                              "risks_to_address": [], "tone": "professional"}}

    mocker.patch("agents.orchestrator.run_context_node",
                 return_value={"org_context": "AI services", "client_intel": {}, "cold_start": True})
    mocker.patch("agents.orchestrator.run_research_node",
                 return_value={"prospect_research": {"industry": "Auto Repair", "services": ["Oil Change"]},
                               "research_method": "jina_scrape"})
    mocker.patch("agents.orchestrator.run_strategist", side_effect=capture_strategist)
    mocker.patch("agents.orchestrator.run_writer",
                 return_value={"proposal_json": {"project_name": "Test"}, "iteration_count": 1})
    mocker.patch("agents.orchestrator.run_reviewer",
                 return_value={"review_passed": True, "review_gaps": []})
    mocker.patch("agents.orchestrator.run_commit_node", return_value=None)
    mocker.patch("agents.orchestrator.update_agent_run", return_value=None)

    from agents.orchestrator import run_agent_pipeline
    proposal = {
        "id": "p-1", "org_id": "o-1", "client_name": "Johnson Auto",
        "requirements_context": "Need AI phone system", "client_id": None
    }
    await run_agent_pipeline(mock_db, proposal)

    assert "prospect_research" in captured_state
    assert captured_state["prospect_research"]["industry"] == "Auto Repair"
    assert captured_state["research_method"] == "jina_scrape"
