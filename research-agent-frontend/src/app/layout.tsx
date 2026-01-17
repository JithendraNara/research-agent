import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Research Agent | AI-Powered Research',
  description: 'Your personal AI research assistant powered by Gemini',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen animate-gradient">
        {children}
      </body>
    </html>
  )
}
