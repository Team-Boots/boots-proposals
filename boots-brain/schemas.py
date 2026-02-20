"""Pydantic models for structured AI output in boots-brain."""
from pydantic import BaseModel, Field
from typing import List


class ExtractedService(BaseModel):
    name: str = Field(description="The name of the service (e.g., 'Custom Web Development')")
    description: str = Field(description="A 2-sentence description of what it includes.")
    target_audience: str = Field(description="Who this service is for.")


class CompanyProfile(BaseModel):
    company_name: str
    tone_of_voice: str = Field(description="3-4 adjectives describing the brand's writing style.")
    primary_services: List[ExtractedService] = Field(description="Top 3 services offered.")
    differentiator: str = Field(description="Why they are better than the competition.")
