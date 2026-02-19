import pytest
from unittest.mock import AsyncMock, MagicMock, patch


@pytest.mark.asyncio
async def test_claim_returns_none_when_queue_empty(mocker):
    """When no proposals are queued, claim must return None (not raise)."""
    mock_db = mocker.MagicMock()
    mock_db.rpc.return_value.execute.return_value.data = None

    from db import claim_next_proposal
    result = await claim_next_proposal(mock_db)
    assert result is None


@pytest.mark.asyncio
async def test_claim_returns_proposal_when_queued(mocker):
    """When a queued proposal exists, claim must return its data dict."""
    mock_db = mocker.MagicMock()
    mock_db.rpc.return_value.execute.return_value.data = [
        {"id": "abc-123", "org_id": "org-1", "requirements_context": "React, no Azure", "client_id": None}
    ]

    from db import claim_next_proposal
    result = await claim_next_proposal(mock_db)
    assert result is not None
    assert result["id"] == "abc-123"
