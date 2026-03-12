/**
 * Benefits Advisor — Express API Server
 *
 * Port  : 3001 (proxied from Vite at 5173 via /api/*)
 * Routes: /api/extract    POST  PDF → ExtractedPlan
 *         /api/recommend  POST  plans + profile → Recommendation
 *         /api/chat       POST  messages + context → assistant reply
 */

import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { extractRouter } from './routes/extract.js'
import { recommendRouter } from './routes/recommend.js'
import { chatRouter } from './routes/chat.js'

const app = express()
const PORT = Number(process.env.PORT ?? 3001)

// ── Middleware ──────────────────────────────────────────────────────────────
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173'

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no Origin header (Salesforce Named Credential callouts, curl, etc.)
      if (!origin) return callback(null, true)
      // Allow configured origin(s)
      const allowed = CORS_ORIGIN.split(',').map((o) => o.trim())
      if (allowed.includes(origin)) return callback(null, true)
      callback(new Error(`Origin ${origin} not allowed by CORS`))
    },
    credentials: true,
  })
)
app.use(express.json({ limit: '10mb' }))

// ── Routes ──────────────────────────────────────────────────────────────────
app.use('/api/extract', extractRouter)
app.use('/api/recommend', recommendRouter)
app.use('/api/chat', chatRouter)

// ── Health check ────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    hasApiKey: Boolean(process.env.ANTHROPIC_API_KEY),
    timestamp: new Date().toISOString(),
  })
})

// ── Global error handler ────────────────────────────────────────────────────
app.use(
  (
    err: Error & { status?: number },
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error('[server error]', err.message)
    res.status(err.status ?? 500).json({
      error: err.message ?? 'Internal server error',
      ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
    })
  }
)

// ── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✅ Benefits Advisor API running on http://localhost:${PORT}`)
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn('⚠️  ANTHROPIC_API_KEY not set — AI features will use mock fallbacks\n')
  }
})
