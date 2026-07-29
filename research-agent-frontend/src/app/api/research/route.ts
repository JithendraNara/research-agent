import { NextResponse } from 'next/server'
import { jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import { getFirebaseAdmin } from '@/lib/firebase-admin'
import { getJwtSecret, getResearchApiUrl } from '@/lib/utils'

// ---------- shared types ----------

type ResearchMode = 'standard' | 'multi-agent'

type ResearchResult = {
  data: any
  keyUsageUpdates: { [key: string]: number }
  apiCallsUsed: number
}

// All values that flow through the research pipeline after the request is
// parsed. Bundling them here keeps helper signatures short and self-describing.
type ResearchContext = {
  topic: string
  apiKeys: any[]
  apiUrl: string
  userRef: FirebaseFirestore.DocumentReference
  userData: any
  mode: ResearchMode
}

// Inputs to the stats update step. Kept separate from ResearchContext so the
// computed result can be passed independently.
type ResearchStatsUpdate = {
  totalApiCalls: number
  keyUsageUpdates: { [key: string]: number }
}

class ResearchHttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const STANDARD_API_CALLS = 7
const MULTI_AGENT_OVERHEAD_CALLS = 2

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

// ---------- key usage aggregation ----------

// Build a {label -> calls} map when the backend didn't report per-key usage.
function estimateKeyUsage(
  apiKeys: any[],
  totalCalls: number,
): { [key: string]: number } {
  const callsPerKey = Math.ceil(totalCalls / apiKeys.length)
  const updates: { [key: string]: number } = {}
  for (const key of apiKeys) {
    updates[keyLabel(key)] = callsPerKey
  }
  return updates
}

// ---------- mode handlers ----------

async function runMultiAgentResearch(ctx: ResearchContext): Promise<ResearchResult> {
  const payload = ctx.apiKeys.map((key) => ({
    gemini_api_key: key.geminiApiKey,
    serper_api_key: key.serperApiKey,
    label: keyLabel(key),
  }))
  const response = await callResearchBackend(`${ctx.apiUrl}/research/multi-agent`, {
    topic: ctx.topic,
    api_keys: payload,
  })
  if (!response.ok) {
    const message = await readErrorDetail(response, 'Multi-agent research failed')
    throw new ResearchHttpError(response.status, message)
  }
  const data = await response.json()
  const apiCallsUsed =
    data.total_api_calls || ctx.apiKeys.length * 5 + MULTI_AGENT_OVERHEAD_CALLS
  const reported = data.key_usage as { [key: string]: number } | undefined
  const keyUsageUpdates =
    reported && Object.keys(reported).length > 0
      ? reported
      : estimateKeyUsage(ctx.apiKeys, apiCallsUsed)
  return { data, keyUsageUpdates, apiCallsUsed }
}

async function runStandardResearch(ctx: ResearchContext): Promise<ResearchResult> {
  const primaryKey = ctx.apiKeys[0]
  const keyUsageUpdates: { [key: string]: number } = {}
  let apiCallsUsed = 0
  let response = await postStandardRequest(ctx, primaryKey)

  if (response.ok) {
    apiCallsUsed = STANDARD_API_CALLS
    keyUsageUpdates[keyLabel(primaryKey)] = STANDARD_API_CALLS
  } else if (ctx.apiKeys.length > 1) {
    const fallbackKey = ctx.apiKeys[1]
    response = await postStandardRequest(ctx, fallbackKey)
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

function postStandardRequest(
  ctx: ResearchContext,
  key: any,
): Promise<Response> {
  return callResearchBackend(`${ctx.apiUrl}/research`, {
    topic: ctx.topic,
    gemini_api_key: key.geminiApiKey,
    serper_api_key: key.serperApiKey,
  })
}

// ---------- stats ----------

function applyKeyUsage(
  apiKeys: any[],
  keyUsageUpdates: { [key: string]: number },
): any[] {
  return apiKeys.map((key) => {
    const label = keyLabel(key)
    const additionalCalls = keyUsageUpdates[label] || 0
    return {
      ...key,
      usageCount: (key.usageCount || 0) + additionalCalls,
      lastUsed: additionalCalls > 0 ? new Date() : key.lastUsed,
    }
  })
}

function computeUpdatedStats(
  currentStats: any,
  totalApiCalls: number,
  mode: ResearchMode,
): any {
  return {
    totalApiCalls: (currentStats.totalApiCalls || 0) + totalApiCalls,
    totalResearches: (currentStats.totalResearches || 0) + 1,
    standardResearches:
      (currentStats.standardResearches || 0) + (mode === 'standard' ? 1 : 0),
    multiAgentResearches:
      (currentStats.multiAgentResearches || 0) + (mode === 'multi-agent' ? 1 : 0),
    lastResearch: new Date(),
  }
}

async function updateUserStats(
  ctx: ResearchContext,
  update: ResearchStatsUpdate,
): Promise<void> {
  try {
    const currentStats = ctx.userData.stats || {
      totalApiCalls: 0,
      totalResearches: 0,
      standardResearches: 0,
      multiAgentResearches: 0,
    }
    await ctx.userRef.update({
      apiKeys: applyKeyUsage(ctx.apiKeys, update.keyUsageUpdates),
      stats: computeUpdatedStats(currentStats, update.totalApiCalls, ctx.mode),
    })
  } catch (error) {
    // Non-critical; never fail the user-visible request.
    console.error('Failed to update stats:', error)
  }
}

// ---------- handler ----------

export async function POST(request: Request) {
  try {
    const ctx = await loadResearchContext(request)
    if ('response' in ctx) return ctx.response

    const apiKeys = await loadUserApiKeys(ctx.userRef, ctx.userData)
    if (apiKeys.length === 0) {
      return NextResponse.json({ error: 'No API keys configured' }, { status: 400 })
    }

    const fullCtx: ResearchContext = {
      ...ctx,
      apiKeys,
      apiUrl: getResearchApiUrl(),
      mode: ctx.mode === 'multi-agent' && apiKeys.length > 1 ? 'multi-agent' : 'standard',
    }

    let result: ResearchResult
    try {
      result =
        fullCtx.mode === 'multi-agent'
          ? await runMultiAgentResearch(fullCtx)
          : await runStandardResearch(fullCtx)
    } catch (err) {
      if (err instanceof ResearchHttpError) {
        return NextResponse.json({ error: err.message }, { status: err.status })
      }
      throw err
    }

    await updateUserStats(fullCtx, {
      totalApiCalls: result.apiCallsUsed,
      keyUsageUpdates: result.keyUsageUpdates,
    })

    return NextResponse.json({
      ...result.data,
      mode: fullCtx.mode,
      keysUsed: fullCtx.mode === 'multi-agent' ? fullCtx.apiKeys.length : 1,
    })
  } catch (error) {
    console.error('Research error:', error)
    return NextResponse.json({ error: 'Research failed' }, { status: 500 })
  }
}

// Verify auth, parse the request body, and fetch the user document.
// Returns a discriminated union: either a partial ResearchContext (the fields
// parsed from the request) or an error response ready to return.
async function loadResearchContext(
  request: Request,
): Promise<
  | (Pick<ResearchContext, 'topic' | 'userRef' | 'userData' | 'mode'> & {
      response?: never
    })
  | { response: NextResponse }
> {
  const cookieStore = await cookies()
  const token = cookieStore.get('auth_token')?.value
  if (!token) {
    return { response: NextResponse.json({ error: 'Not authenticated' }, { status: 401 }) }
  }
  const JWT_SECRET = getJwtSecret()
  const { payload } = await jwtVerify(token, JWT_SECRET)
  const username = payload.username as string

  const { db } = getFirebaseAdmin()
  const userRef = db.collection('users').doc(username)
  const userDoc = await userRef.get()
  if (!userDoc.exists) {
    return { response: NextResponse.json({ error: 'User not found' }, { status: 404 }) }
  }

  const { topic, mode = 'standard' } = await request.json()
  if (!topic || typeof topic !== 'string') {
    return { response: NextResponse.json({ error: 'Topic is required' }, { status: 400 }) }
  }

  return {
    topic,
    userRef,
    userData: userDoc.data()!,
    mode: mode === 'multi-agent' ? 'multi-agent' : 'standard',
  }
}
