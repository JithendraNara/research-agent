import { NextResponse } from 'next/server'
import { jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import { getFirebaseAdmin } from '@/lib/firebase-admin'

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key-min-32-chars-long!')
const RESEARCH_API_URL = process.env.RESEARCH_API_URL || 'https://research-agent-950187173455.us-central1.run.app'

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
    const userDoc = await db.collection('users').doc(username).get()

    if (!userDoc.exists) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const userData = userDoc.data()!
    const { geminiApiKey, serperApiKey } = userData

    // Get topic from request
    const { topic } = await request.json()

    if (!topic || typeof topic !== 'string') {
      return NextResponse.json({ error: 'Topic is required' }, { status: 400 })
    }

    // Call research agent API with user's API keys
    const response = await fetch(`${RESEARCH_API_URL}/research`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ 
        topic,
        gemini_api_key: geminiApiKey,
        serper_api_key: serperApiKey,
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      return NextResponse.json(
        { error: errorData.detail || 'Research failed' },
        { status: response.status }
      )
    }

    const data = await response.json()

    // Increment research count for the user
    try {
      const userRef = db.collection('users').doc(username)
      await userRef.update({
        researchCount: (userData.researchCount || 0) + 1,
        lastResearch: new Date(),
      })
    } catch (e) {
      // Non-critical, don't fail the request
      console.error('Failed to update research count:', e)
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Research error:', error)
    return NextResponse.json({ error: 'Research failed' }, { status: 500 })
  }
}
