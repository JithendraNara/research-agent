# 🔬 Research Agent

A serverless AI-powered research assistant built with CrewAI, Google Gemini, and deployed on Google Cloud Run.

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        User Browser                          │
└─────────────────────────────┬───────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│           Frontend (Next.js on Cloud Run)                   │
│  • Login/Signup with per-user API keys                      │
│  • Admin dashboard for user management                      │
│  • Research interface                                       │
└─────────────────────────────┬───────────────────────────────┘
                              │
              ┌───────────────┴───────────────┐
              ▼                               ▼
┌─────────────────────────┐     ┌─────────────────────────────┐
│   Firestore Database    │     │  Backend (FastAPI/Cloud Run) │
│   • User accounts       │     │  • CrewAI agents            │
│   • API keys (encrypted)│     │  • Gemini 2.0 Flash         │
│   • Usage stats         │     │  • SerperDev search         │
└─────────────────────────┘     └─────────────────────────────┘
```

## 📁 Project Structure

```
agent/
├── gcp-research-agent/          # Backend API
│   ├── main.py                  # FastAPI server with CrewAI
│   ├── Dockerfile
│   ├── requirements.txt
│   └── cloudbuild.yaml          # CI/CD config
│
├── research-agent-frontend/     # Frontend UI
│   ├── src/
│   │   ├── app/                 # Next.js pages
│   │   │   ├── page.tsx         # Login/Signup
│   │   │   ├── dashboard/       # Research interface
│   │   │   └── admin/           # Admin panel
│   │   └── lib/                 # Utilities
│   ├── Dockerfile
│   └── cloudbuild.yaml          # CI/CD config
│
└── README.md
```

## 🚀 Quick Start

### Prerequisites
- Google Cloud account with billing enabled
- Node.js 18+
- Python 3.12+
- gcloud CLI installed

### 1. Clone & Setup

```bash
git clone https://github.com/YOUR_USERNAME/research-agent.git
cd research-agent
```

### 2. Deploy Backend

```bash
cd gcp-research-agent
gcloud run deploy research-agent \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 2Gi \
  --timeout 300
```

### 3. Deploy Frontend

```bash
cd ../research-agent-frontend
gcloud run deploy research-agent-ui \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars JWT_SECRET=your-secret-key,RESEARCH_API_URL=https://your-backend-url.run.app,GOOGLE_CLOUD_PROJECT=your-project-id
```

### 4. Set Up Firestore

```bash
gcloud firestore databases create --location=nam5 --type=firestore-native
```

### 5. Create Admin User

After deployment, create an admin account using the GCP Console or a setup script.

## 🔐 Environment Variables

### Backend (`gcp-research-agent`)
| Variable | Description | Required |
|----------|-------------|----------|
| `GEMINI_API_KEY` | Default Gemini API key | No (users provide their own) |
| `SERPER_API_KEY` | Default Serper API key | No (users provide their own) |

### Frontend (`research-agent-frontend`)
| Variable | Description | Required |
|----------|-------------|----------|
| `JWT_SECRET` | Secret for signing JWT tokens | Yes |
| `RESEARCH_API_URL` | Backend API URL | Yes |
| `GOOGLE_CLOUD_PROJECT` | GCP Project ID | Yes |

## 🔄 CI/CD with Cloud Build

This project includes `cloudbuild.yaml` files for automatic deployment:

1. Connect your GitHub repo to Cloud Build
2. Create triggers for each service
3. Push to `main` branch → Auto deploy!

See [Setup Guide](#setting-up-cicd) below.

## 🛡️ Security

- ✅ User passwords hashed with bcrypt
- ✅ JWT tokens for session management
- ✅ API keys stored encrypted in Firestore
- ✅ Per-user API quotas (each user uses their own keys)
- ✅ Admin-only access to user management

## 💰 Cost

Running on GCP Free Tier:
- Cloud Run: 2M requests/month free
- Firestore: 1GB storage free
- Cloud Build: 120 build-minutes/day free

**Estimated cost: $0/month** for moderate usage

## 📄 License

MIT

---

Built with ❤️ using CrewAI, Google Gemini, and Next.js
