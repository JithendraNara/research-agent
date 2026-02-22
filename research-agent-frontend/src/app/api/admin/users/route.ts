import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { getFirebaseAdmin } from '@/lib/firebase-admin'
import { getJwtSecret, getAdminUsername, isUserAdmin, jwtVerify } from '@/lib/utils'

export async function GET() {
  try {
    // Verify authentication
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const JWT_SECRET = getJwtSecret()
    const { payload } = await jwtVerify(token, JWT_SECRET)
    const username = payload.username as string

    // Check if user is admin using DB role
    const { db } = getFirebaseAdmin()
    const isAdmin = await isUserAdmin(username, db)
    
    if (!isAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // Get all users from Firestore
    const usersSnapshot = await db.collection('users').orderBy('createdAt', 'desc').get()

    const users = usersSnapshot.docs.map(doc => {
      const data = doc.data()
      return {
        username: doc.id,
        email: data.email,
        createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
        lastLogin: data.lastLogin?.toDate?.()?.toISOString() || data.lastLogin || null,
        researchCount: data.researchCount || 0,
        isAdmin: data.isAdmin || false,
        // Don't expose API keys or password hash
      }
    })

    return NextResponse.json({ users })
  } catch (error) {
    console.error('Get users error:', error)
    return NextResponse.json({ error: 'Failed to get users' }, { status: 500 })
  }
}
