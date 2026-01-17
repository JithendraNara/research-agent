import { NextResponse } from 'next/server'
import { getFirebaseAdmin } from '@/lib/firebase-admin'

export async function POST(request: Request) {
  try {
    const { username } = await request.json()

    if (!username || typeof username !== 'string') {
      return NextResponse.json({ error: 'Username is required' }, { status: 400 })
    }

    const { db } = getFirebaseAdmin()
    const userDoc = await db.collection('users').doc(username.toLowerCase()).get()

    return NextResponse.json({ exists: userDoc.exists })
  } catch (error) {
    console.error('Check user error:', error)
    return NextResponse.json({ error: 'Failed to check user' }, { status: 500 })
  }
}
