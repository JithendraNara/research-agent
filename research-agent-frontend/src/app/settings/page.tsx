'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface Profile {
  username: string
  email: string
  geminiApiKey: string
  serperApiKey: string
  createdAt: string
  researchCount: number
}

export default function SettingsPage() {
  const router = useRouter()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)

  // Form states
  const [email, setEmail] = useState('')
  const [geminiApiKey, setGeminiApiKey] = useState('')
  const [serperApiKey, setSerperApiKey] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // Track if keys are being edited
  const [editingGemini, setEditingGemini] = useState(false)
  const [editingSerper, setEditingSerper] = useState(false)

  useEffect(() => {
    fetchProfile()
  }, [])

  const fetchProfile = async () => {
    try {
      const res = await fetch('/api/auth/profile')
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/')
          return
        }
        throw new Error('Failed to fetch profile')
      }
      const data = await res.json()
      setProfile(data)
      setEmail(data.email)
      setGeminiApiKey(data.geminiApiKey)
      setSerperApiKey(data.serperApiKey)
    } catch (error) {
      console.error('Error fetching profile:', error)
      setMessage({ type: 'error', text: 'Failed to load profile' })
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage(null)
    setSaving(true)

    // Validate password confirmation
    if (newPassword && newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'New passwords do not match' })
      setSaving(false)
      return
    }

    try {
      const updates: Record<string, string> = {}
      
      if (email !== profile?.email) {
        updates.email = email
      }
      
      if (editingGemini && geminiApiKey && !geminiApiKey.includes('••••')) {
        updates.geminiApiKey = geminiApiKey
      }
      
      if (editingSerper && serperApiKey && !serperApiKey.includes('••••')) {
        updates.serperApiKey = serperApiKey
      }
      
      if (newPassword) {
        updates.currentPassword = currentPassword
        updates.newPassword = newPassword
      }

      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to update profile')
      }

      setMessage({ type: 'success', text: 'Profile updated successfully!' })
      
      // Reset password fields
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setEditingGemini(false)
      setEditingSerper(false)
      
      // Refresh profile data
      fetchProfile()
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-950 via-zinc-950 to-blue-950">
        <div className="flex items-center gap-3 text-emerald-400">
          <svg className="animate-spin h-8 w-8" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-xl">Loading profile...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen p-4 md:p-8 bg-gradient-to-br from-emerald-950 via-zinc-950 to-blue-950 relative overflow-hidden">
      {/* Background effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 -left-32 w-96 h-96 rounded-full orb-gradient-1 blur-3xl opacity-30 animate-float" />
        <div className="absolute bottom-1/4 -right-32 w-96 h-96 rounded-full orb-gradient-2 blur-3xl opacity-30 animate-float-delayed" />
      </div>

      <div className="max-w-2xl mx-auto relative z-10">
        {/* Header */}
        <header className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Link 
              href="/dashboard"
              className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span>Back</span>
            </Link>
          </div>
          <h1 className="text-2xl font-bold text-white">Settings</h1>
          <div className="w-20" /> {/* Spacer for centering */}
        </header>

        {/* Profile Card */}
        <div className="bg-zinc-900/70 backdrop-blur-lg rounded-2xl p-6 md:p-8 shadow-2xl border border-emerald-700/30 animate-fade-in">
          {/* User Info Header */}
          <div className="flex items-center gap-4 mb-8 pb-6 border-b border-zinc-700/50">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-emerald-500 to-blue-500 flex items-center justify-center text-2xl font-bold text-white">
              {profile?.username?.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">@{profile?.username}</h2>
              <p className="text-zinc-400 text-sm">
                Member since {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString() : 'N/A'}
              </p>
              <p className="text-emerald-400 text-sm">{profile?.researchCount || 0} researches completed</p>
            </div>
          </div>

          {/* Message */}
          {message && (
            <div className={`mb-6 p-4 rounded-lg ${
              message.type === 'success' 
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' 
                : 'bg-red-500/20 text-red-300 border border-red-500/30'
            }`}>
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                placeholder="your@email.com"
              />
            </div>

            {/* Gemini API Key */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">
                Gemini API Key
              </label>
              <div className="relative">
                <input
                  type={editingGemini ? 'text' : 'password'}
                  value={editingGemini ? geminiApiKey : profile?.geminiApiKey || ''}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                  disabled={!editingGemini}
                  className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all disabled:opacity-60"
                  placeholder="AIzaSy..."
                />
                <button
                  type="button"
                  onClick={() => {
                    if (editingGemini) {
                      setGeminiApiKey(profile?.geminiApiKey || '')
                    } else {
                      setGeminiApiKey('')
                    }
                    setEditingGemini(!editingGemini)
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-emerald-400 hover:text-emerald-300 transition-colors"
                >
                  {editingGemini ? 'Cancel' : 'Change'}
                </button>
              </div>
              {editingGemini && (
                <p className="mt-1 text-xs text-zinc-500">Enter your new Gemini API key</p>
              )}
            </div>

            {/* Serper API Key */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">
                Serper API Key
              </label>
              <div className="relative">
                <input
                  type={editingSerper ? 'text' : 'password'}
                  value={editingSerper ? serperApiKey : profile?.serperApiKey || ''}
                  onChange={(e) => setSerperApiKey(e.target.value)}
                  disabled={!editingSerper}
                  className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all disabled:opacity-60"
                  placeholder="Enter Serper API key"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (editingSerper) {
                      setSerperApiKey(profile?.serperApiKey || '')
                    } else {
                      setSerperApiKey('')
                    }
                    setEditingSerper(!editingSerper)
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-emerald-400 hover:text-emerald-300 transition-colors"
                >
                  {editingSerper ? 'Cancel' : 'Change'}
                </button>
              </div>
              {editingSerper && (
                <p className="mt-1 text-xs text-zinc-500">Enter your new Serper API key</p>
              )}
            </div>

            {/* Divider */}
            <div className="border-t border-zinc-700/50 pt-6">
              <h3 className="text-lg font-semibold text-white mb-4">Change Password</h3>
              
              {/* Current Password */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Current Password
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                  placeholder="Enter current password"
                />
              </div>

              {/* New Password */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                  placeholder="Enter new password (min 6 characters)"
                />
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                  placeholder="Confirm new password"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-semibold rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/30"
            >
              {saving ? (
                <>
                  <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Saving...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Save Changes
                </>
              )}
            </button>
          </form>
        </div>

        {/* Danger Zone */}
        <div className="mt-6 bg-red-950/30 backdrop-blur-lg rounded-2xl p-6 border border-red-700/30 animate-fade-in-up">
          <h3 className="text-lg font-semibold text-red-400 mb-2">Danger Zone</h3>
          <p className="text-zinc-400 text-sm mb-4">
            Account deletion is permanent and cannot be undone.
          </p>
          <button
            type="button"
            className="px-4 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-600/30 rounded-lg transition-all text-sm"
            onClick={() => alert('Contact admin to delete your account')}
          >
            Delete Account
          </button>
        </div>
      </div>
    </div>
  )
}
