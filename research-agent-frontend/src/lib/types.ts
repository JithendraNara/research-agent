export interface User {
  username: string
  email: string
  passwordHash: string
  geminiApiKey: string
  serperApiKey: string
  createdAt: Date
  lastLogin?: Date
}

export interface JWTPayload {
  username: string
  email: string
}
