'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

interface UserInfo {
  username: string
  email: string
  isAdmin?: boolean
  keyCount?: number
}

interface Perspective {
  perspective: string
  icon: string
  focus: string
  result: string
  success: boolean
}

interface ResearchResult {
  result?: string
  summary?: string
  perspectives?: Perspective[]
  mode: string
  keysUsed?: number
  total_api_calls?: number
}

export default function Dashboard() {
  const [topic, setTopic] = useState('')
  const [result, setResult] = useState<ResearchResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [user, setUser] = useState<UserInfo | null>(null)
  const [history, setHistory] = useState<Array<{topic: string, result: string, mode: string, timestamp: string}>>([])
  const [copied, setCopied] = useState(false)
  const [researchMode, setResearchMode] = useState<'standard' | 'multi-agent'>('standard')
  const [keyCount, setKeyCount] = useState(1)
  const router = useRouter()

  useEffect(() => {
    Promise.all([
      fetch('/api/auth/check'),
      fetch('/api/auth/keys'),
    ]).then(async ([authRes, keysRes]) => {
      if (!authRes.ok) { router.push('/'); return }
      const authData = await authRes.json()
      const keysData = keysRes.ok ? await keysRes.json() : { keyCount: 1 }
      
      setUser({ 
        username: authData.username, 
        email: authData.email, 
        isAdmin: authData.username === 'admin' 
      })
      setKeyCount(keysData.keyCount || 1)
      
      const saved = localStorage.getItem(`history_${authData.username}`)
      if (saved) setHistory(JSON.parse(saved))
    })
  }, [router])

  const handleResearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!topic.trim()) return
    setLoading(true)
    setError('')
    setResult(null)

    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          topic,
          mode: researchMode,
        }),
      })
      const data = await res.json()
      if (res.ok) {
        setResult(data)
        const displayResult = data.summary || data.result || ''
        const newEntry = { 
          topic, 
          result: displayResult, 
          mode: data.mode || researchMode,
          timestamp: new Date().toISOString() 
        }
        const newHistory = [newEntry, ...history].slice(0, 10)
        setHistory(newHistory)
        if (user) localStorage.setItem(`history_${user.username}`, JSON.stringify(newHistory))
      } else {
        setError(data.error || 'Research failed')
      }
    } catch (err) {
      setError('Connection failed')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/')
  }

  const copyResult = () => {
    const textToCopy = result?.summary || result?.result || ''
    navigator.clipboard.writeText(textToCopy)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-grid flex items-center justify-center">
        <div className="flex items-center gap-3 text-zinc-500">
          <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          Loading...
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-grid relative">
      <div className="orb-1" />
      <div className="orb-2" />
      
      <div className="relative z-10 p-4 md:p-6 lg:p-8">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <header className="flex items-center justify-between mb-8 animate-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <div>
                <h1 className="text-lg font-semibold text-white">Research Agent</h1>
                <p className="text-xs text-zinc-600">Gemini 2.0 Flash</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {user.isAdmin && (
                <button onClick={() => router.push('/admin')} className="btn-secondary flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span className="hidden sm:inline">Admin</span>
                </button>
              )}
              
              <div className="hidden sm:flex items-center gap-3 px-3 py-2 rounded-xl bg-zinc-900/50 border border-zinc-800">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-semibold text-white ${user.isAdmin ? 'bg-amber-600' : 'bg-emerald-600'}`}>
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <div className="text-sm">
                  <p className="text-zinc-300 font-medium">{user.username}</p>
                  <p className="text-zinc-600 text-xs">{user.email}</p>
                </div>
              </div>

              <button onClick={() => router.push('/settings')} className="btn-secondary" title="Settings">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </button>

              <button onClick={handleLogout} className="btn-secondary" title="Logout">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          </header>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Main Panel */}
            <div className="lg:col-span-2 space-y-6">
              {/* Search */}
              <div className="card p-6 animate-in" style={{animationDelay: '0.1s'}}>
                <form onSubmit={handleResearch}>
                  <label className="block text-sm font-medium text-zinc-400 mb-3">
                    What would you like to research?
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="input pr-14 text-base"
                      placeholder="e.g., Latest AI breakthroughs in healthcare"
                      disabled={loading}
                    />
                    <button
                      type="submit"
                      disabled={loading || !topic.trim()}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-700 disabled:cursor-not-allowed flex items-center justify-center transition-all"
                    >
                      {loading ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                        </svg>
                      )}
                    </button>
                  </div>

                  {/* Research Mode Toggle */}
                  <div className="mt-4 flex items-center gap-4">
                    <span className="text-sm text-zinc-500">Mode:</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setResearchMode('standard')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                          researchMode === 'standard'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                        }`}
                      >
                        Standard
                      </button>
                      <button
                        type="button"
                        onClick={() => setResearchMode('multi-agent')}
                        disabled={keyCount < 2}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                          researchMode === 'multi-agent'
                            ? 'bg-purple-600 text-white'
                            : keyCount < 2
                            ? 'bg-zinc-800 text-zinc-600 cursor-not-allowed'
                            : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                        }`}
                        title={keyCount < 2 ? 'Add more API keys in Settings to enable' : `Use ${keyCount} keys in parallel`}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                        Multi-Agent ({keyCount} keys)
                      </button>
                    </div>
                  </div>

                  {researchMode === 'multi-agent' && keyCount >= 2 && (
                    <p className="mt-2 text-xs text-purple-400">
                      ⚡ {keyCount} researchers will analyze your topic from different perspectives in parallel
                    </p>
                  )}

                  {loading && (
                    <div className="flex items-center gap-3 mt-4 text-emerald-400 text-sm">
                      <div className="flex gap-1">
                        <div className="typing-dot" />
                        <div className="typing-dot" />
                        <div className="typing-dot" />
                      </div>
                      <span>
                        {researchMode === 'multi-agent' 
                          ? `Running ${keyCount} parallel researchers...` 
                          : 'Researching and analyzing...'}
                      </span>
                    </div>
                  )}
                </form>
              </div>

              {/* Error */}
              {error && (
                <div className="card border-red-500/30 p-4 flex items-center gap-3 text-red-400 animate-in">
                  <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="text-sm">{error}</span>
                </div>
              )}

              {/* Result */}
              {result && (
                <div className="card p-6 animate-in">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${result.mode === 'multi-agent' ? 'bg-purple-500' : 'bg-emerald-500'}`} />
                      <span className={`text-sm font-medium ${result.mode === 'multi-agent' ? 'text-purple-400' : 'text-emerald-400'}`}>
                        {result.mode === 'multi-agent' 
                          ? `Multi-Agent Complete • ${result.keysUsed || keyCount} perspectives` 
                          : 'Research Complete'}
                      </span>
                      {result.total_api_calls && (
                        <span className="text-xs text-zinc-500 ml-2">
                          ({result.total_api_calls} API calls)
                        </span>
                      )}
                    </div>
                    <button onClick={copyResult} className="btn-secondary text-xs flex items-center gap-2">
                      {copied ? (
                        <>
                          <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          Copied!
                        </>
                      ) : (
                        <>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          </svg>
                          Copy
                        </>
                      )}
                    </button>
                  </div>

                  {/* Summary/Result */}
                  <div className="text-zinc-300 text-[15px] leading-relaxed whitespace-pre-wrap mb-4">
                    {result.summary || result.result}
                  </div>

                  {/* Perspectives (for multi-agent) */}
                  {result.perspectives && result.perspectives.length > 0 && (
                    <div className="border-t border-zinc-700/50 pt-4 mt-4">
                      <h4 className="text-sm font-semibold text-zinc-400 mb-3">Detailed Perspectives</h4>
                      <div className="space-y-3">
                        {result.perspectives.map((p, idx) => (
                          <details key={idx} className="group">
                            <summary className={`flex items-center gap-2 cursor-pointer p-3 rounded-lg ${p.success ? 'bg-zinc-800/50 hover:bg-zinc-800' : 'bg-red-900/20'} transition-all`}>
                              <span className="text-lg">{p.icon}</span>
                              <span className={`text-sm font-medium ${p.success ? 'text-zinc-300' : 'text-red-400'}`}>
                                {p.perspective}
                              </span>
                              <svg className="w-4 h-4 text-zinc-500 ml-auto group-open:rotate-180 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                            </summary>
                            <div className="mt-2 p-3 bg-zinc-900/50 rounded-lg text-sm text-zinc-400 whitespace-pre-wrap">
                              {p.result}
                            </div>
                          </details>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* History */}
              <div className="card p-5 animate-in" style={{animationDelay: '0.2s'}}>
                <h2 className="text-sm font-semibold text-zinc-300 mb-4 flex items-center gap-2">
                  <svg className="w-4 h-4 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Recent
                </h2>
                
                {history.length === 0 ? (
                  <p className="text-zinc-600 text-sm text-center py-4">No history yet</p>
                ) : (
                  <div className="space-y-2">
                    {history.slice(0, 5).map((item, idx) => (
                      <button
                        key={idx}
                        onClick={() => { setTopic(item.topic); setResult({ result: item.result, mode: item.mode }) }}
                        className="w-full text-left p-3 rounded-lg bg-zinc-900/50 hover:bg-zinc-800/50 border border-transparent hover:border-zinc-700 transition-all group"
                      >
                        <div className="flex items-center gap-2">
                          <p className="text-sm text-zinc-300 truncate group-hover:text-emerald-400 transition flex-1">
                            {item.topic}
                          </p>
                          {item.mode === 'multi-agent' && (
                            <span className="text-xs text-purple-400">⚡</span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-600 mt-1">
                          {new Date(item.timestamp).toLocaleDateString()}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Tips */}
              <div className="card p-5 animate-in" style={{animationDelay: '0.3s'}}>
                <h2 className="text-sm font-semibold text-zinc-300 mb-3">Quick Tips</h2>
                <ul className="text-xs text-zinc-500 space-y-2">
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-500 mt-0.5">→</span>
                    Be specific for better results
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-500 mt-0.5">→</span>
                    Ask about current events
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-purple-500 mt-0.5">⚡</span>
                    Multi-Agent for comprehensive research
                  </li>
                </ul>
              </div>

              {/* Status */}
              <div className="card p-5 animate-in" style={{animationDelay: '0.4s'}}>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="text-xs font-medium text-zinc-400">System Status</span>
                </div>
                <div className="space-y-2 text-xs text-zinc-500">
                  <div className="flex justify-between">
                    <span>API</span>
                    <span className="text-emerald-400">Connected</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Model</span>
                    <span className="text-zinc-400">Gemini 2.0</span>
                  </div>
                  <div className="flex justify-between">
                    <span>API Keys</span>
                    <span className={keyCount > 1 ? 'text-purple-400' : 'text-zinc-400'}>{keyCount} configured</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
