import { NextResponse } from 'next/server'
import { jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import { getFirebaseAdmin } from '@/lib/firebase-admin'

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key-min-32-chars-long!')
const ADMIN_USERNAME = 'admin'

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await params
    
    // Verify authentication
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const { payload } = await jwtVerify(token, JWT_SECRET)
    
    // Check if user is admin
    if (payload.username !== ADMIN_USERNAME) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // Prevent admin from deleting themselves
    if (username === ADMIN_USERNAME) {
      return NextResponse.json({ error: 'Cannot delete admin account' }, { status: 400 })
    }

    // Delete user from Firestore
    const { db } = getFirebaseAdmin()
    const userRef = db.collection('users').doc(username)
    const userDoc = await userRef.get()

    if (!userDoc.exists) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    await userRef.delete()

    return NextResponse.json({ success: true, message: `User ${username} deleted` })
  } catch (error) {
    console.error('Delete user error:', error)
    return NextResponse.json({ error: 'Failed to delete user' }, { status: 500 })
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await params
    
    // Verify authentication
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const { payload } = await jwtVerify(token, JWT_SECRET)
    
    // Check if user is admin
    if (payload.username !== ADMIN_USERNAME) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // Get user from Firestore
    const { db } = getFirebaseAdmin()
    const userDoc = await db.collection('users').doc(username).get()

    if (!userDoc.exists) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const data = userDoc.data()!
    
    return NextResponse.json({
      user: {
        username: userDoc.id,
        email: data.email,
        createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
        lastLogin: data.lastLogin?.toDate?.()?.toISOString() || data.lastLogin || null,
        researchCount: data.researchCount || 0,
        isAdmin: data.isAdmin || false,
        hasGeminiKey: !!data.geminiApiKey,
        hasSerperKey: !!data.serperApiKey,
      }
    })
  } catch (error) {
    console.error('Get user error:', error)
    return NextResponse.json({ error: 'Failed to get user' }, { status: 500 })
  }
}
