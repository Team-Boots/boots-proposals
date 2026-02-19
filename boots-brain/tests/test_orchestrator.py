import pytest
from unittest.mock import MagicMock, patch


@pytest.mark.asyncio
async def test_run_agent_pipeline_completes(mocker):
    """Full pipeline must run without raising, updating agent_runs along the way."""
    mock_db = MagicMock()

    # Stub each node to avoid real API calls — patch where used in orchestrator
    mocker.patch("agents.orchestrator.run_context_node",
                 return_value={"org_context": "React shop", "client_intel": {}, "cold_start": True})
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
