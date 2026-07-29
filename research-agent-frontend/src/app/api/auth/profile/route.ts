import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import bcrypt from 'bcryptjs'
import { getFirebaseAdmin } from '@/lib/firebase-admin'
import { getJwtSecret, jwtVerify, maskApiKey } from '@/lib/utils'

// ---------- helpers ----------

type Result<T> = { ok: true; value: T } | { ok: false; response: NextResponse }

function ok<T>(value: T): Result<T> {
  return { ok: true, value }
}

function err<T = never>(response: NextResponse): Result<T> {
  return { ok: false, response }
}

// Read and verify the auth cookie; returns the username on success.
async function readAuthenticatedUsername(): Promise<Result<string>> {
  const cookieStore = await cookies()
  const token = cookieStore.get('auth_token')?.value
  if (!token) {
    return err(NextResponse.json({ error: 'Not authenticated' }, { status: 401 }))
  }
  const JWT_SECRET = getJwtSecret()
  const { payload } = await jwtVerify(token, JWT_SECRET)
  return ok(payload.username as string)
}

// Load the Firestore user document for the given username.
async function loadUserDoc(
  username: string,
): Promise<Result<{ userData: any; userRef: FirebaseFirestore.DocumentReference }>> {
  const { db } = getFirebaseAdmin()
  const userRef = db.collection('users').doc(username)
  const userDoc = await userRef.get()
  if (!userDoc.exists) {
    return err(NextResponse.json({ error: 'User not found' }, { status: 404 }))
  }
  return ok({ userData: userDoc.data()!, userRef })
}

// Resolve the effective gemini / serper API key pair from either the new
// multi-key format or the legacy single-key fields. Used by GET.
function resolveApiKeysForRead(userData: any): { geminiApiKey: string; serperApiKey: string } {
  const apiKeys = userData.apiKeys || []
  if (apiKeys.length > 0) {
    return {
      geminiApiKey: apiKeys[0].geminiApiKey || '',
      serperApiKey: apiKeys[0].serperApiKey || '',
    }
  }
  return {
    geminiApiKey: userData.geminiApiKey || '',
    serperApiKey: userData.serperApiKey || '',
  }
}

// Validate and queue an email change. Returns a conflict response if the new
// email is already in use by another account.
async function queueEmailUpdate(
  updates: Record<string, any>,
  body: any,
  userData: any,
  username: string,
): Promise<Result<void>> {
  const { email } = body
  if (!email || email === userData.email) return ok(undefined)
  const { db } = getFirebaseAdmin()
  const emailQuery = await db
    .collection('users')
    .where('email', '==', email.toLowerCase())
    .get()
  const taken = emailQuery.docs.some((doc) => doc.id !== username)
  if (taken) {
    return err(NextResponse.json({ error: 'Email already in use' }, { status: 409 }))
  }
  updates.email = email.toLowerCase()
  return ok(undefined)
}

// Build the updated apiKeys array. Migrates legacy single-key data into the
// new array format when needed. Caller is responsible for only calling this
// when at least one new key value was supplied.
function buildUpdatedApiKeys(
  userData: any,
  newGeminiKey: string | undefined,
  newSerperKey: string | undefined,
): any[] {
  const existing = userData.apiKeys || []
  const geminiValue = newGeminiKey || ''
  const serperValue = newSerperKey || ''

  if (existing.length > 0) {
    const updated = [...existing]
    const head = { ...updated[0] }
    if (newGeminiKey) head.geminiApiKey = geminiValue
    if (newSerperKey) head.serperApiKey = serperValue
    updated[0] = head
    return updated
  }

  // Legacy migration: preserve any existing single-key values that the user
  // is not overwriting in this request.
  return [
    {
      id: `key_${Date.now()}`,
      label: 'Primary',
      geminiApiKey: newGeminiKey ? geminiValue : userData.geminiApiKey || '',
      serperApiKey: newSerperKey ? serperValue : userData.serperApiKey || '',
      usageCount: userData.researchCount || 0,
      lastUsed: userData.lastResearch || null,
      createdAt: userData.createdAt || new Date(),
    },
  ]
}

// Queue an API key update when the request supplied fresh (non-masked) keys.
function queueApiKeyUpdate(
  updates: Record<string, any>,
  body: any,
  userData: any,
): void {
  const { geminiApiKey, serperApiKey } = body
  const newGeminiKey = geminiApiKey && !geminiApiKey.includes('••••') ? geminiApiKey : undefined
  const newSerperKey = serperApiKey && !serperApiKey.includes('••••') ? serperApiKey : undefined
  if (!newGeminiKey && !newSerperKey) return
  updates.apiKeys = buildUpdatedApiKeys(userData, newGeminiKey, newSerperKey)
}

// Validate the password change and queue the new hash.
async function queuePasswordUpdate(
  updates: Record<string, any>,
  body: any,
  userData: any,
): Promise<Result<void>> {
  const { currentPassword, newPassword } = body
  if (!newPassword) return ok(undefined)
  if (!currentPassword) {
    return err(
      NextResponse.json({ error: 'Current password is required' }, { status: 400 }),
    )
  }
  const isValid = await bcrypt.compare(currentPassword, userData.passwordHash)
  if (!isValid) {
    return err(
      NextResponse.json({ error: 'Current password is incorrect' }, { status: 401 }),
    )
  }
  if (newPassword.length < 6) {
    return err(
      NextResponse.json(
        { error: 'New password must be at least 6 characters' },
        { status: 400 },
      ),
    )
  }
  updates.passwordHash = await bcrypt.hash(newPassword, 12)
  return ok(undefined)
}

// Persist the queued updates and report which user-visible fields changed.
async function applyUpdates(
  userRef: FirebaseFirestore.DocumentReference,
  updates: Record<string, any>,
): Promise<NextResponse> {
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ success: true, message: 'No changes', updated: [] })
  }
  updates.updatedAt = new Date()
  await userRef.update(updates)
  return NextResponse.json({
    success: true,
    message: 'Profile updated successfully',
    updated: Object.keys(updates).filter(
      (k) => k !== 'passwordHash' && k !== 'updatedAt',
    ),
  })
}

// ---------- handlers ----------

// GET - Fetch user profile
export async function GET() {
  try {
    const auth = await readAuthenticatedUsername()
    if (!auth.ok) return auth.response
    const loaded = await loadUserDoc(auth.value)
    if (!loaded.ok) return loaded.response
    const { userData } = loaded.value
    const { geminiApiKey, serperApiKey } = resolveApiKeysForRead(userData)
    return NextResponse.json({
      username: userData.username,
      email: userData.email,
      geminiApiKey: maskApiKey(geminiApiKey),
      serperApiKey: maskApiKey(serperApiKey),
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
    const auth = await readAuthenticatedUsername()
    if (!auth.ok) return auth.response
    const loaded = await loadUserDoc(auth.value)
    if (!loaded.ok) return loaded.response
    const { userData, userRef } = loaded.value
    const body = await request.json()
    const updates: Record<string, any> = {}

    const emailResult = await queueEmailUpdate(updates, body, userData, auth.value)
    if (!emailResult.ok) return emailResult.response
    queueApiKeyUpdate(updates, body, userData)
    const passwordResult = await queuePasswordUpdate(updates, body, userData)
    if (!passwordResult.ok) return passwordResult.response

    return applyUpdates(userRef, updates)
  } catch (error) {
    console.error('Profile update error:', error)
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 })
  }
}