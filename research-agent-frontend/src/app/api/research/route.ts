import { NextResponse } from 'next/server'
import { jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import { getFirebaseAdmin } from '@/lib/firebase-admin'
import { FieldValue } from 'firebase-admin/firestore'

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key-min-32-chars-long!')
const RESEARCH_API_URL = process.env.RESEARCH_API_URL || 'http://localhost:8080'  // Set RESEARCH_API_URL env var in production

export async function POST(request: Request) {
  try {
    // Verify authentication
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const { payload } = await jwtVerify(token, JWT_SECRET)
    const username = payload.username as string

    // Get user's API keys from Firestore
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

    // Get API keys - support both old single-key format and new multi-key format
    let apiKeys = userData.apiKeys || []
    
    // Migration: if user has old format (single keys), convert to array
    if (apiKeys.length === 0 && userData.geminiApiKey && userData.serperApiKey) {
      apiKeys = [{
        id: 'key_legacy',
        label: 'Primary',
        geminiApiKey: userData.geminiApiKey,
        serperApiKey: userData.serperApiKey,
        usageCount: userData.researchCount || 0,
        lastUsed: userData.lastResearch || null,
      }]
      // Update user to new format
      await userRef.update({ apiKeys })
    }

    if (apiKeys.length === 0) {
      return NextResponse.json({ error: 'No API keys configured' }, { status: 400 })
    }

    let response
    let apiCallsUsed = 0
    let keyUsageUpdates: { [key: string]: number } = {}

    if (mode === 'multi-agent' && apiKeys.length > 1) {
      // Multi-agent research
      const apiKeysPayload = apiKeys.map((key: any) => ({
        gemini_api_key: key.geminiApiKey,
        serper_api_key: key.serperApiKey,
        label: key.label || key.id,
      }))

      response = await fetch(`${RESEARCH_API_URL}/research/multi-agent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, api_keys: apiKeysPayload }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        return NextResponse.json(
          { error: errorData.detail || 'Multi-agent research failed' },
          { status: response.status }
        )
      }

      const data = await response.json()
      apiCallsUsed = data.total_api_calls || (apiKeys.length * 5 + 2)
      
      // Track usage per key
      if (data.key_usage) {
        keyUsageUpdates = data.key_usage
      } else {
        // Estimate if not provided
        const callsPerKey = Math.ceil(apiCallsUsed / apiKeys.length)
        apiKeys.forEach((key: any) => {
          keyUsageUpdates[key.label || key.id] = callsPerKey
        })
      }

      // Update stats
      await updateUserStats(userRef, userData, apiKeys, keyUsageUpdates, apiCallsUsed, 'multi-agent')

      return NextResponse.json({
        ...data,
        mode: 'multi-agent',
        keysUsed: apiKeys.length,
      })

    } else {
      // Standard single-agent research (use first key)
      const primaryKey = apiKeys[0]

      response = await fetch(`${RESEARCH_API_URL}/research`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          gemini_api_key: primaryKey.geminiApiKey,
          serper_api_key: primaryKey.serperApiKey,
        }),
      })

      if (!response.ok) {
        // Try fallback to next key if available
        if (apiKeys.length > 1) {
          const fallbackKey = apiKeys[1]
          response = await fetch(`${RESEARCH_API_URL}/research`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              topic,
              gemini_api_key: fallbackKey.geminiApiKey,
              serper_api_key: fallbackKey.serperApiKey,
            }),
          })
          
          if (response.ok) {
            apiCallsUsed = 7
            keyUsageUpdates[fallbackKey.label || fallbackKey.id] = 7
          }
        }
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}))
          return NextResponse.json(
            { error: errorData.detail || 'Research failed' },
            { status: response.status }
          )
        }
      } else {
        apiCallsUsed = 7
        keyUsageUpdates[primaryKey.label || primaryKey.id] = 7
      }

      const data = await response.json()

      // Update stats
      await updateUserStats(userRef, userData, apiKeys, keyUsageUpdates, apiCallsUsed, 'standard')

      return NextResponse.json({
        ...data,
        mode: 'standard',
        keysUsed: 1,
      })
    }
  } catch (error) {
    console.error('Research error:', error)
    return NextResponse.json({ error: 'Research failed' }, { status: 500 })
  }
}

async function updateUserStats(
  userRef: FirebaseFirestore.DocumentReference,
  userData: any,
  apiKeys: any[],
  keyUsageUpdates: { [key: string]: number },
  totalApiCalls: number,
  mode: 'standard' | 'multi-agent'
) {
  try {
    // Update individual key usage counts
    const updatedKeys = apiKeys.map((key: any) => {
      const keyLabel = key.label || key.id
      const additionalCalls = keyUsageUpdates[keyLabel] || 0
      return {
        ...key,
        usageCount: (key.usageCount || 0) + additionalCalls,
        lastUsed: additionalCalls > 0 ? new Date() : key.lastUsed,
      }
    })

    // Update stats
    const currentStats = userData.stats || {
      totalApiCalls: 0,
      totalResearches: 0,
      standardResearches: 0,
      multiAgentResearches: 0,
    }

    const updatedStats = {
      totalApiCalls: (currentStats.totalApiCalls || 0) + totalApiCalls,
      totalResearches: (currentStats.totalResearches || 0) + 1,
      standardResearches: (currentStats.standardResearches || 0) + (mode === 'standard' ? 1 : 0),
      multiAgentResearches: (currentStats.multiAgentResearches || 0) + (mode === 'multi-agent' ? 1 : 0),
      lastResearch: new Date(),
    }

    await userRef.update({
      apiKeys: updatedKeys,
      stats: updatedStats,
    })
  } catch (error) {
    console.error('Failed to update stats:', error)
    // Non-critical, don't fail the request
  }
}
