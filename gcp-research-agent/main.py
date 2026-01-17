import os
import asyncio
from concurrent.futures import ThreadPoolExecutor
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from crewai import Agent, Task, Crew, LLM
from crewai_tools import SerperDevTool

# 1. SETUP API
app = FastAPI()

# Perspective configurations for multi-agent research
PERSPECTIVES = [
    {"role": "Technical Analyst", "icon": "🔬", "focus": "scientific research, technical implementation, methodologies, and innovations"},
    {"role": "Business Analyst", "icon": "💼", "focus": "market trends, industry adoption, key players, and financial implications"},
    {"role": "Social Analyst", "icon": "🌍", "focus": "societal impact, public perception, and ethical considerations"},
    {"role": "Trends Analyst", "icon": "📈", "focus": "historical context, current trends, and trajectory"},
    {"role": "Practical Analyst", "icon": "🛠️", "focus": "real-world applications, case studies, and implementation strategies"},
    {"role": "Regulatory Analyst", "icon": "⚖️", "focus": "laws, regulations, compliance requirements, and policy implications"},
    {"role": "Regional Analyst", "icon": "🗺️", "focus": "geographic variations, regional adoption patterns, and local factors"},
    {"role": "Future Analyst", "icon": "🔮", "focus": "predictions, emerging developments, and future outlook"},
]

class ApiKeyPair(BaseModel):
    gemini_api_key: str
    serper_api_key: str
    label: Optional[str] = None

class ResearchRequest(BaseModel):
    topic: str
    gemini_api_key: Optional[str] = None
    serper_api_key: Optional[str] = None

class MultiAgentResearchRequest(BaseModel):
    topic: str
    api_keys: List[ApiKeyPair]

def get_llm(api_key: str):
    """Initialize LLM with provided API key"""
    return LLM(
        model="gemini/gemini-2.0-flash",
        api_key=api_key,
        temperature=0.5
    )

def run_single_perspective(topic: str, perspective: dict, gemini_key: str, serper_key: str) -> dict:
    """Run research from a single perspective"""
    try:
        # Set Serper API key for this thread
        os.environ["SERPER_API_KEY"] = serper_key
        
        llm = get_llm(gemini_key)
        search_tool = SerperDevTool()
        
        researcher = Agent(
            role=perspective["role"],
            goal=f'Research {perspective["focus"]} about: {topic}',
            backstory=f'You are an expert {perspective["role"]} specializing in {perspective["focus"]}. Provide detailed, factual analysis.',
            tools=[search_tool],
            llm=llm,
            verbose=True
        )
        
        task = Task(
            description=f'Research and analyze {perspective["focus"]} related to: {topic}. Provide key findings, data, and insights.',
            agent=researcher,
            expected_output=f'Detailed analysis of {perspective["focus"]} with key facts and insights.'
        )
        
        crew = Crew(agents=[researcher], tasks=[task])
        result = crew.kickoff()
        
        return {
            "perspective": perspective["role"],
            "icon": perspective["icon"],
            "focus": perspective["focus"],
            "result": str(result),
            "success": True,
            "api_calls": 5  # Estimated calls per perspective
        }
    except Exception as e:
        return {
            "perspective": perspective["role"],
            "icon": perspective["icon"],
            "focus": perspective["focus"],
            "result": f"Error: {str(e)}",
            "success": False,
            "api_calls": 1
        }

@app.get("/")
def home():
    return {"status": "Agent is awake on Cloud Run!", "version": "2.0", "multi_agent": True}

@app.post("/research")
def run_research(request: ResearchRequest):
    """Standard single-agent research"""
    gemini_key = request.gemini_api_key or os.environ.get("GEMINI_API_KEY")
    serper_key = request.serper_api_key or os.environ.get("SERPER_API_KEY")
    
    if not gemini_key:
        raise HTTPException(status_code=400, detail="Gemini API key is required")
    if not serper_key:
        raise HTTPException(status_code=400, detail="Serper API key is required")
    
    os.environ["SERPER_API_KEY"] = serper_key
    
    llm = get_llm(gemini_key)
    search_tool = SerperDevTool()
    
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

    crew = Crew(agents=[researcher, writer], tasks=[task1, task2])
    result = crew.kickoff()
    
    return {
        "result": str(result),
        "mode": "standard",
        "api_calls": 7  # Estimated
    }

@app.post("/research/multi-agent")
def run_multi_agent_research(request: MultiAgentResearchRequest):
    """Multi-agent research using multiple API keys in parallel"""
    if not request.api_keys or len(request.api_keys) < 1:
        raise HTTPException(status_code=400, detail="At least one API key pair is required")
    
    num_agents = min(len(request.api_keys), len(PERSPECTIVES))
    perspectives_to_use = PERSPECTIVES[:num_agents]
    
    # Run perspectives in parallel using ThreadPoolExecutor
    results = []
    total_api_calls = 0
    key_usage = {}  # Track calls per key
    
    with ThreadPoolExecutor(max_workers=num_agents) as executor:
        futures = []
        for i, perspective in enumerate(perspectives_to_use):
            key_pair = request.api_keys[i]
            key_label = key_pair.label or f"Key {i+1}"
            
            future = executor.submit(
                run_single_perspective,
                request.topic,
                perspective,
                key_pair.gemini_api_key,
                key_pair.serper_api_key
            )
            futures.append((future, key_label))
        
        for future, key_label in futures:
            try:
                result = future.result(timeout=120)  # 2 minute timeout per perspective
                results.append(result)
                total_api_calls += result.get("api_calls", 5)
                key_usage[key_label] = result.get("api_calls", 5)
            except Exception as e:
                results.append({
                    "perspective": "Unknown",
                    "icon": "❌",
                    "result": f"Timeout or error: {str(e)}",
                    "success": False,
                    "api_calls": 1
                })
                total_api_calls += 1
                key_usage[key_label] = 1
    
    # Generate combined summary using first API key
    successful_results = [r for r in results if r.get("success", False)]
    
    if successful_results:
        try:
            first_key = request.api_keys[0]
            os.environ["SERPER_API_KEY"] = first_key.serper_api_key
            
            llm = get_llm(first_key.gemini_api_key)
            
            # Combine all perspectives into a summary
            combined_findings = "\n\n".join([
                f"## {r['icon']} {r['perspective']}\n{r['result']}" 
                for r in successful_results
            ])
            
            writer = Agent(
                role='Executive Writer',
                goal='Synthesize multiple research perspectives into a comprehensive summary',
                backstory='You are an expert at combining diverse viewpoints into cohesive executive summaries.',
                llm=llm,
                verbose=True
            )
            
            summary_task = Task(
                description=f'''Based on the following multi-perspective research about "{request.topic}", 
                create a comprehensive executive summary that synthesizes all viewpoints:
                
                {combined_findings}
                
                Provide a well-structured summary that highlights key insights from each perspective.''',
                agent=writer,
                expected_output='A comprehensive executive summary combining all perspectives.'
            )
            
            crew = Crew(agents=[writer], tasks=[summary_task])
            summary = crew.kickoff()
            
            total_api_calls += 2
            key_usage[request.api_keys[0].label or "Key 1"] = key_usage.get(request.api_keys[0].label or "Key 1", 0) + 2
            
        except Exception as e:
            summary = f"Error generating summary: {str(e)}. Individual perspectives are available below."
    else:
        summary = "All perspectives failed. Please check your API keys."
    
    return {
        "summary": str(summary),
        "perspectives": results,
        "mode": "multi-agent",
        "agents_used": num_agents,
        "total_api_calls": total_api_calls,
        "key_usage": key_usage,
        "successful_perspectives": len(successful_results),
        "failed_perspectives": len(results) - len(successful_results)
    }

@app.get("/perspectives")
def get_perspectives():
    """Get available perspectives for multi-agent research"""
    return {
        "perspectives": PERSPECTIVES,
        "max_agents": len(PERSPECTIVES)
    }

# For local testing
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080)
