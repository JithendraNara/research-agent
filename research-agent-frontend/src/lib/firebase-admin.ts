import { initializeApp, getApps, cert, applicationDefault, App } from 'firebase-admin/app'
import { getFirestore, Firestore } from 'firebase-admin/firestore'

let app: App
let db: Firestore

function getFirebaseAdmin() {
  if (!getApps().length) {
    // Check if we have a service account JSON (for local development)
    const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT
    
    if (serviceAccountJson) {
      // Local development with service account
      const serviceAccount = JSON.parse(serviceAccountJson)
      app = initializeApp({
        credential: cert(serviceAccount),
        projectId: process.env.GOOGLE_CLOUD_PROJECT || 'agent-portfolio',
      })
    } else {
      // Cloud Run - use Application Default Credentials
      app = initializeApp({
        credential: applicationDefault(),
        projectId: process.env.GOOGLE_CLOUD_PROJECT || 'agent-portfolio',
      })
    }
  } else {
    app = getApps()[0]
  }

  if (!db) {
    db = getFirestore(app)
  }

  return { app, db }
}

export { getFirebaseAdmin }
