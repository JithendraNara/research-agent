import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import bcrypt from 'bcryptjs'
import { getFirebaseAdmin } from '@/lib/firebase-admin'
import { getJwtSecret, SignJWT } from '@/lib/utils'

export async function POST(request: Request) {
  try {
    const { username, email, password, geminiApiKey, serperApiKey } = await request.json()

    // Validation
    if (!username || !email || !password || !geminiApiKey || !serperApiKey) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 })
    }

    if (password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
    }

    const { db } = getFirebaseAdmin()
    const userRef = db.collection('users').doc(username.toLowerCase())
    const userDoc = await userRef.get()

    // Check if username already exists
    if (userDoc.exists) {
      return NextResponse.json({ error: 'Username already taken' }, { status: 409 })
    }

    // Check if email already exists
    const emailQuery = await db.collection('users').where('email', '==', email.toLowerCase()).get()
    if (!emailQuery.empty) {
      return NextResponse.json({ error: 'Email already registered' }, { status: 409 })
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12)

    // Create user with new apiKeys array format
    await userRef.set({
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      passwordHash,
      isAdmin: false, // Explicitly set default role
      // New multi-key format
      apiKeys: [{
        id: `key_${Date.now()}`,
        label: 'Primary',
        geminiApiKey,
        serperApiKey,
        usageCount: 0,
        lastUsed: null,
        createdAt: new Date(),
      }],
      // Stats tracking
      stats: {
        totalApiCalls: 0,
        totalResearches: 0,
        standardResearches: 0,
        multiAgentResearches: 0,
      },
      // Preferences
      preferences: {
        defaultMode: 'standard',
      },
      createdAt: new Date(),
    })

    // Create JWT token
    const JWT_SECRET = getJwtSecret()
    const token = await new SignJWT({ 
      username: username.toLowerCase(),
      email: email.toLowerCase()
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('7d')
      .sign(JWT_SECRET)

    // Set cookie
    const cookieStore = await cookies()
    cookieStore.set('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/',
    })

    return NextResponse.json({ success: true, username: username.toLowerCase() })
  } catch (error) {
    console.error('Signup error:', error)
    return NextResponse.json({ error: 'Signup failed' }, { status: 500 })
  }
}
