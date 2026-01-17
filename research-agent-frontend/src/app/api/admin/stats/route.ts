import { NextResponse } from 'next/server'
import { jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import { getFirebaseAdmin } from '@/lib/firebase-admin'

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key-min-32-chars-long!')
const ADMIN_USERNAME = 'admin'

export async function GET() {
  try {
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

    // Get stats from Firestore
    const { db } = getFirebaseAdmin()
    const usersSnapshot = await db.collection('users').get()

    let totalUsers = 0
    let totalResearches = 0
    let activeToday = 0
    const now = new Date()
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())

    usersSnapshot.docs.forEach(doc => {
      const data = doc.data()
      totalUsers++
      totalResearches += data.researchCount || 0
      
      const lastLogin = data.lastLogin?.toDate?.() || (data.lastLogin ? new Date(data.lastLogin) : null)
      if (lastLogin && lastLogin >= todayStart) {
        activeToday++
      }
    })

    return NextResponse.json({
      stats: {
        totalUsers,
        totalResearches,
        activeToday,
      }
    })
  } catch (error) {
    console.error('Get stats error:', error)
    return NextResponse.json({ error: 'Failed to get stats' }, { status: 500 })
  }
}
