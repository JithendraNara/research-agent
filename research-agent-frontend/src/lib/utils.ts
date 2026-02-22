import { jwtVerify, SignJWT } from 'jose'

// JWT_SECRET - MUST be set in environment variables
function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is required but not set')
  }
  return new TextEncoder().encode(secret)
}

// RESEARCH_API_URL - MUST be set in environment variables
function getResearchApiUrl(): string {
  const url = process.env.RESEARCH_API_URL
  if (!url) {
    throw new Error('RESEARCH_API_URL environment variable is required but not set')
  }
  return url
}

// Get admin username from environment or use DB role check
function getAdminUsername(): string {
  const adminUsername = process.env.ADMIN_USERNAME
  if (!adminUsername) {
    throw new Error('ADMIN_USERNAME environment variable is required but not set')
  }
  return adminUsername
}

// Helper to check if user is admin (uses DB role)
async function isUserAdmin(username: string, db: FirebaseFirestore.Firestore): Promise<boolean> {
  try {
    const userDoc = await db.collection('users').doc(username).get()
    if (!userDoc.exists) {
      return false
    }
    const userData = userDoc.data()
    return userData?.isAdmin === true
  } catch {
    return false
  }
}

// Helper function to mask API keys for display
function maskApiKey(key: string): string {
  if (!key || key.length < 8) return '••••••••'
  return key.substring(0, 4) + '••••••••' + key.substring(key.length - 4)
}

export { getJwtSecret, getResearchApiUrl, getAdminUsername, isUserAdmin, jwtVerify, SignJWT, maskApiKey }
