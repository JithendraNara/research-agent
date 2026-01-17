# GCP Research Agent 🚀

A serverless AI research agent powered by Google Gemini and deployed on Google Cloud Run.

## Why GCP Cloud Run?

| Platform | Timeout Limit | Free Tier |
|----------|---------------|-----------|
| Vercel (Free) | 10 seconds | Limited |
| **GCP Cloud Run** | **60 minutes** | **2M requests/month** |

AI Agents often need 30-60 seconds to think and browse. Cloud Run handles this perfectly.

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Client    │────▶│  Cloud Run  │────▶│   Gemini    │
│  (curl/UI)  │◀────│   FastAPI   │◀────│  1.5 Flash  │
└─────────────┘     └──────┬──────┘     └─────────────┘
                          │
                          ▼
                   ┌─────────────┐
                   │  SerperDev  │
                   │   (Search)  │
                   └─────────────┘
```

## Prerequisites

1. **Google Cloud Account** - [Sign up](https://cloud.google.com/)
2. **Gemini API Key** - [Get it free](https://aistudio.google.com/app/apikey)
3. **SerperDev API Key** - [Get it](https://serper.dev/) (2,500 free searches)
4. **gcloud CLI** - [Install](https://cloud.google.com/sdk/docs/install)

## Local Development

### 1. Set up environment

```bash
cd gcp-research-agent
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Set environment variables

```bash
export GEMINI_API_KEY="your_gemini_api_key"
export SERPER_API_KEY="your_serper_api_key"
```

### 3. Run locally

```bash
python main.py
```

### 4. Test the API

```bash
# Health check
curl http://localhost:8080/

# Run research
curl -X POST http://localhost:8080/research \
  -H "Content-Type: application/json" \
  -d '{"topic": "latest AI developments in 2026"}'
```

## Deploy to Google Cloud Run

### 1. Initialize GCP (first time only)

```bash
gcloud init
gcloud auth login
```

### 2. Set your project

```bash
gcloud config set project YOUR_PROJECT_ID
```

### 3. Enable required APIs

```bash
gcloud services enable run.googleapis.com
gcloud services enable cloudbuild.googleapis.com
```

### 4. Deploy with one command 🎉

```bash
gcloud run deploy research-agent \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_API_KEY=your_key,SERPER_API_KEY=your_key \
  --timeout 300 \
  --memory 1Gi
```

### 5. Get your URL

After deployment, you'll get a URL like:
```
https://research-agent-xxxxx-uc.a.run.app
```

### 6. Test your deployed agent

```bash
curl -X POST https://YOUR_CLOUD_RUN_URL/research \
  -H "Content-Type: application/json" \
  -d '{"topic": "quantum computing breakthroughs"}'
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Health check |
| POST | `/research` | Run research on a topic |

### Request Body (POST /research)

```json
{
  "topic": "your research topic here"
}
```

### Response

```json
{
  "result": "A detailed 2-paragraph summary of the research..."
}
```

## Cost Estimation

**You will likely pay $0.00** 💰

Cloud Run Free Tier includes:
- 2 million requests/month
- 360,000 GB-seconds of memory
- 180,000 vCPU-seconds

Gemini 2.0 Flash is extremely affordable with a generous free tier.

## Troubleshooting

### "Container failed to start"
- Check your environment variables are set correctly
- Verify API keys are valid

### "Timeout error"
- Increase timeout: `--timeout 600` (10 minutes)
- Some complex research may take longer

### "Out of memory"
- Increase memory: `--memory 2Gi`

## License

MIT
