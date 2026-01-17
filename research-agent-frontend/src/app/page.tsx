'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Step = 'username' | 'password' | 'signup'

export default function LoginPage() {
  const [step, setStep] = useState<Step>('username')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [geminiKey, setGeminiKey] = useState('')
  const [serperKey, setSerperKey] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleUsernameCheck = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim()) return
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/check-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.toLowerCase().trim() }),
      })
      const data = await res.json()
      setStep(data.exists ? 'password' : 'signup')
    } catch (err) {
      setError('Connection failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.toLowerCase().trim(), password }),
      })
      const data = await res.json()
      if (res.ok) {
        router.push('/dashboard')
      } else {
        setError(data.error || 'Invalid credentials')
      }
    } catch (err) {
      setError('Connection failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.toLowerCase().trim(),
          email: email.toLowerCase().trim(),
          password,
          geminiApiKey: geminiKey.trim(),
          serperApiKey: serperKey.trim(),
        }),
      })
      const data = await res.json()
      if (res.ok) {
        router.push('/dashboard')
      } else {
        setError(data.error || 'Signup failed')
      }
    } catch (err) {
      setError('Connection failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const resetFlow = () => {
    setStep('username')
    setPassword('')
    setEmail('')
    setGeminiKey('')
    setSerperKey('')
    setError('')
  }

  return (
    <div className="min-h-screen bg-grid relative overflow-hidden">
      <div className="orb-1" />
      <div className="orb-2" />
      
      <div className="relative z-10 min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-md animate-in">
          {/* Logo */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 mb-5 pulse-ring">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Research Agent</h1>
            <p className="text-zinc-500 text-sm">
              {step === 'username' && 'AI-powered research assistant'}
              {step === 'password' && `Welcome back, ${username}`}
              {step === 'signup' && 'Create your account'}
            </p>
          </div>

          {/* Card */}
          <div className="card p-8">
            {/* Username Step */}
            {step === 'username' && (
              <form onSubmit={handleUsernameCheck} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-2">
                    Username
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="input"
                    placeholder="Enter your username"
                    required
                    autoFocus
                    autoComplete="username"
                  />
                </div>

                {error && <ErrorBox message={error} />}

                <button type="submit" disabled={loading} className="btn-primary w-full">
                  {loading ? <Spinner /> : 'Continue'}
                </button>

                <p className="text-center text-zinc-600 text-xs mt-4">
                  New here? Just enter a username to get started.
                </p>
              </form>
            )}

            {/* Password Step */}
            {step === 'password' && (
              <form onSubmit={handleLogin} className="space-y-5">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm text-zinc-400">
                    Signing in as <span className="text-emerald-400 font-medium">{username}</span>
                  </span>
                  <button type="button" onClick={resetFlow} className="text-xs text-zinc-500 hover:text-white transition">
                    Change
                  </button>
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-2">
                    Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input"
                    placeholder="Enter your password"
                    required
                    autoFocus
                  />
                </div>

                {error && <ErrorBox message={error} />}

                <button type="submit" disabled={loading} className="btn-primary w-full">
                  {loading ? <Spinner /> : 'Sign In'}
                </button>
              </form>
            )}

            {/* Signup Step */}
            {step === 'signup' && (
              <form onSubmit={handleSignup} className="space-y-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-zinc-400">
                    Creating <span className="text-emerald-400 font-medium">{username}</span>
                  </span>
                  <button type="button" onClick={resetFlow} className="text-xs text-zinc-500 hover:text-white transition">
                    Change
                  </button>
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-2">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input"
                    placeholder="you@example.com"
                    required
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-2">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input"
                    placeholder="Min 6 characters"
                    required
                    minLength={6}
                  />
                </div>

                <div className="pt-4 border-t border-zinc-800">
                  <p className="text-xs text-zinc-500 mb-4 flex items-center gap-2">
                    <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                    </svg>
                    Your API keys power your research
                  </p>
                  
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-sm font-medium text-zinc-400">Gemini API Key</label>
                        <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener" 
                           className="text-xs text-emerald-500 hover:text-emerald-400">Get free →</a>
                      </div>
                      <input
                        type="password"
                        value={geminiKey}
                        onChange={(e) => setGeminiKey(e.target.value)}
                        className="input mono text-sm"
                        placeholder="AIzaSy..."
                        required
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-sm font-medium text-zinc-400">Serper API Key</label>
                        <a href="https://serper.dev/" target="_blank" rel="noopener"
                           className="text-xs text-emerald-500 hover:text-emerald-400">Get free →</a>
                      </div>
                      <input
                        type="password"
                        value={serperKey}
                        onChange={(e) => setSerperKey(e.target.value)}
                        className="input mono text-sm"
                        placeholder="Your Serper key"
                        required
                      />
                    </div>
                  </div>
                </div>

                {error && <ErrorBox message={error} />}

                <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
                  {loading ? <Spinner /> : 'Create Account'}
                </button>
              </form>
            )}
          </div>

          {/* Footer */}
          <p className="text-center text-zinc-700 text-xs mt-8">
            Powered by Gemini 2.0 Flash • Deployed on GCP
          </p>
        </div>
      </div>
    </div>
  )
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-3 text-red-400 text-sm bg-red-500/10 border border-red-500/20 px-4 py-3 rounded-xl">
      <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      {message}
    </div>
  )
}

function Spinner() {
  return (
    <svg className="animate-spin w-5 h-5 mx-auto" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  )
}
