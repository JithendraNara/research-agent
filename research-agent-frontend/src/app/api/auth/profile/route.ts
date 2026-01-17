import { NextResponse } from 'next/server'
import { jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import bcrypt from 'bcryptjs'
import { getFirebaseAdmin } from '@/lib/firebase-admin'

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key-min-32-chars-long!')

// GET - Fetch user profile
export async function GET() {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const { payload } = await jwtVerify(token, JWT_SECRET)
    const username = payload.username as string

    const { db } = getFirebaseAdmin()
    const userDoc = await db.collection('users').doc(username).get()

    if (!userDoc.exists) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const userData = userDoc.data()!
    
    // Return profile data (mask API keys for display)
    return NextResponse.json({
      username: userData.username,
      email: userData.email,
      geminiApiKey: maskApiKey(userData.geminiApiKey),
      serperApiKey: maskApiKey(userData.serperApiKey),
      createdAt: userData.createdAt,
      researchCount: userData.researchCount || 0,
    })
  } catch (error) {
    console.error('Profile fetch error:', error)
    return NextResponse.json({ error: 'Failed to fetch profile' }, { status: 500 })
  }
}

// PUT - Update user profile
export async function PUT(request: Request) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const { payload } = await jwtVerify(token, JWT_SECRET)
    const username = payload.username as string

    const { db } = getFirebaseAdmin()
    const userRef = db.collection('users').doc(username)
    const userDoc = await userRef.get()

    if (!userDoc.exists) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const body = await request.json()
    const { email, geminiApiKey, serperApiKey, currentPassword, newPassword } = body

    const userData = userDoc.data()!
    const updates: Record<string, any> = {}

    // Update email if provided and different
    if (email && email !== userData.email) {
      // Check if email is already taken by another user
      const emailQuery = await db.collection('users')
        .where('email', '==', email.toLowerCase())
        .get()
      
      const emailTaken = emailQuery.docs.some(doc => doc.id !== username)
      if (emailTaken) {
        return NextResponse.json({ error: 'Email already in use' }, { status: 409 })
      }
      updates.email = email.toLowerCase()
    }

    // Update API keys if provided (only if not masked placeholder)
    if (geminiApiKey && !geminiApiKey.includes('••••')) {
      updates.geminiApiKey = geminiApiKey
    }
    if (serperApiKey && !serperApiKey.includes('••••')) {
      updates.serperApiKey = serperApiKey
    }

    // Update password if provided
    if (newPassword) {
      if (!currentPassword) {
        return NextResponse.json({ error: 'Current password is required' }, { status: 400 })
      }

      // Verify current password
      const isValidPassword = await bcrypt.compare(currentPassword, userData.passwordHash)
      if (!isValidPassword) {
        return NextResponse.json({ error: 'Current password is incorrect' }, { status: 401 })
      }

      if (newPassword.length < 6) {
        return NextResponse.json({ error: 'New password must be at least 6 characters' }, { status: 400 })
      }

      updates.passwordHash = await bcrypt.hash(newPassword, 12)
    }

    // Apply updates if any
    if (Object.keys(updates).length > 0) {
      updates.updatedAt = new Date()
      await userRef.update(updates)
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Profile updated successfully',
      updated: Object.keys(updates).filter(k => k !== 'passwordHash' && k !== 'updatedAt')
    })
  } catch (error) {
    console.error('Profile update error:', error)
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 })
  }
}

// Helper function to mask API keys
function maskApiKey(key: string): string {
  if (!key || key.length < 8) return '••••••••'
  return key.substring(0, 4) + '••••••••' + key.substring(key.length - 4)
}
