import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import bcrypt from 'bcryptjs'
import { getFirebaseAdmin } from '@/lib/firebase-admin'
import { getJwtSecret, jwtVerify, maskApiKey } from '@/lib/utils'

// GET - Fetch user profile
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
    
    // Read from apiKeys array (new format) or fall back to old single-key format
    const apiKeys = userData.apiKeys || []
    let geminiApiKey = ''
    let serperApiKey = ''
    
    if (apiKeys.length > 0) {
      // Use first key from the array (primary key)
      const primaryKey = apiKeys[0]
      geminiApiKey = primaryKey.geminiApiKey || ''
      serperApiKey = primaryKey.serperApiKey || ''
    } else {
      // Fall back to old format for backward compatibility
      geminiApiKey = userData.geminiApiKey || ''
      serperApiKey = userData.serperApiKey || ''
    }
    
    // Return profile data (mask API keys for display)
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
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const JWT_SECRET = getJwtSecret()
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

    // Handle API keys - support both old format (geminiApiKey/serperApiKey) and new format (apiKeys array)
    const apiKeys = userData.apiKeys || []
    const isNewFormat = apiKeys.length > 0
    
    // Check if new API keys are provided (not masked placeholder)
    const newGeminiKey = geminiApiKey && !geminiApiKey.includes('••••')
    const newSerperKey = serperApiKey && !serperApiKey.includes('••••')
    
    if (newGeminiKey || newSerperKey) {
      if (isNewFormat) {
        // New format: update first key in the array
        const updatedKeys = [...apiKeys]
        if (updatedKeys.length > 0) {
          if (newGeminiKey) {
            updatedKeys[0].geminiApiKey = geminiApiKey
          }
          if (newSerperKey) {
            updatedKeys[0].serperApiKey = serperApiKey
          }
        } else {
          // Create first key if array is empty
          updatedKeys.push({
            id: `key_${Date.now()}`,
            label: 'Primary',
            geminiApiKey: newGeminiKey ? geminiApiKey : '',
            serperApiKey: newSerperKey ? serperApiKey : '',
            usageCount: 0,
            lastUsed: null,
            createdAt: new Date(),
          })
        }
        updates.apiKeys = updatedKeys
      } else {
        // Old format: migrate to new format
        const migratedKey = {
          id: `key_${Date.now()}`,
          label: 'Primary',
          geminiApiKey: newGeminiKey ? geminiApiKey : (userData.geminiApiKey || ''),
          serperApiKey: newSerperKey ? serperApiKey : (userData.serperApiKey || ''),
          usageCount: userData.researchCount || 0,
          lastUsed: userData.lastResearch || null,
          createdAt: userData.createdAt || new Date(),
        }
        updates.apiKeys = [migratedKey]
      }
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
