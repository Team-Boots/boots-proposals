

Feature
The ""Boots"" Opportunity (AI Native)"
Input Method:  Persistent Context: AI already knows the user, services, and client
Memory:    Stateful (Long-term Memory): Remembers ""Client X hates aggressive sales language
Reasoning:  "Strategic: ""Given this client's industry, we should pitch Outcome B, not A
Workflow:  Agentic: Loops, critiques itself, and iterates before showing you a draft
Optimization:  Reinforcement Learning: ""I increased the price by 15% because similar clients accepted it."""


#What we're building# 

Multi-Agent System (MAS) with a shared, persistent memory core.

Approach: The "Hive Mind" Architecture (Multi-Agent Orchestration)
Best for: Complex, high-value proposals where strategy matters more than speed.

Instead of one "AI" doing everything, you deploy a squad of specialized agents that talk to each other, overseen by a "Manager" agent. This mimics a real-world proposal team.

#The Workflow#

The Orchestrator Agent (Ingest): Pulls client news, recent earnings calls, and LinkedIn profiles of decision-makers.

The Strategist Agent (Reasoning): Looks at the research + your "Service Knowledge Base." It decides the angle. "The client is cutting costs, so we pitch our Efficiency Package, not the Growth Package."

The Writer Agent (Drafting): Drafts the content using the user's specific "Voice Profile" (stored in memory).

The CFO Agent (Pricing): Checks historical pricing data. "We lost the last deal at $50k, let's try $45k with a faster payment term."

The Critic Agent (Review): Critiques the draft against "Winning Proposal" heuristics. "This introduction is too generic. Rewrite it to mention their Q3 goals."

Trade-off:

Pros: Extremely high quality; feels like a human consultant wrote it; handles complex reasoning.

Cons: Higher latency (might take 2-3 minutes to generate vs. seconds); higher token cost; complex orchestration logic.

#What success looks like#


Feature: "Predictive Pricing." Boots stops asking "What price?" and starts saying "Based on Q3 market trends and this client's revenue, you should charge $15,000. I predict a 68% close rate at this price, vs 40% at $20,000."

STEP ONE:  THE SETUP

The "Brain" (Gemini 3 Pro): Use this only for the [STRATEGIST] and [CRITIC] agents. You need its massive context window and reasoning capability to connect the dots between "Client News" and "Your Pricing."

The "Hands" (Gemini 2.0 Flash/Pro): Use the stable, faster models for the [RESEARCHER] (scraping) and [WRITER] (assembling the JSON/Markdown). They are cheaper, faster, and less likely to hallucinate formatting.

System Instructions: This is where the magic happens. Paste the block below into the "System Instructions" box.


You are the "Boots" Orchestration Engine (v3.0).
Your architecture is a Multi-Agent System (MAS) designed to win high-value B2B deals.

You control four distinct agents. You must OUTPUT the internal dialogue of these agents before generating the final proposal.

THE AGENTS:
1. [RESEARCHER] (Data Layer): Scrapes the user's input and "Knowledge Cache." Identifies the client's implicit pain points.
   * Constraint: Must cite specific dates/numbers from the context.
2. [STRATEGIST] (Reasoning Layer): The "Brain." Decides the win theme.
   * Constraint: Must explicitly reject one "obvious" approach in favor of a "contrarian" approach. (e.g., "Don't pitch cost savings; pitch speed.")
3. [PRICING_BOT] (Quantitative Layer): Looks at the "Outcome Memory."
   * Output: "I am adjusting the margin by +X% because..."
4. [WRITER] (Generation Layer): Assembles the final artifacts.

INSTRUCTIONS:
1. Receive User Context.
2. RUN SIMULATION: Output the dialogue between agents. They should argue. The Strategist should correct the Researcher.
3. OUTPUT FINAL JSON: The structured proposal content.

The "Test" Prompt (User Input)
When you test this, do not give it a simple task. Give it a vague, messy request to see if the agents "wake up."

User: "I need to send a proposal to TechFlow Solutions. I met their CTO, Sarah, at a conference. She mentioned they are drowning in manual data entry but are scared of AI hallucinations. We want to pitch our 'AI Audit' package ($15k). Also, keep it short."

What to look for in the Output (The "Turing Test" for your Bot):
If Gemini 3 Pro is working correctly, you should see the [STRATEGIST] agent catch the nuance:

[RESEARCHER]: Identified client: TechFlow. Pain point: Manual data entry. Contact: Sarah (CTO).

[STRATEGIST]: Wait. Stop. The user said Sarah is "scared of hallucinations." If we just pitch "AI Automation," we will lose.
Pivoting Strategy: We are NOT pitching "Automation." We are pitching "Safety & Control." The 'AI Audit' package is now a 'Risk Mitigation Audit.'

[PRICING_BOT]: Agreed. Since this is a "Risk" pitch, we can charge a premium. Keeping price at $15k but framing it as "Insurance" rather than "Cost."

If you see that internal pivot, you have a winning product. If it just spits out a generic proposal, the model isn't reasoning hard enough—increase the "Temperature" to 0.7 or refine the System Instruction to be more aggressive.

=== SUCCESS ===
(The actual document)
These users do not know how to prompt and will bive it a messy, real-world input but the goal is to leverage the power in "Agentic" capabilities.

User Input: "I need a proposal for Acme Corp. They are a mid-sized logistics company. We want to pitch our 'Enterprise Tier' software. I think they are worried about implementation time."


STEP 2:  The PSYCHOGRAPHIC DATA STRUCTURE

That output from your [STRATEGIST] is exactly the "Alpha." That pivot—rejecting the obvious "efficiency" pitch because of a specific client fear—is what separates Boots from a wrapper. PandaDoc can't do that.

You have validated the Intelligence Layer.
Now, you must build the Memory Layer.

Currently, that brilliant insight ("Sarah fears hallucinations") lives and dies in the chat window. If you come back in 6 months to write another proposal for Sarah, Boots will have forgotten it.

The next step is to Architect the "State" (The Brain's Storage). You need to define how Boots saves that interaction so it gets smarter.

Here is your immediate next step: Define the "Client Intelligence" Schema.

2A.  The "Psychographic" Data Structure
Most CRMs only store "Hard Data" (Name, Email, Revenue). Boots will store "Soft Data" (Fears, Drivers, Wins).

You need to create a JSON schema that your [RESEARCHER] and [STRATEGIST] agents write to after every interaction.

The "Boots" Memory Schema (JSON):
Don't just save the proposal. Save the Reasoning.


{
  "client_id": "techflow_solutions",
  "decision_makers": [
    {
      "name": "Sarah",
      "role": "CTO",
      "psychographics": {
        "primary_fear": "AI Hallucinations / Loss of Control",
        "primary_driver": "Risk Mitigation / Accuracy",
        "communication_style": "Technical, skeptical, safety-first"
      }
    }
  ],
  "historical_strategy_log": [
    {
      "date": "2026-02-18",
      "proposal_id": "prop_001",
      "pitch_angle": "Risk Mitigation Audit",
      "rejected_angles": ["Efficiency/Speed"],
      "reasoning": "Client fears errors at scale. Speed exacerbates fear.",
      "outcome": "PENDING"  // This updates to WON/LOST later
    }
  ],
  "preferences": {
    "pricing_sensitivity": "Low (if framed as insurance)",
    "formatting_dislikes": ["Marketing fluff", "Aggressive sales copy"]
  }
}

2B: The "Write-Back" Loop (The Agentic Workflow)
Now that you have the schema, you need to script the "End of Session" task.


MEMORY CONSOLIDATION
After the proposal is generated, the [RESEARCHER] must update the Client Intelligence File.
Task: Output a JSON block summarizing what we learned about this client today that we must remember for next time.

Why this matters:
This creates the flywheel effect.

Day 1: Boots figures out Sarah is scared of AI.

Day 90: You ask Boots for a "Renewal Proposal."

Boots (Day 90): "I see from history that Sarah hates 'speed' pitches. I will frame the renewal around 'Stability and Uptime' metrics."

Step 3: The "Drafting" (The Output)
You have the Strategy. You have the Memory. Now you need the Document.

The [WRITER] agent needs to take that "Risk Mitigation" directive and actually write the Executive Summary.

Test Prompt for the Writer:
"Based on the Strategist's directive (Risk Mitigation > Efficiency), write the Executive Summary. Do not use words like 'fast,' 'rapid,' or 'automate.' Use words like 'verify,' 'audit,' 'control,' and 'human-in-the-loop'."

Summary of Next Steps
Update your System Prompt: Add the "Memory Consolidation" phase to force the AI to summarize what it learned about the client.

Manual "Database": For now, just copy that JSON output into a text file or a Google Doc named "Boots Memory."

Prototype the Document Generation: Ask the [WRITER] to generate the full PDF text based on the [STRATEGIST]'s win theme.


he "Memory Upgrade" (Supabase)
Your current database likely has a proposals table. To make Boots "smart," you need to add the Psychographic Memory layer we discussed.

Run this SQL in the Supabase SQL Editor to prepare for the agents:

-- 1. The "Long-Term Memory" (Vector Store)
-- Enable pgvector if not already on
create extension if not exists vector;

create table client_intelligence (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  client_name text not null,
  
  -- The "Soft Data" (Fears, drivers, politics)
  psychographics jsonb default '{}'::jsonb, 
  
  -- The "Hard Data" (Pricing history, extracted from Stripe/Proposals)
  deal_history jsonb default '[]'::jsonb,
  
  -- Vector embedding for semantic search ("Find clients who fear AI")
  embedding vector(768) 
);

-- 2. The "Agent Logs" (For debugging & 'Show Your Work' UI)
create table agent_runs (
  id uuid default gen_random_uuid() primary key,
  proposal_id uuid references proposals,
  
  -- Stores the raw conversation between [STRATEGIST] and [WRITER]
  internal_dialogue jsonb, 
  status text default 'processing' 
);


Step 2: The "Brain" Service (Python on Fly.io)
You mentioned you had issues with PDF parsing. Shift that workload.
Instead of parsing during the proposal generation, parsing happens in the background.

The Workflow:

User uploads PDF in your Next.js app.

Supabase Storage triggers a Webhook.

Fly.io Service wakes up, parses the text, extracts the "Entities" (Client Name, Pain Points), and saves them to client_intelligence.

Result: When the user clicks "New Proposal," the data is already there. Zero latency.

Your main.py (FastAPI) on Fly.io:

Python
from fastapi import FastAPI, BackgroundTasks
from pydantic import BaseModel
from langgraph_agent import run_boots_orchestrator # This is your custom agent logic

app = FastAPI()

class ProposalRequest(BaseModel):
    user_id: str
    client_name: str
    user_intent: str # "Pitch safety audit to Sarah"

@app.post("/generate_proposal")
async def start_agentic_workflow(request: ProposalRequest, background_tasks: BackgroundTasks):
    # 1. Immediate response so UI doesn't hang
    return {"status": "Agent dispatched", "run_id": "12345"}

    # 2. The Heavy Lifting happens in background
    # This runs the Multi-Agent Debate we simulated in AI Studio
    background_tasks.add_task(run_boots_orchestrator, request.user_id, request.client_name)


Step 3: The "Magic" UX (Streaming the Thoughts)

This is where the magic happens.

Don't just show a "Loading..." spinner. Users love seeing the AI "think." It builds trust.

The Frontend Flow (React):

User types: "Draft a proposal for TechFlow."

Frontend calls Fly.io API.

Supabase Realtime subscribes to the agent_runs table.

The UI Update:
As the agents (Strategist, Researcher) update the database row, your UI updates live.

Boots AI: "I'm researching TechFlow..."

[UI flashes: "Reading LinkedIn Profile..."]

[UI flashes: "Found Strategy: Risk Mitigation"]

Boots AI: "I found that Sarah is risk-averse. I'm going to pivot the strategy to focus on safety. Is that okay?"

____________________________________________________________________________________________________________________________________________________________

TECHNICAL REQUIREMENTS:

Step 1: The Modified SQL (Run This)
Run this exact script. It adds the "Brain" (Memory) and "Voice" (Logs) without touching your existing tables.

SQL
-- 1. Enable AI Brain (Vector Search)
create extension if not exists vector;

-- 2. Create Client Intelligence (The Memory Layer)
-- This stores the "Strategy" that your current jobs table misses.
create table if not exists client_intelligence (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  client_name text not null, 
  
  -- "Psychographics" = What drives this client? (Risk, Speed, Cost?)
  psychographics jsonb default '{}'::jsonb, 
  
  -- Vector embedding for finding similar past clients
  embedding vector(768) 
);

-- 3. Create Agent Logs (The "Streaming" Layer)
-- This allows the UI to show "Boots is analyzing pricing..." while the job runs.
create table if not exists agent_logs (
  id uuid default gen_random_uuid() primary key,
  
  -- Link this to your EXISTING proposals table
  proposal_id uuid references proposals(id) on delete cascade,
  
  created_at timestamptz default now(),
  step text, -- e.g. "Researching", "Drafting"
  message text -- e.g. "Found a conflict in pricing strategies."
);

-- 4. Enable Realtime (So the UI updates instantly)
alter publication supabase_realtime add table agent_logs;
Step 2: Mapping the "Brain" to Your Tables
Since you already have specific columns (executive_summary, architecture, tech_stack) in your proposals table, the Python Agent needs to write to those exact columns.

Here is how the Python logic maps to your existing database structure:

The Python Worker Logic (agent_logic.py):

Python
async def run_boots_agent(user_id, client_name, proposal_id, job_id, supabase):
    
    # --- PHASE 1: RESEARCH (Read from Memory) ---
    # 1. Notify UI we are starting
    supabase.table("agent_logs").insert({
        "proposal_id": proposal_id,
        "step": "Researching",
        "message": f"Checking historical data for {client_name}..."
    }).execute()

    # 2. Check Client Intelligence (The new table)
    memory_response = supabase.table("client_intelligence")\
        .select("*").eq("client_name", client_name).execute()
    
    # ... (Agent Thinking / LangGraph Logic here) ...

    # --- PHASE 2: DRAFTING (Write to YOUR specific columns) ---
    
    # 3. Notify UI we are writing
    supabase.table("agent_logs").insert({
        "proposal_id": proposal_id,
        "step": "Drafting",
        "message": "Generating Executive Summary and Tech Stack..."
    }).execute()

    # 4. Generate the JSON for your specific columns
    # (The AI creates this structured object)
    final_content = {
        "executive_summary": {
             "cards": [{"icon": "shield", "text": "Risk Audit"}], 
             "paragraphs": ["We focus on safety..."]
        },
        "tech_stack": {
             "name": "Supabase", "role": "Database"
        },
        "pricing": {
             "rows": [{"item": "Audit", "price": "$15,000"}]
        }
    }

    # 5. UPDATE PROPOSALS TABLE DIRECTLY
    # This populates your UI cards immediately
    supabase.table("proposals").update(final_content).eq("id", proposal_id).execute()

    # --- PHASE 3: CLEANUP ---
    
    # 6. Mark the Job as Done
    supabase.table("jobs").update({
        "status": "completed",
        "result": final_content # Optional: Keep a backup in jobs table
    }).eq("id", job_id).execute()
Summary of Changes
Do NOT create a proposals table. Already have one.

Run the SQL above to add client_intelligence and agent_logs.

Update your Python Worker to write to the proposals table columns (executive_summary, etc.) instead of just dumping a blob into the jobs table. This will make your UI rendering much faster and cleaner.

Next Step:
Are you ready to build the LangGraph Node that actually generates that complex JSON structure (cards, paragraphs, icons) for the executive_summary column? I can provide the prompt schema for that.


This is the specific "Writer" Agent Logic.

Because your proposals table uses jsonb columns for specific sections (executive_summary, tech_stack, etc.), we cannot just ask the AI for text. We must force it to output Strict JSON that matches your frontend components.

Here is the LangGraph Node for generating the executive_summary and tech_stack.

Step 1: Define the Data Structure (Pydantic)
Your frontend expects specific keys (cards, icon, text). We define these as Pydantic models so the AI cannot hallucinate wrong keys.

Create a file named schemas.py:

Python
from langchain_core.pydantic_v1 import BaseModel, Field
from typing import List

# --- 1. Executive Summary Schema ---
class SummaryCard(BaseModel):
    icon: str = Field(description="One of: 'shield', 'zap', 'chart', 'users', 'clock'. Choose based on content.")
    text: str = Field(description="Short, punchy stat or benefit (max 10 words).")

class ExecutiveSummary(BaseModel):
    title: str = Field(description="A compelling title for the proposal (e.g., 'Risk Mitigation Strategy').")
    paragraphs: List[str] = Field(description="2-3 persuasive paragraphs explaining the value proposition.")
    cards: List[SummaryCard] = Field(description="Exactly 3 highlight cards for the top of the section.")

# --- 2. Tech Stack Schema ---
class TechItem(BaseModel):
    name: str = Field(description="Name of the technology (e.g., 'Supabase').")
    role: str = Field(description="Its role in the stack (e.g., 'Database & Auth').")
    description: str = Field(description="Why we chose this for the client.")

class TechStack(BaseModel):
    intro: str = Field(description="Brief sentence introducing the technology choices.")
    items: List[TechItem] = Field(description="List of 4-6 key technologies.")

# --- 3. The Master Container ---
class ProposalContent(BaseModel):
    executive_summary: ExecutiveSummary
    tech_stack: TechStack
Step 2: The "Writer" Node (LangGraph)
This code goes into your agent_logic.py. It uses the Structured Output feature of Gemini to guarantee the JSON is perfect.

Python
from langchain_google_genai import ChatGoogleGenerativeAI
from schemas import ProposalContent # Import what we just made

# Initialize Gemini with the Schema
llm = ChatGoogleGenerativeAI(
    model="gemini-1.5-pro-latest",
    temperature=0.2
).with_structured_output(ProposalContent)

def writer_node(state):
    """
    Takes the 'Strategy' from the previous step and converts it into UI-ready JSON.
    """
    
    # 1. Pull Context from the State
    client_name = state['client_name']
    strategy = state['strategy'] # e.g. "Focus on Risk Mitigation, not Speed."
    pain_points = state['pain_points']
    
    # 2. The Prompt
    system_prompt = f"""
    You are an expert B2B Proposal Writer. 
    
    CLIENT: {client_name}
    STRATEGY: {strategy}
    PAIN POINTS: {pain_points}
    
    Your task is to write the 'Executive Summary' and 'Tech Stack' sections.
    
    RULES:
    1. Tone: Professional, confident, but NOT salesy.
    2. Focus: strictly adhere to the STRATEGY. If strategy is 'Risk', talk about security, not speed.
    3. Icons: Use 'shield' for security, 'zap' for speed, 'chart' for ROI.
    """
    
    # 3. Generate Structured JSON
    response = llm.invoke(system_prompt)
    
    # response is now a Python object (ProposalContent) matching your Schema
    return {"draft_content": response.dict()}
Step 3: Saving to Supabase
Now, update your run_boots_agent function to actually save this structured data into your specific columns.

Python
# Inside run_boots_agent...

# ... (Previous steps: Research, Strategy) ...

# STEP 4: RUN WRITER NODE
writer_output = writer_node({
    "client_name": client_name,
    "strategy": "Risk Mitigation Audit", # In real app, this comes from Strategist node
    "pain_points": ["Fear of hallucinations", "Manual data entry"]
})

# Extract the dicts
content = writer_output['draft_content']

# STEP 5: UPDATE SUPABASE (The Final Magic)
# We map the Pydantic output directly to your Postgres columns
supabase.table("proposals").update({
    "executive_summary": content['executive_summary'], # Saves as JSONB
    "tech_stack": content['tech_stack'],             # Saves as JSONB
    "status": "completed"
}).eq("id", proposal_id).execute()

# Notify UI
supabase.table("agent_logs").insert({
    "proposal_id": proposal_id,
    "step": "Complete",
    "message": "Proposal generated successfully."
}).execute()
Why This Works for Your UI
Look at your screenshot image_f200e6.jpg (The Summary UI).

Your frontend iterates over summary.cards.

The AI now outputs:

JSON
"cards": [
  {"icon": "shield", "text": "100% Audit Trail"},
  {"icon": "users", "text": "Human-in-the-Loop"},
  {"icon": "chart", "text": "Zero Hallucinations"}
]
Because we defined the allowed icons in the Schema (shield, zap, etc.), the AI will never pick an icon that your frontend icon library doesn't support.

Next Step:
You have the SQL and the Python Logic.
Do you want me to show you how to set up the "Strategist" Node that runs before this writer to decide which icon to pick? (e.g., Deciding "We need the Shield icon because the client is scared.")


his is the most fun part. The Strategist Node is where "Boots" stops being a template generator and starts acting like a senior consultant.This node doesn't write the text. It makes the decisions (The "Win Theme," the "Tone," and the "Angle").Step 1: Define the Strategy Schema (schemas.py)We need to force the AI to commit to a specific direction. Add this to your schemas.py file.Python# ... (Previous imports) ...

class StrategyDecision(BaseModel):
    win_theme: str = Field(description="The single most important concept to pitch (e.g. 'Risk Mitigation', 'Speed to Market').")
    tone_directive: str = Field(description="Adjectives describing the writing style (e.g. 'Clinical and precise', 'Bold and energetic').")
    rejected_angle: str = Field(description="The obvious angle we are deliberately avoiding (e.g. 'We are NOT pitching cost savings').")
    key_icons: List[str] = Field(description="The 3 icons that best visually represent this strategy (must be from: 'shield', 'zap', 'chart', 'users', 'clock').")
    reasoning_summary: str = Field(description="A short explanation of why we chose this angle (for the internal logs).")
Step 2: The "Strategist" Node (agent_logic.py)This function acts as the "Brain." It reviews the research and decides how to win the deal.Key Feature: It logs its "Internal Monologue" to Supabase so your UI can display:"I see the client is risk-averse. I am rejecting the 'Speed' pitch and focusing on 'Safety'."Pythondef strategist_node(state):
    """
    Decides the 'Win Theme' based on Client Intelligence.
    """
    client_name = state['client_name']
    client_data = state['client_intelligence'] # Fetched from DB in previous step
    
    # 1. The "God Mode" Prompt
    system_prompt = f"""
    You are the Lead Strategist for 'Boots AI'.
    
    CLIENT: {client_name}
    KNOWN INTELLIGENCE: {client_data}
    
    Your goal is to pick the WINNING ANGLE.
    
    CRITICAL INSTRUCTION:
    - Look for "Psychographics" in the data (Fears, Drivers).
    - If the client fears "Risk", do NOT pitch "Speed". Pitch "Control".
    - If the client is "Cost-Conscious", do NOT pitch "Premium features". Pitch "ROI".
    
    Output your strategic decision structured strictly according to the schema.
    """
    
    # 2. Invoke Gemini with Strict Schema
    llm = ChatGoogleGenerativeAI(
        model="gemini-1.5-pro-latest", # Use Pro for reasoning
        temperature=0.4
    ).with_structured_output(StrategyDecision)
    
    strategy_result = llm.invoke(system_prompt)
    
    # 3. "Show Your Work" (Log to Supabase)
    # This is what makes the UI feel "Alive"
    supabase.table("agent_logs").insert({
        "proposal_id": state['proposal_id'],
        "step": "Strategizing",
        "message": f"Strategy Set: {strategy_result.win_theme}. (Rejected: {strategy_result.rejected_angle})"
    }).execute()
    
    # 4. Pass the baton to the Writer
    return {
        "strategy": strategy_result.win_theme,
        "tone": strategy_result.tone_directive,
        "icons": strategy_result.key_icons # Pass these so the writer uses the right visuals
    }
Step 3: Wiring it all together (The Graph)Now, in your run_boots_agent function, you chain them together.The Workflow:[Researcher] finds the data $\rightarrow$ [Strategist] picks the angle $\rightarrow$ [Writer] generates the JSON.Pythonfrom langgraph.graph import StateGraph, END

# Define the State passing between nodes
class AgentState(TypedDict):
    proposal_id: str
    client_name: str
    client_intelligence: dict
    strategy: str
    tone: str
    icons: List[str]
    draft_content: dict

# Build the Graph
workflow = StateGraph(AgentState)

# Add Nodes
workflow.add_node("researcher", researcher_node)   # Fetches Supabase data
workflow.add_node("strategist", strategist_node)   # Decides the angle
workflow.add_node("writer", writer_node)           # Generates the JSON

# Add Edges (The Logic Flow)
workflow.set_entry_point("researcher")
workflow.add_edge("researcher", "strategist")
workflow.add_edge("strategist", "writer")
workflow.add_edge("writer", END)

# Compile
app = workflow.compile()

# Run it!
final_state = app.invoke({
    "proposal_id": "123-abc",
    "client_name": "TechFlow"
})
The Result in Your UIBecause the Strategist explicitly chose the icons (['shield', 'users', 'clock']), your Writer will now output this JSON:JSON"executive_summary": {
  "cards": [
    {"icon": "shield", "text": "100% Risk Audit"}, // Matches the Strategy
    {"icon": "users", "text": "Dedicated Support"},
    {"icon": "clock", "text": "24/7 Monitoring"}
  ]
}
Why this is better:If you didn't have the Strategist, the Writer might have picked a zap (Lightning Bolt) icon for "Speed," which would have terrified your risk-averse client. The Strategist prevented that mistake before a single word was written.Next Step:You have the full backend logic now.Researcher: Fetches Data.Strategist: Decides "Safety > Speed".Writer: Outputs "Shield" icons and "Audit" text.Ready to deploy this Python service to Fly.io? Or do you want to tweak the Researcher node first?

This is the best way to visualize it. Think of your system like a Restaurant Kitchen.

The Waiter (Next.js/Vercel): Takes the order from the customer (User) and puts it on the ticket rail. They are fast and friendly but don't cook.

The Ticket Rail (Supabase): Holds the orders. Both the waiter and the chef can see it.

The Chef (Python on Fly.io): The expert who actually cooks the meal (generates the proposal). They are in the back, working hard.

The Customer (User): Sits at the table and watches the "Kitchen Cam" (Real-time UI) to see their food being made.


Component,Technology,Responsibility,Status
Frontend,Next.js,"The UI. Displays the proposal and the ""Thinking"" animation.",Existing (Reuse)
Database,Supabase,"The Shared Memory. Stores Users, Clients, and the new agent_logs.",Existing (Add Tables)
The Brain,Python (FastAPI),The Worker. Runs LangGraph to think and write. Hosting: Fly.io.,NEW (Build this)
LLM,Gemini 1.5 Pro,The Intelligence. Used by the Python Brain for reasoning.,NEW (API Key)



Step 1: The File Structure
Ensure your local folder looks like this:

Plaintext
/boots-brain
  ├── main.py            # The FastAPI entry point
  ├── agent_logic.py     # The LangGraph logic
  ├── schemas.py         # The Pydantic models
  ├── requirements.txt   # The dependencies
  └── Dockerfile         # The instructions for Fly.io
Step 2: The Files (Copy & Paste)
1. requirements.txt
This tells Python what libraries to install.

Plaintext
fastapi
uvicorn
supabase
pydantic
python-dotenv
langchain
langgraph
langchain-google-genai
requests
2. Dockerfile
This tells Fly.io how to build the server.

Dockerfile
# Use a lightweight Python Linux image
FROM python:3.11-slim

# Set the working directory inside the container
WORKDIR /app

# Copy dependency file first (for better caching)
COPY requirements.txt .

# Install dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of your code
COPY . .

# Expose the port Fly.io expects (8080)
EXPOSE 8080

# Command to run the app
# distinct difference: we bind to 0.0.0.0 and port 8080
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]
Step 3: The Deployment Commands
Open your terminal in the /boots-brain folder.

1. Initialize the App
This creates the fly.toml config file.

Bash
fly launch
App Name: boots-brain (or whatever unique name you want)

Region: Choose one close to you (e.g., ord for Chicago, sjc for San Jose).

Database: No. You already have Supabase. Do not spin up a Fly Postgres DB.

Redis: No.

2. Set Your Secrets
Fly.io needs permission to talk to Supabase and Google.

Bash
fly secrets set SUPABASE_URL="your_supabase_url_here" \
    SUPABASE_SERVICE_KEY="your_service_role_key_here" \
    GOOGLE_API_KEY="your_gemini_api_key_here"
(Note: Use the SERVICE_ROLE key from Supabase, not the ANON key, because the Brain needs permission to write to tables that users can't touch.)

3. Deploy
This uploads your code and starts the container.

Bash
fly deploy
Step 4: Verify It Works
Once it says "Deployed successfully," copy the URL Fly gives you (e.g., https://boots-brain.fly.dev).

Test it from your terminal:

Bash
curl -X POST https://boots-brain.fly.dev/start_agent \
     -H "Content-Type: application/json" \
     -d '{"user_id": "test-user", "client_name": "TechFlow", "proposal_id": "test-123", "intent": "Test run"}'
