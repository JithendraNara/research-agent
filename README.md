# 🔬 AI Research Agent

A full-stack serverless AI research assistant featuring **multi-agent parallel research** powered by Google Gemini 2.0, CrewAI, and deployed on Google Cloud Platform.

## ✨ Key Features

- **🤖 Multi-Agent Research** - Use multiple API keys to run parallel researchers with different perspectives (Technical, Business, Social, Trends, etc.)
- **👥 Multi-User Authentication** - Each user brings their own API keys (BYOK model)
- **📊 Usage Tracking** - Per-key API call tracking and statistics
- **🔐 Secure by Design** - Passwords hashed with bcrypt, JWT sessions, encrypted key storage
- **⚡ Serverless Architecture** - Scales to zero, pay only for what you use
- **🔄 CI/CD Pipeline** - Automatic deployments via Cloud Build

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        User Browser                          │
└─────────────────────────────┬───────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│           Frontend (Next.js 14 on Cloud Run)                │
│  • Login/Signup with per-user API keys                      │
│  • Multi-Agent mode toggle                                  │
│  • Admin dashboard for user management                      │
│  • Real-time research results with expandable perspectives  │
└─────────────────────────────┬───────────────────────────────┘
                              │
              ┌───────────────┴───────────────┐
              ▼                               ▼
┌─────────────────────────┐     ┌─────────────────────────────┐
│   Firestore Database    │     │  Backend (FastAPI/Cloud Run) │
│   • User accounts       │     │  • CrewAI multi-agent system │
│   • API keys (per user) │     │  • Gemini 2.0 Flash LLM      │
│   • Usage statistics    │     │  • SerperDev web search      │
└─────────────────────────┘     │  • Parallel execution        │
                                └─────────────────────────────┘
```

## 🚀 Multi-Agent Research

When users have multiple API keys (from different GCP projects), they can enable **Multi-Agent Mode**:

| # Keys | Perspectives Analyzed |
|--------|----------------------|
| 1 | Standard single-agent research |
| 2 | 🔬 Technical + 💼 Business |
| 3 | 🔬 Technical + 💼 Business + 🌍 Social |
| 4+ | + 📈 Trends + 🛠️ Practical + ⚖️ Regulatory + 🗺️ Regional + 🔮 Future |

Each perspective runs **in parallel** using its own API key, providing comprehensive research from multiple angles.

## 📁 Project Structure

```
├── gcp-research-agent/          # Backend API (Python/FastAPI)
│   ├── main.py                  # FastAPI server with CrewAI agents
│   ├── Dockerfile
│   ├── requirements.txt
│   └── cloudbuild.yaml          # CI/CD config
│
├── research-agent-frontend/     # Frontend (Next.js 14/TypeScript)
│   ├── src/
│   │   ├── app/                 # App Router pages
│   │   │   ├── page.tsx         # Login/Signup
│   │   │   ├── dashboard/       # Research interface
│   │   │   ├── settings/        # API key management
│   │   │   └── admin/           # Admin panel
│   │   ├── lib/                 # Utilities & Firebase
│   │   └── api/                 # API routes
│   ├── Dockerfile
│   └── cloudbuild.yaml          # CI/CD config
│
└── README.md
```

## 🛠️ Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | Next.js 14, TypeScript, Tailwind CSS |
| **Backend** | FastAPI, CrewAI, Python 3.12 |
| **AI/ML** | Google Gemini 2.0 Flash, SerperDev |
| **Database** | Firebase Firestore |
| **Deployment** | Google Cloud Run (serverless) |
| **CI/CD** | Google Cloud Build |
| **Auth** | JWT tokens, bcrypt password hashing |

## 🚀 Quick Start

### Prerequisites
- Google Cloud account
- Node.js 20+
- Python 3.12+
- gcloud CLI

### 1. Clone & Setup

```bash
git clone https://github.com/JithendraNara/research-agent.git
cd research-agent
```

### 2. Set Up GCP Project

```bash
# Create project and enable APIs
gcloud projects create your-project-id
gcloud config set project your-project-id
gcloud services enable run.googleapis.com cloudbuild.googleapis.com firestore.googleapis.com

# Create Firestore database
gcloud firestore databases create --location=nam5 --type=firestore-native
```

### 3. Deploy Backend

```bash
cd gcp-research-agent
gcloud run deploy research-agent \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 2Gi \
  --timeout 300
```

### 4. Deploy Frontend

```bash
cd ../research-agent-frontend
gcloud run deploy research-agent-ui \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars "JWT_SECRET=$(openssl rand -base64 32),RESEARCH_API_URL=https://your-backend.run.app,GOOGLE_CLOUD_PROJECT=your-project-id"
```

## 🔐 Environment Variables

### Backend
| Variable | Description |
|----------|-------------|
| `GEMINI_API_KEY` | Default Gemini API key (optional) |
| `SERPER_API_KEY` | Default Serper API key (optional) |

### Frontend
| Variable | Description |
|----------|-------------|
| `JWT_SECRET` | Secret for JWT token signing (min 32 chars) |
| `RESEARCH_API_URL` | Backend API URL |
| `GOOGLE_CLOUD_PROJECT` | GCP Project ID |

## 🔄 CI/CD Pipeline

The project includes automatic deployment via Cloud Build:

1. **Connect GitHub** to Cloud Build
2. **Create triggers** for `/gcp-research-agent/**` and `/research-agent-frontend/**`
3. **Push to main** → Automatic deployment!

## 💰 Cost Estimate

| Service | Free Tier | Estimated Cost |
|---------|-----------|----------------|
| Cloud Run | 2M requests/month | $0 |
| Firestore | 1GB storage | $0 |
| Cloud Build | 120 min/day | $0 |
| **Total** | | **$0/month** |

## 📄 License

MIT License - feel free to use this project as a reference!

---

**Built by [Jithendra Nara](https://github.com/JithendraNara)** with CrewAI, Google Gemini, Next.js, and ☁️ Google Cloud Platform
