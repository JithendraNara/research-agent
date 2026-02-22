import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { getJwtSecret, jwtVerify } from '@/lib/utils'

export async function GET() {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const JWT_SECRET = getJwtSecret()
    const { payload } = await jwtVerify(token, JWT_SECRET)
    return NextResponse.json({ 
      authenticated: true,
      username: payload.username,
      email: payload.email
    })
  } catch (error) {
    return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
  }
}
