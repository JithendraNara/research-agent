import { NextResponse } from 'next/server'
import { jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import { getFirebaseAdmin } from '@/lib/firebase-admin'
import { getJwtSecret, getResearchApiUrl } from '@/lib/utils'

// ---------- shared types ----------

type ResearchResult = {
  data: any
  keyUsageUpdates: { [key: string]: number }
  apiCallsUsed: number
}

type ResearchError = { status: number; message: string }

class ResearchHttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const STANDARD_API_CALLS = 7

// ---------- key loading ----------

// Returns the user's apiKeys array, migrating any legacy single-key fields
// into the array format and persisting the migration when needed.
async function loadUserApiKeys(
  userRef: FirebaseFirestore.DocumentReference,
  userData: any,
): Promise<any[]> {
  const existing = userData.apiKeys || []
  if (existing.length > 0) return existing
  if (!userData.geminiApiKey && !userData.serperApiKey) return existing
  const migrated = [
    {
      id: 'key_legacy',
      label: 'Primary',
      geminiApiKey: userData.geminiApiKey,
      serperApiKey: userData.serperApiKey,
      usageCount: userData.researchCount || 0,
      lastUsed: userData.lastResearch || null,
    },
  ]
  await userRef.update({ apiKeys: migrated })
  return migrated
}

function keyLabel(key: any): string {
  return key.label || key.id
}

async function callResearchBackend(
  url: string,
  body: Record<string, any>,
): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function readErrorDetail(response: Response, fallback: string): Promise<string> {
  const errorData = await response.json().catch(() => ({}))
  return errorData.detail || fallback
}

// ---------- mode handlers ----------

async function runMultiAgentResearch(
  topic: string,
  apiKeys: any[],
  researchApiUrl: string,
): Promise<ResearchResult> {
  const payload = apiKeys.map((key) => ({
    gemini_api_key: key.geminiApiKey,
    serper_api_key: key.serperApiKey,
    label: keyLabel(key),
  }))
  const response = await callResearchBackend(`${researchApiUrl}/research/multi-agent`, {
    topic,
    api_keys: payload,
  })
  if (!response.ok) {
    const message = await readErrorDetail(response, 'Multi-agent research failed')
    throw new ResearchHttpError(response.status, message)
  }
  const data = await response.json()
  const apiCallsUsed = data.total_api_calls || apiKeys.length * 5 + 2
  let keyUsageUpdates: { [key: string]: number } = data.key_usage || {}
  if (Object.keys(keyUsageUpdates).length === 0) {
    const callsPerKey = Math.ceil(apiCallsUsed / apiKeys.length)
    keyUsageUpdates = {}
    for (const key of apiKeys) {
      keyUsageUpdates[keyLabel(key)] = callsPerKey
    }
  }
  return { data, keyUsageUpdates, apiCallsUsed }
}

async function runStandardResearch(
  topic: string,
  apiKeys: any[],
  researchApiUrl: string,
): Promise<ResearchResult> {
  const primaryKey = apiKeys[0]
  let response = await callResearchBackend(`${researchApiUrl}/research`, {
    topic,
    gemini_api_key: primaryKey.geminiApiKey,
    serper_api_key: primaryKey.serperApiKey,
  })
  let apiCallsUsed = 0
  const keyUsageUpdates: { [key: string]: number } = {}

  if (response.ok) {
    apiCallsUsed = STANDARD_API_CALLS
    keyUsageUpdates[keyLabel(primaryKey)] = STANDARD_API_CALLS
  } else if (apiKeys.length > 1) {
    const fallbackKey = apiKeys[1]
    response = await callResearchBackend(`${researchApiUrl}/research`, {
      topic,
      gemini_api_key: fallbackKey.geminiApiKey,
      serper_api_key: fallbackKey.serperApiKey,
    })
    if (response.ok) {
      apiCallsUsed = STANDARD_API_CALLS
      keyUsageUpdates[keyLabel(fallbackKey)] = STANDARD_API_CALLS
    }
  }

  if (!response.ok) {
    const message = await readErrorDetail(response, 'Research failed')
    throw new ResearchHttpError(response.status, message)
  }
  return { data: await response.json(), keyUsageUpdates, apiCallsUsed }
}

// ---------- stats ----------

async function updateUserStats(
  userRef: FirebaseFirestore.DocumentReference,
  userData: any,
  apiKeys: any[],
  keyUsageUpdates: { [key: string]: number },
  totalApiCalls: number,
  mode: 'standard' | 'multi-agent',
): Promise<void> {
  try {
    const updatedKeys = apiKeys.map((key) => {
      const label = keyLabel(key)
      const additionalCalls = keyUsageUpdates[label] || 0
      return {
        ...key,
        usageCount: (key.usageCount || 0) + additionalCalls,
        lastUsed: additionalCalls > 0 ? new Date() : key.lastUsed,
      }
    })

    const currentStats = userData.stats || {
      totalApiCalls: 0,
      totalResearches: 0,
      standardResearches: 0,
      multiAgentResearches: 0,
    }

    const updatedStats = {
      totalApiCalls: (currentStats.totalApiCalls || 0) + totalApiCalls,
      totalResearches: (currentStats.totalResearches || 0) + 1,
      standardResearches:
        (currentStats.standardResearches || 0) + (mode === 'standard' ? 1 : 0),
      multiAgentResearches:
        (currentStats.multiAgentResearches || 0) + (mode === 'multi-agent' ? 1 : 0),
      lastResearch: new Date(),
    }

    await userRef.update({
      apiKeys: updatedKeys,
      stats: updatedStats,
    })
  } catch (error) {
    // Non-critical; never fail the user-visible request.
    console.error('Failed to update stats:', error)
  }
}

// ---------- handler ----------

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }
    const JWT_SECRET = getJwtSecret()
    const { payload } = await jwtVerify(token, JWT_SECRET)
    const username = payload.username as string

    const { db } = getFirebaseAdmin()
    const userRef = db.collection('users').doc(username)
    const userDoc = await userRef.get()
    if (!userDoc.exists) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }
    const userData = userDoc.data()!

    const { topic, mode = 'standard' } = await request.json()
    if (!topic || typeof topic !== 'string') {
      return NextResponse.json({ error: 'Topic is required' }, { status: 400 })
    }

    const apiKeys = await loadUserApiKeys(userRef, userData)
    if (apiKeys.length === 0) {
      return NextResponse.json({ error: 'No API keys configured' }, { status: 400 })
    }

    const isMultiAgent = mode === 'multi-agent' && apiKeys.length > 1
    const researchUrl = getResearchApiUrl()
    const runner = isMultiAgent
      ? () => runMultiAgentResearch(topic, apiKeys, researchUrl)
      : () => runStandardResearch(topic, apiKeys, researchUrl)

    let result: ResearchResult
    try {
      result = await runner()
    } catch (err) {
      if (err instanceof ResearchHttpError) {
        return NextResponse.json({ error: err.message }, { status: err.status })
      }
      throw err
    }

    await updateUserStats(
      userRef,
      userData,
      apiKeys,
      result.keyUsageUpdates,
      result.apiCallsUsed,
      isMultiAgent ? 'multi-agent' : 'standard',
    )

    return NextResponse.json({
      ...result.data,
      mode: isMultiAgent ? 'multi-agent' : 'standard',
      keysUsed: isMultiAgent ? apiKeys.length : 1,
    })
  } catch (error) {
    console.error('Research error:', error)
    return NextResponse.json({ error: 'Research failed' }, { status: 500 })
  }
}