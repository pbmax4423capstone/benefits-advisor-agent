/**
 * POST /api/extract
 *
 * Accepts a multipart form-data upload with a single PDF file.
 * Returns a UI-shaped Plan object (extraction via Claude).
 *
 * Request : multipart/form-data  { file: <PDF>, planIndex: "0" }
 * Response: { plan: Plan }  |  { error: string }
 */

import { Router, Request, Response, NextFunction } from 'express'
import multer from 'multer'
import pdfParse from 'pdf-parse'
import { extractPlanFromText } from '../services/claude.js'
import { extractedToUIPlan } from '../adapters/planAdapter.js'

export const extractRouter = Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },   // 20 MB max
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true)
    } else {
      cb(new Error('Only PDF files are accepted'))
    }
  },
})

extractRouter.post(
  '/',
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No PDF file provided' })
      }

      const planIndex = Number(req.body.planIndex ?? 0)
      const planId = `plan-${planIndex + 1}-${Date.now()}`
      const fileName = req.file.originalname

      // ── 1. Extract text from PDF ────────────────────────────────────────
      let pdfText: string
      try {
        const parsed = await pdfParse(req.file.buffer)
        pdfText = parsed.text
        if (!pdfText.trim()) {
          return res.status(422).json({
            error: 'PDF appears to have no extractable text. Please ensure it is not scanned.',
          })
        }
      } catch (pdfErr) {
        return res.status(422).json({
          error: 'Could not parse PDF. Please ensure the file is a valid, text-based PDF.',
        })
      }

      // ── 2. Send to Claude for structured extraction ─────────────────────
      const extracted = await extractPlanFromText(pdfText, planId, fileName)

      // ── 3. Adapt to UI Plan shape ───────────────────────────────────────
      const uiPlan = extractedToUIPlan(extracted, planIndex, fileName)

      res.json({
        plan: uiPlan,
        extractedPlan: extracted,           // Keep raw for scoring engine
        warnings: extracted.rawExtractionNotes ?? [],
      })
    } catch (err) {
      next(err)
    }
  }
)
