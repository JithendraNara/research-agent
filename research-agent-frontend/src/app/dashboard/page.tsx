'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

interface UserInfo {
  username: string
  email: string
  isAdmin?: boolean
}

export default function Dashboard() {
  const [topic, setTopic] = useState('')
  const [result, setResult] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [user, setUser] = useState<UserInfo | null>(null)
  const [history, setHistory] = useState<Array<{topic: string, result: string, timestamp: string}>>([])
  const router = useRouter()

  useEffect(() => {
    // Check auth and get user info
    fetch('/api/auth/check').then(async res => {
      if (!res.ok) {
        router.push('/')
        return
      }
      const data = await res.json()
      setUser({ 
        username: data.username, 
        email: data.email,
        isAdmin: data.username === 'admin'
      })
      
      // Load history from localStorage (user-specific)
      const saved = localStorage.getItem(`researchHistory_${data.username}`)
      if (saved) setHistory(JSON.parse(saved))
    })
  }, [router])

  const handleResearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!topic.trim()) return

    setLoading(true)
    setError('')
    setResult('')

    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic }),
      })

      const data = await res.json()

      if (res.ok) {
        setResult(data.result)
        // Save to history (user-specific)
        const newEntry = { topic, result: data.result, timestamp: new Date().toISOString() }
        const newHistory = [newEntry, ...history].slice(0, 10)
        setHistory(newHistory)
        if (user) {
          localStorage.setItem(`researchHistory_${user.username}`, JSON.stringify(newHistory))
        }
      } else {
        setError(data.error || 'Research failed')
      }
    } catch (err) {
      setError('Failed to connect to research agent')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/')
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex items-center gap-3 text-zinc-400">
          <svg className="animate-spin w-6 h-6" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          Loading...
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <header className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Research Agent</h1>
              <p className="text-xs text-zinc-500">Powered by Gemini 2.0</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm text-white font-medium">{user.username}</p>
              <p className="text-xs text-zinc-500">{user.email}</p>
            </div>
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold ${
              user.isAdmin 
                ? 'bg-gradient-to-br from-amber-500 to-red-600' 
                : 'bg-gradient-to-br from-purple-500 to-pink-500'
            }`}>
              {user.username.charAt(0).toUpperCase()}
            </div>
            {user.isAdmin && (
              <button
                onClick={() => router.push('/admin')}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-amber-500/20 to-red-500/20 text-amber-400 hover:from-amber-500/30 hover:to-red-500/30 transition-all"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span className="hidden sm:inline">Admin</span>
              </button>
            )}
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-all"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main Research Panel */}
          <div className="lg:col-span-2 space-y-6">
            {/* Search Card */}
            <div className="glass rounded-2xl p-6">
              <form onSubmit={handleResearch} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-300 mb-2">
                    What would you like to research?
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full px-4 py-4 pr-12 rounded-xl bg-zinc-900/50 border border-zinc-700 text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all text-lg"
                      placeholder="e.g., Latest developments in quantum computing"
                      disabled={loading}
                    />
                    <button
                      type="submit"
                      disabled={loading || !topic.trim()}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-gradient-to-r from-cyan-500 to-purple-600 text-white disabled:opacity-50 disabled:cursor-not-allowed hover:from-cyan-400 hover:to-purple-500 transition-all"
                    >
                      {loading ? (
                        <svg className="animate-spin w-6 h-6" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                      ) : (
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                {loading && (
                  <div className="flex items-center gap-3 text-cyan-400 bg-cyan-500/10 px-4 py-3 rounded-xl">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{animationDelay: '0ms'}}></span>
                      <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{animationDelay: '150ms'}}></span>
                      <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{animationDelay: '300ms'}}></span>
                    </div>
                    <span className="text-sm">Agents are researching & analyzing...</span>
                  </div>
                )}
              </form>
            </div>

            {/* Error Message */}
            {error && (
              <div className="flex items-center gap-2 text-red-400 text-sm bg-red-500/10 px-4 py-3 rounded-xl border border-red-500/20">
                <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {error}
              </div>
            )}

            {/* Result Card */}
            {result && (
              <div className="glass rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-green-400">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="font-medium">Research Complete</span>
                </div>
                <div className="prose prose-invert max-w-none">
                  <div className="text-zinc-300 leading-relaxed whitespace-pre-wrap font-light">
                    {result}
                  </div>
                </div>
                <button
                  onClick={() => navigator.clipboard.writeText(result)}
                  className="flex items-center gap-2 text-sm text-zinc-400 hover:text-white transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  Copy to clipboard
                </button>
              </div>
            )}
          </div>

          {/* Sidebar - History */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <svg className="w-5 h-5 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Recent Searches
            </h2>
            
            {history.length === 0 ? (
              <div className="glass rounded-xl p-4 text-center text-zinc-500 text-sm">
                No research history yet
              </div>
            ) : (
              <div className="space-y-2">
                {history.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setTopic(item.topic)
                      setResult(item.result)
                    }}
                    className="w-full glass rounded-xl p-4 text-left hover:bg-zinc-800/50 transition-all group"
                  >
                    <p className="text-sm text-white font-medium truncate group-hover:text-cyan-400 transition-colors">
                      {item.topic}
                    </p>
                    <p className="text-xs text-zinc-500 mt-1">
                      {new Date(item.timestamp).toLocaleDateString()} at{' '}
                      {new Date(item.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {/* User Info Card */}
            <div className="glass rounded-xl p-4 mt-6">
              <h3 className="text-sm font-medium text-zinc-300 mb-3 flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Your Account
              </h3>
              <div className="text-xs text-zinc-500 space-y-1">
                <p>🔑 Using your own API keys</p>
                <p>📊 Research history saved locally</p>
                <p>🔒 Session expires in 7 days</p>
              </div>
            </div>

            {/* Quick Tips */}
            <div className="glass rounded-xl p-4">
              <h3 className="text-sm font-medium text-zinc-300 mb-3">💡 Research Tips</h3>
              <ul className="text-xs text-zinc-500 space-y-2">
                <li>• Be specific for better results</li>
                <li>• Ask about current events</li>
                <li>• Request comparisons or analysis</li>
                <li>• Searches use real-time web data</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
