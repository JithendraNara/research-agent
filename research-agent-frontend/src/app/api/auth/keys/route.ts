import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { getFirebaseAdmin } from '@/lib/firebase-admin'
import { FieldValue } from 'firebase-admin/firestore'
import { getJwtSecret, jwtVerify } from '@/lib/utils'

// GET - Fetch all API keys for user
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

    const { db } = getFirebaseAdmin()
    const userDoc = await db.collection('users').doc(username).get()

    if (!userDoc.exists) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const userData = userDoc.data()!
    const userRef = db.collection('users').doc(username)
    
    // Migration: convert old single-key format to new array format
    let apiKeys = userData.apiKeys || []
    
    if (apiKeys.length === 0 && userData.geminiApiKey && userData.serperApiKey) {
      // User has old format, migrate to new format
      const migratedKey = {
        id: `key_${Date.now()}`,
        label: 'Primary',
        geminiApiKey: userData.geminiApiKey,
        serperApiKey: userData.serperApiKey,
        usageCount: userData.researchCount || 0,
        lastUsed: userData.lastResearch || null,
        createdAt: userData.createdAt || new Date(),
      }
      apiKeys = [migratedKey]
      
      // Update user document with new format
      await userRef.update({
        apiKeys,
        stats: {
          totalApiCalls: (userData.researchCount || 0) * 7, // Estimate
          totalResearches: userData.researchCount || 0,
          standardResearches: userData.researchCount || 0,
          multiAgentResearches: 0,
        },
      })
    }
    const maskedKeys = apiKeys.map((key: any, index: number) => ({
      id: key.id || `key_${index}`,
      label: key.label || `API Key ${index + 1}`,
      geminiApiKey: maskApiKey(key.geminiApiKey),
      serperApiKey: maskApiKey(key.serperApiKey),
      usageCount: key.usageCount || 0,
      lastUsed: key.lastUsed || null,
      createdAt: key.createdAt || null,
    }))

    const stats = userData.stats || {
      totalApiCalls: 0,
      totalResearches: 0,
      standardResearches: 0,
      multiAgentResearches: 0,
    }

    return NextResponse.json({
      apiKeys: maskedKeys,
      stats,
      keyCount: apiKeys.length,
    })
  } catch (error) {
    console.error('Fetch keys error:', error)
    return NextResponse.json({ error: 'Failed to fetch API keys' }, { status: 500 })
  }
}

// POST - Add new API key pair
export async function POST(request: Request) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const JWT_SECRET = getJwtSecret()
    const { payload } = await jwtVerify(token, JWT_SECRET)
    const username = payload.username as string

    const { label, geminiApiKey, serperApiKey } = await request.json()

    if (!geminiApiKey) {
      return NextResponse.json({ error: 'Gemini API key is required' }, { status: 400 })
    }

    const { db } = getFirebaseAdmin()
    const userRef = db.collection('users').doc(username)
    const userDoc = await userRef.get()

    if (!userDoc.exists) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // If no Serper key provided, reuse from primary key
    let finalSerperKey = serperApiKey
    if (!finalSerperKey) {
      const userData = userDoc.data()!
      const existingKeys = userData.apiKeys || []
      if (existingKeys.length > 0 && existingKeys[0].serperApiKey) {
        finalSerperKey = existingKeys[0].serperApiKey
      } else if (userData.serperApiKey) {
        // Fallback to old format
        finalSerperKey = userData.serperApiKey
      } else {
        return NextResponse.json({ error: 'Serper API key is required for your first key' }, { status: 400 })
      }
    }

    const newKey = {
      id: `key_${Date.now()}`,
      label: label || `API Key ${(userDoc.data()!.apiKeys?.length || 0) + 1}`,
      geminiApiKey,
      serperApiKey: finalSerperKey,
      usageCount: 0,
      lastUsed: null,
      createdAt: new Date(),
    }

    await userRef.update({
      apiKeys: FieldValue.arrayUnion(newKey),
    })

    return NextResponse.json({
      success: true,
      message: 'API key added successfully',
      key: {
        id: newKey.id,
        label: newKey.label,
        geminiApiKey: maskApiKey(geminiApiKey),
        serperApiKey: maskApiKey(finalSerperKey),
        usageCount: 0,
        lastUsed: null,
      },
    })
  } catch (error) {
    console.error('Add key error:', error)
    return NextResponse.json({ error: 'Failed to add API key' }, { status: 500 })
  }
}

// PUT - Update existing API key
export async function PUT(request: Request) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const JWT_SECRET = getJwtSecret()
    const { payload } = await jwtVerify(token, JWT_SECRET)
    const username = payload.username as string

    const { keyId, label, geminiApiKey, serperApiKey } = await request.json()

    if (!keyId) {
      return NextResponse.json({ error: 'Key ID is required' }, { status: 400 })
    }

    const { db } = getFirebaseAdmin()
    const userRef = db.collection('users').doc(username)
    const userDoc = await userRef.get()

    if (!userDoc.exists) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const userData = userDoc.data()!
    const apiKeys = userData.apiKeys || []
    const keyIndex = apiKeys.findIndex((k: any) => k.id === keyId)

    if (keyIndex === -1) {
      return NextResponse.json({ error: 'API key not found' }, { status: 404 })
    }

    // Update only provided fields
    if (label) apiKeys[keyIndex].label = label
    if (geminiApiKey && !geminiApiKey.includes('••••')) {
      apiKeys[keyIndex].geminiApiKey = geminiApiKey
    }
    if (serperApiKey && !serperApiKey.includes('••••')) {
      apiKeys[keyIndex].serperApiKey = serperApiKey
    }

    await userRef.update({ apiKeys })

    return NextResponse.json({
      success: true,
      message: 'API key updated successfully',
    })
  } catch (error) {
    console.error('Update key error:', error)
    return NextResponse.json({ error: 'Failed to update API key' }, { status: 500 })
  }
}

// DELETE - Remove API key
export async function DELETE(request: Request) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const JWT_SECRET = getJwtSecret()
    const { payload } = await jwtVerify(token, JWT_SECRET)
    const username = payload.username as string

    const { searchParams } = new URL(request.url)
    const keyId = searchParams.get('keyId')

    if (!keyId) {
      return NextResponse.json({ error: 'Key ID is required' }, { status: 400 })
    }

    const { db } = getFirebaseAdmin()
    const userRef = db.collection('users').doc(username)
    const userDoc = await userRef.get()

    if (!userDoc.exists) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const userData = userDoc.data()!
    const apiKeys = userData.apiKeys || []
    
    if (apiKeys.length <= 1) {
      return NextResponse.json({ error: 'Cannot delete the last API key' }, { status: 400 })
    }

    const filteredKeys = apiKeys.filter((k: any) => k.id !== keyId)

    if (filteredKeys.length === apiKeys.length) {
      return NextResponse.json({ error: 'API key not found' }, { status: 404 })
    }

    await userRef.update({ apiKeys: filteredKeys })

    return NextResponse.json({
      success: true,
      message: 'API key deleted successfully',
    })
  } catch (error) {
    console.error('Delete key error:', error)
    return NextResponse.json({ error: 'Failed to delete API key' }, { status: 500 })
  }
}

function maskApiKey(key: string): string {
  if (!key || key.length < 8) return '••••••••'
  return key.substring(0, 4) + '••••••••' + key.substring(key.length - 4)
}
