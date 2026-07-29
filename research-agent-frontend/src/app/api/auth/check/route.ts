import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { getJwtSecret, jwtVerify } from '@/lib/utils'
import { getFirebaseAdmin } from '@/lib/firebase-admin'

export async function GET() {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const JWT_SECRET = getJwtSecret()
    const { payload } = await jwtVerify(token, JWT_SECRET)
    const username = payload.username as string

    // Mirror admin route pattern: derive isAdmin from DB, never from username.
    const { db } = getFirebaseAdmin()
    let isAdmin = false
    try {
      const userDoc = await db.collection('users').doc(username).get()
      isAdmin = userDoc.exists ? userDoc.data()?.isAdmin === true : false
    } catch {
      isAdmin = false
    }

    return NextResponse.json({
      authenticated: true,
      username,
      email: payload.email,
      isAdmin,
    })
  } catch (error) {
    return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
  }
}
