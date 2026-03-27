"""
Thin wrapper around OpenAI embeddings API for client intelligence vectors.
Uses text-embedding-3-small (1536 dimensions) to match the Supabase HNSW index.
All errors are caught and logged — never crashes the pipeline.
"""
import logging
from typing import Optional

from openai import OpenAI
from config import settings

logger = logging.getLogger("boots-brain.embeddings")

MODEL = "text-embedding-3-small"
EXPECTED_DIMENSIONS = 1536


def build_intel_text(client_name: str, psychographics: dict, deal_history: list) -> str:
    """
    Concatenate client intelligence fields into a single string for embedding.
    Handles empty dicts/lists gracefully — always returns a non-empty string.
    """
    parts = [f"Client: {client_name}"]

    if psychographics:
        for key, value in psychographics.items():
            if value is not None:
                if isinstance(value, list):
                    parts.append(f"{key}: {', '.join(str(v) for v in value)}")
                else:
                    parts.append(f"{key}: {value}")

    if deal_history:
        for i, deal in enumerate(deal_history, 1):
            if isinstance(deal, dict):
                deal_parts = []
                for key, value in deal.items():
                    if value is not None and key != "proposal_id":
                        if isinstance(value, list):
                            deal_parts.append(f"{key}: {', '.join(str(v) for v in value)}")
                        else:
                            deal_parts.append(f"{key}: {value}")
                if deal_parts:
                    parts.append(f"Deal {i}: {'; '.join(deal_parts)}")

    return "\n".join(parts)


def generate_embedding(text: str) -> Optional[list[float]]:
    """
    Generate a 1536-dim embedding via OpenAI text-embedding-3-small.
    Returns None if openai_api_key is empty or if the API call fails.
    """
    if not settings.openai_api_key:
        logger.debug("Skipping embedding — openai_api_key not configured")
        return None

    try:
        client = OpenAI(api_key=settings.openai_api_key)
        response = client.embeddings.create(model=MODEL, input=text)
        embedding = response.data[0].embedding
        return embedding
    except Exception as e:
        logger.error(f"Embedding generation failed: {e}")
        return None
