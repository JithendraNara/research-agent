'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface ApiKey {
  id: string
  label: string
  geminiApiKey: string
  serperApiKey: string
  usageCount: number
  lastUsed: string | null
}

interface Stats {
  totalApiCalls: number
  totalResearches: number
  standardResearches: number
  multiAgentResearches: number
}

interface Profile {
  username: string
  email: string
  createdAt: string
}

export default function SettingsPage() {
  const router = useRouter()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)

  // Form states
  const [email, setEmail] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // Add key modal
  const [showAddKey, setShowAddKey] = useState(false)
  const [newKeyLabel, setNewKeyLabel] = useState('')
  const [newGeminiKey, setNewGeminiKey] = useState('')
  const [newSerperKey, setNewSerperKey] = useState('')
  const [addingKey, setAddingKey] = useState(false)

  // Edit key modal
  const [editingKey, setEditingKey] = useState<ApiKey | null>(null)
  const [editLabel, setEditLabel] = useState('')
  const [editGeminiKey, setEditGeminiKey] = useState('')
  const [editSerperKey, setEditSerperKey] = useState('')

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [profileRes, keysRes] = await Promise.all([
        fetch('/api/auth/profile'),
        fetch('/api/auth/keys'),
      ])

      if (!profileRes.ok || !keysRes.ok) {
        if (profileRes.status === 401 || keysRes.status === 401) {
          router.push('/')
          return
        }
        throw new Error('Failed to fetch data')
      }

      const profileData = await profileRes.json()
      const keysData = await keysRes.json()

      setProfile(profileData)
      setEmail(profileData.email)
      setApiKeys(keysData.apiKeys || [])
      setStats(keysData.stats || null)
    } catch (error) {
      console.error('Error fetching data:', error)
      setMessage({ type: 'error', text: 'Failed to load settings' })
    } finally {
      setLoading(false)
    }
  }

  const handleAddKey = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newGeminiKey) {
      setMessage({ type: 'error', text: 'Gemini API key is required' })
      return
    }

    setAddingKey(true)
    try {
      const res = await fetch('/api/auth/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: newKeyLabel || `API Key ${apiKeys.length + 1}`,
          geminiApiKey: newGeminiKey,
          serperApiKey: newSerperKey || '', // Empty string if not provided - backend will reuse primary
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      setMessage({ type: 'success', text: 'API key added successfully!' })
      setShowAddKey(false)
      setNewKeyLabel('')
      setNewGeminiKey('')
      setNewSerperKey('')
      fetchData()
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message })
    } finally {
      setAddingKey(false)
    }
  }

  const handleUpdateKey = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingKey) return

    setSaving(true)
    try {
      const res = await fetch('/api/auth/keys', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyId: editingKey.id,
          label: editLabel,
          geminiApiKey: editGeminiKey,
          serperApiKey: editSerperKey,
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      setMessage({ type: 'success', text: 'API key updated successfully!' })
      setEditingKey(null)
      fetchData()
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message })
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteKey = async (keyId: string) => {
    if (!confirm('Are you sure you want to delete this API key?')) return

    try {
      const res = await fetch(`/api/auth/keys?keyId=${keyId}`, {
        method: 'DELETE',
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      setMessage({ type: 'success', text: 'API key deleted successfully!' })
      fetchData()
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message })
    }
  }

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage(null)
    setSaving(true)

    if (newPassword && newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'New passwords do not match' })
      setSaving(false)
      return
    }

    try {
      const updates: Record<string, string> = {}
      if (email !== profile?.email) updates.email = email
      if (newPassword) {
        updates.currentPassword = currentPassword
        updates.newPassword = newPassword
      }

      if (Object.keys(updates).length === 0) {
        setMessage({ type: 'error', text: 'No changes to save' })
        setSaving(false)
        return
      }

      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      setMessage({ type: 'success', text: 'Profile updated successfully!' })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      fetchData()
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message })
    } finally {
      setSaving(false)
    }
  }

  const openEditModal = (key: ApiKey) => {
    setEditingKey(key)
    setEditLabel(key.label)
    setEditGeminiKey('')
    setEditSerperKey('')
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-950 via-zinc-950 to-blue-950">
        <div className="flex items-center gap-3 text-emerald-400">
          <svg className="animate-spin h-8 w-8" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-xl">Loading settings...</span>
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

      <div className="max-w-3xl mx-auto relative z-10">
        {/* Header */}
        <header className="flex items-center justify-between mb-8">
          <Link href="/dashboard" className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            <span>Back</span>
          </Link>
          <h1 className="text-2xl font-bold text-white">Settings</h1>
          <div className="w-20" />
        </header>

        {/* Message */}
        {message && (
          <div className={`mb-6 p-4 rounded-lg ${message.type === 'success' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-red-500/20 text-red-300 border border-red-500/30'}`}>
            {message.text}
          </div>
        )}

        {/* Profile Card */}
        <div className="bg-zinc-900/70 backdrop-blur-lg rounded-2xl p-6 md:p-8 shadow-2xl border border-emerald-700/30 mb-6">
          <div className="flex items-center gap-4 mb-6 pb-6 border-b border-zinc-700/50">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-emerald-500 to-blue-500 flex items-center justify-center text-2xl font-bold text-white">
              {profile?.username?.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">@{profile?.username}</h2>
              <p className="text-zinc-400 text-sm">
                Member since {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString() : 'N/A'}
              </p>
            </div>
          </div>

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>

            <div className="border-t border-zinc-700/50 pt-4 mt-4">
              <h3 className="text-lg font-semibold text-white mb-4">Change Password</h3>
              <div className="space-y-3">
                <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current password" className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-all" />
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password" className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-all" />
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm new password" className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-all" />
              </div>
            </div>

            <button type="submit" disabled={saving} className="w-full py-3 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-semibold rounded-lg transition-all disabled:opacity-50">
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>

        {/* API Keys Section */}
        <div className="bg-zinc-900/70 backdrop-blur-lg rounded-2xl p-6 md:p-8 shadow-2xl border border-emerald-700/30 mb-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <svg className="w-6 h-6 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
              </svg>
              API Keys ({apiKeys.length})
            </h2>
            <button onClick={() => setShowAddKey(true)} className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-all text-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Key
            </button>
          </div>

          {apiKeys.length > 1 && (
            <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
              <p className="text-emerald-300 text-sm flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span><strong>Multi-Agent Mode Available!</strong> You have {apiKeys.length} keys - use them all in parallel for comprehensive research.</span>
              </p>
            </div>
          )}

          <div className="space-y-4">
            {apiKeys.map((key, index) => (
              <div key={key.id} className="p-4 bg-zinc-800/50 border border-zinc-700 rounded-lg">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white font-bold">
                      {index + 1}
                    </div>
                    <div>
                      <h3 className="font-semibold text-white">{key.label}</h3>
                      <p className="text-xs text-zinc-500">ID: {key.id}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => openEditModal(key)} className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-700 rounded-lg transition-all">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    {apiKeys.length > 1 && (
                      <button onClick={() => handleDeleteKey(key.id)} className="p-2 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div className="p-2 bg-zinc-900/50 rounded text-xs">
                    <span className="text-zinc-500">Gemini:</span>
                    <span className="text-zinc-300 ml-2 font-mono">{key.geminiApiKey}</span>
                  </div>
                  <div className="p-2 bg-zinc-900/50 rounded text-xs">
                    <span className="text-zinc-500">Serper:</span>
                    <span className="text-zinc-300 ml-2 font-mono">{key.serperApiKey}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-4">
                    <span className="text-emerald-400 font-semibold">
                      📊 {key.usageCount.toLocaleString()} API calls
                    </span>
                  </div>
                  <span className="text-zinc-500 text-xs">
                    {key.lastUsed ? `Last used: ${new Date(key.lastUsed).toLocaleDateString()}` : 'Never used'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Usage Stats */}
        {stats && (
          <div className="bg-zinc-900/70 backdrop-blur-lg rounded-2xl p-6 md:p-8 shadow-2xl border border-emerald-700/30">
            <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
              <svg className="w-6 h-6 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              Usage Statistics
            </h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 rounded-xl border border-emerald-500/30">
                <p className="text-3xl font-bold text-emerald-400">{stats.totalApiCalls.toLocaleString()}</p>
                <p className="text-sm text-zinc-400">Total API Calls</p>
              </div>
              <div className="p-4 bg-gradient-to-br from-blue-500/20 to-blue-600/10 rounded-xl border border-blue-500/30">
                <p className="text-3xl font-bold text-blue-400">{stats.totalResearches.toLocaleString()}</p>
                <p className="text-sm text-zinc-400">Total Researches</p>
              </div>
              <div className="p-4 bg-gradient-to-br from-amber-500/20 to-amber-600/10 rounded-xl border border-amber-500/30">
                <p className="text-3xl font-bold text-amber-400">{stats.standardResearches.toLocaleString()}</p>
                <p className="text-sm text-zinc-400">Standard Mode</p>
              </div>
              <div className="p-4 bg-gradient-to-br from-purple-500/20 to-purple-600/10 rounded-xl border border-purple-500/30">
                <p className="text-3xl font-bold text-purple-400">{stats.multiAgentResearches.toLocaleString()}</p>
                <p className="text-sm text-zinc-400">Multi-Agent Mode</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Key Modal */}
      {showAddKey && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-zinc-900 rounded-2xl p-6 max-w-md w-full border border-zinc-700">
            <h3 className="text-xl font-bold text-white mb-4">Add New API Key</h3>
            <form onSubmit={handleAddKey} className="space-y-4">
              <div>
                <label className="block text-sm text-zinc-400 mb-1">Label (optional)</label>
                <input type="text" value={newKeyLabel} onChange={(e) => setNewKeyLabel(e.target.value)} placeholder="e.g., Project Alpha" className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-emerald-500" />
              </div>
              <div>
                <label className="block text-sm text-zinc-400 mb-1">Gemini API Key *</label>
                <input type="text" value={newGeminiKey} onChange={(e) => setNewGeminiKey(e.target.value)} placeholder="AIzaSy..." required className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-emerald-500" />
              </div>
              <div>
                <label className="block text-sm text-zinc-400 mb-1">Serper API Key (optional)</label>
                <input type="text" value={newSerperKey} onChange={(e) => setNewSerperKey(e.target.value)} placeholder="Leave empty to reuse primary Serper key" className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-emerald-500" />
              </div>
              <p className="text-xs text-zinc-500">💡 Tip: Add Gemini keys from different GCP projects. Serper key can be reused (it's per account, not per project).</p>
              <div className="flex gap-3">
                <button type="button" onClick={() => setShowAddKey(false)} className="flex-1 py-3 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg transition-all">Cancel</button>
                <button type="submit" disabled={addingKey} className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-all disabled:opacity-50">
                  {addingKey ? 'Adding...' : 'Add Key'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Key Modal */}
      {editingKey && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-zinc-900 rounded-2xl p-6 max-w-md w-full border border-zinc-700">
            <h3 className="text-xl font-bold text-white mb-4">Edit API Key</h3>
            <form onSubmit={handleUpdateKey} className="space-y-4">
              <div>
                <label className="block text-sm text-zinc-400 mb-1">Label</label>
                <input type="text" value={editLabel} onChange={(e) => setEditLabel(e.target.value)} className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-emerald-500" />
              </div>
              <div>
                <label className="block text-sm text-zinc-400 mb-1">Gemini API Key (leave empty to keep current)</label>
                <input type="text" value={editGeminiKey} onChange={(e) => setEditGeminiKey(e.target.value)} placeholder={editingKey.geminiApiKey} className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-emerald-500" />
              </div>
              <div>
                <label className="block text-sm text-zinc-400 mb-1">Serper API Key (leave empty to keep current)</label>
                <input type="text" value={editSerperKey} onChange={(e) => setEditSerperKey(e.target.value)} placeholder={editingKey.serperApiKey} className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-emerald-500" />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setEditingKey(null)} className="flex-1 py-3 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg transition-all">Cancel</button>
                <button type="submit" disabled={saving} className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-all disabled:opacity-50">
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
