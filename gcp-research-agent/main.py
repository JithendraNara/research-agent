import os
from fastapi import FastAPI, HTTPException, Header
from pydantic import BaseModel
from typing import Optional
from crewai import Agent, Task, Crew, Process, LLM
from crewai_tools import SerperDevTool

# 1. SETUP API
app = FastAPI()

class ResearchRequest(BaseModel):
    topic: str
    gemini_api_key: Optional[str] = None
    serper_api_key: Optional[str] = None

def get_llm(api_key: str):
    """Initialize LLM with provided API key"""
    return LLM(
        model="gemini/gemini-2.0-flash",
        api_key=api_key,
        temperature=0.5
    )

@app.get("/")
def home():
    return {"status": "Agent is awake on Cloud Run!"}

@app.post("/research")
def run_research(request: ResearchRequest):
    # Use provided API keys or fall back to environment variables
    gemini_key = request.gemini_api_key or os.environ.get("GEMINI_API_KEY")
    serper_key = request.serper_api_key or os.environ.get("SERPER_API_KEY")
    
    if not gemini_key:
        raise HTTPException(status_code=400, detail="Gemini API key is required")
    if not serper_key:
        raise HTTPException(status_code=400, detail="Serper API key is required")
    
    # Set Serper API key in environment for the tool
    os.environ["SERPER_API_KEY"] = serper_key
    
    # Initialize LLM and tools with user's keys
    llm = get_llm(gemini_key)
    search_tool = SerperDevTool()
    
    # 2. DEFINE AGENTS
    researcher = Agent(
        role='Analyst',
        goal=f'Find detailed facts about {request.topic}',
        backstory='You are a rigorous researcher.',
        tools=[search_tool],
        llm=llm,
        verbose=True
    )
    
    writer = Agent(
        role='Writer',
        goal='Summarize findings into a memo',
        backstory='You write clear, executive summaries.',
        llm=llm,
        verbose=True
    )

    # 3. DEFINE TASKS
    task1 = Task(
        description=f'Search for the latest info on {request.topic}.',
        agent=researcher,
        expected_output='Key facts list'
    )
    
    task2 = Task(
        description='Write a summary based on the research.',
        agent=writer,
        expected_output='A 2-paragraph summary.'
    )

    # 4. EXECUTE
    crew = Crew(agents=[researcher, writer], tasks=[task1, task2])
    result = crew.kickoff()
    
    return {"result": str(result)}

# For local testing
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080)
