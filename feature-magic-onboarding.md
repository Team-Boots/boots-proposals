# Feature Specification: Magic Onboarding (AI Website Scraper)

## Overview
We are building a "Magic Onboarding" flow. Instead of forcing new users to manually type out their business services, target audience, and tone of voice, we will ask for their website URL. Our Python backend will scrape the site using Jina Reader, extract the core business DNA using Gemini 1.5 Pro (Structured Output), and push the results to our Next.js frontend in real-time via Supabase.

## AI Assistant Instructions
Please read the three file specifications below. Implement or update these files in our codebase. 
1. Update `schemas.py` with the new Pydantic models.
2. Update `main.py` (FastAPI) to include the new `/onboard_company` background task.
3. Create the `MagicOnboarding.tsx` Next.js component.
4. Once completed, analyze our Next.js routing (e.g., `app/signup/page.tsx` or `app/onboarding/page.tsx`) and integrate `MagicOnboarding.tsx` so users see it immediately after creating an account.

---

### 1. Backend: Update `schemas.py`
Add the following Pydantic models. These define the strict JSON structure Gemini must return after reading the scraped website.

```python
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
2. Backend: Update main.py (FastAPI)
Add this new endpoint and background task. It uses requests to call the Jina Reader API (https://r.jina.ai/), passes the Markdown to Gemini, and saves the result to Supabase. Ensure requests and langchain-google-genai are imported.

Python
import requests
from fastapi import APIRouter, BackgroundTasks
from langchain_google_genai import ChatGoogleGenerativeAI
from schemas import CompanyProfile

# Note: Ensure llm and supabase_client are properly initialized in the actual file.
llm = ChatGoogleGenerativeAI(
    model="gemini-1.5-pro-latest",
    temperature=0.1 
).with_structured_output(CompanyProfile)

async def process_magic_onboarding(org_id: str, url: str, supabase):
    """Background task to scrape and extract company DNA"""
    try:
        # Step 1: Notify UI
        supabase.table("agent_runs").insert({
            "org_id": org_id,
            "status": "thinking",
            "current_step": f"Scraping data from {url}..."
        }).execute()

        # Step 2: Scrape via Jina Reader
        scrape_url = f"[https://r.jina.ai/](https://r.jina.ai/){url}"
        headers = {"Accept": "application/json"}
        response = requests.get(scrape_url, headers=headers)
        
        if response.status_code != 200:
            raise Exception("Could not read website.")
            
        website_markdown = response.json().get("data", {}).get("content", "")

        # Step 3: Notify UI of analysis
        supabase.table("agent_runs").insert({
            "org_id": org_id,
            "status": "thinking",
            "current_step": "Extracting services, tone, and positioning..."
        }).execute()

        # Step 4: AI Extraction
        prompt = f"""
        You are an expert Business Analyst. Read the following website content 
        and extract the company's core profile according to the schema.
        
        WEBSITE CONTENT:
        {website_markdown[:30000]}
        """
        extracted_data = llm.invoke(prompt)

        # Step 5: Save to Org Brain
        supabase.table("org_brain").insert({
            "org_id": org_id,
            "content_type": "company_profile",
            "content_text": extracted_data.json(), # Assuming Pydantic v2 model_dump_json() or v1 json()
            "metadata": {"source_url": url, "type": "auto_extracted"}
        }).execute()

        # Step 6: Notify UI of completion
        supabase.table("agent_runs").insert({
            "org_id": org_id,
            "status": "done",
            "current_step": "Ready for your review!"
        }).execute()

    except Exception as e:
        supabase.table("agent_runs").insert({
            "org_id": org_id,
            "status": "error",
            "current_step": f"Extraction failed: {str(e)}"
        }).execute()

@app.post("/onboard_company")
async def onboard_company(request: dict, background_tasks: BackgroundTasks):
    org_id = request.get("org_id")
    url = request.get("url")
    background_tasks.add_task(process_magic_onboarding, org_id, url, supabase) # Ensure supabase client is passed correctly
    return {"status": "scraping_started", "org_id": org_id}
3. Frontend: Create MagicOnboarding.tsx
Create this Next.js component. It uses Supabase Realtime to stream the agent logs and eventually displays the extracted JSON as an editable form. (Please adjust standard UI components like Card, Input, Button to match our existing component library).

TypeScript
'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase'; // Adjust import path
import { Button } from '@/components/ui/button'; // Adjust import path
import { Input } from '@/components/ui/input'; // Adjust import path
import { Card } from '@/components/ui/card'; // Adjust import path
import { useRouter } from 'next/navigation';

export default function MagicOnboarding({ orgId }: { orgId: string }) {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState<'idle' | 'working' | 'review'>('idle');
  const [logs, setLogs] = useState<{ id: string; step: string }[]>([]);
  const [profile, setProfile] = useState<any>(null);
  
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  useEffect(() => {
    if (status !== 'working') return;

    const runChannel = supabase
      .channel('onboarding-logs')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'agent_runs', filter: `org_id=eq.${orgId}` },
        (payload) => {
          setLogs((prev) => [...prev, { id: payload.new.id, step: payload.new.current_step }]);
        }
      )
      .subscribe();

    const brainChannel = supabase
      .channel('onboarding-result')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'org_brain', filter: `org_id=eq.${orgId}` },
        (payload) => {
          if (payload.new.content_type === 'company_profile') {
            // Parse if it arrives as a string, otherwise use directly
            const parsedProfile = typeof payload.new.content_text === 'string' 
              ? JSON.parse(payload.new.content_text) 
              : payload.new.content_text;
            setProfile(parsedProfile);
            setStatus('review');
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(runChannel);
      supabase.removeChannel(brainChannel);
    };
  }, [status, orgId]);

  const startMagicOnboarding = async () => {
    if (!url) return;
    setStatus('working');
    setLogs([{ id: 'start', step: `Initializing scan of ${url}...` }]);

    // NOTE TO AI: Update this URL if we are routing through a Next.js proxy API
    await fetch('[https://boots-brain.fly.dev/onboard_company](https://boots-brain.fly.dev/onboard_company)', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ org_id: orgId, url: url })
    });
  };

  const handleSave = async () => {
    // In a full implementation, we would send the edited profile back to the DB here
    alert("Brain trained successfully! You are ready to generate proposals.");
    router.push('/dashboard'); 
  };

  if (status === 'idle') {
    return (
      <Card className="max-w-xl mx-auto p-8 text-center space-y-6">
        <h2 className="text-2xl font-bold">Let's build your Business Brain</h2>
        <p className="text-gray-500">
          Enter your website. Boots will read it, analyze your services, and learn your tone of voice in about 30 seconds.
        </p>
        <div className="flex space-x-2">
          <Input 
            placeholder="[https://hello-gorgeous.com](https://hello-gorgeous.com)" 
            value={url} 
            onChange={(e) => setUrl(e.target.value)} 
          />
          <Button onClick={startMagicOnboarding}>Scan Website</Button>
        </div>
      </Card>
    );
  }

  if (status === 'working') {
    return (
      <Card className="max-w-xl mx-auto p-6 bg-slate-950 text-emerald-400 font-mono text-sm h-80 overflow-y-auto shadow-inner">
        <div className="space-y-3">
          <div className="text-slate-400 mb-4">// Boots Onboarding Agent v1.0</div>
          {logs.map((log) => (
            <div key={log.id} className="animate-fade-in-up">
              <span className="text-emerald-500 mr-2">➜</span>
              {log.step}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      </Card>
    );
  }

  if (status === 'review' && profile) {
    return (
      <Card className="max-w-2xl mx-auto p-8 space-y-6">
        <h2 className="text-2xl font-bold text-green-600">Scan Complete!</h2>
        <p className="text-gray-600">Review what Boots learned. Edit anything that isn't quite right.</p>
        
        <div className="space-y-4 text-left">
          <div>
            <label className="font-semibold text-sm">Company Name</label>
            <Input defaultValue={profile.company_name} className="mt-1" />
          </div>
          
          <div>
            <label className="font-semibold text-sm">Tone of Voice</label>
            <Input defaultValue={profile.tone_of_voice} className="mt-1" />
            <p className="text-xs text-gray-500 mt-1">e.g., Professional, witty, clinical</p>
          </div>

          <div className="space-y-3">
            <label className="font-semibold text-sm">Top Services Extracted</label>
            {profile.primary_services?.map((service: any, index: number) => (
              <div key={index} className="p-4 border rounded-md bg-gray-50 space-y-2">
                <Input defaultValue={service.name} className="font-bold" />
                <textarea 
                  className="w-full text-sm p-2 border rounded-md" 
                  defaultValue={service.description}
                  rows={2}
                />
                <Input defaultValue={`Target: ${service.target_audience}`} className="text-sm" />
              </div>
            ))}
          </div>
        </div>

        <Button onClick={handleSave} className="w-full mt-6" size="lg">
          Looks Good, Save to Brain
        </Button>
      </Card>
    );
  }

  return null;
}

***

### How to use this with Claude Code

1. Save that file in your project directory (e.g., `feature-magic-onboarding.md`).
2. Open Claude Code in your terminal.
3. Give it this prompt:

> *"Please read `feature-magic-onboarding.md` and implement the backend and frontend changes requested inside. Let me know if you run into any missing dependencies or schema mismatches."*

**Would you like to review the overall architecture one more time, or are you ready to hand this off to the AI and watch it build?**
