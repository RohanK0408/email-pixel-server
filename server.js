'use strict'

const express = require('express')
const cors    = require('cors')
const db      = require('./db')

const app  = express()
const PORT = process.env.PORT || 3333

// 1x1 transparent GIF
const PIXEL_GIF = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64'
)

app.use(cors())
app.use(express.json())

// ─── Open tracking pixel ────────────────────────────────────────────────────
// Embed as: <img src="https://YOUR_SERVER/p/EMAIL_ID.gif" width="1" height="1" />
app.get('/p/:emailId.gif', (req, res) => {
  const { emailId } = req.params
  try {
    db.logEvent(emailId, 'open', {
      ip:        req.ip,
      userAgent: req.headers['user-agent']
    })
  } catch (_) {
    // Don't fail if the email isn't registered yet
  }
  res.set({
    'Content-Type':  'image/gif',
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    'Pragma':        'no-cache',
    'Expires':       '0'
  })
  res.send(PIXEL_GIF)
})

// ─── Click tracking redirect ─────────────────────────────────────────────────
// Use as: href="https://YOUR_SERVER/c/EMAIL_ID?url=ENCODED_URL"
app.get('/c/:emailId', (req, res) => {
  const { emailId } = req.params
  const destination = req.query.url || '/'
  try {
    db.logEvent(emailId, 'click', {
      linkUrl:   destination,
      ip:        req.ip,
      userAgent: req.headers['user-agent']
    })
  } catch (_) {}
  res.redirect(302, destination)
})

// ─── Register a sent email ───────────────────────────────────────────────────
// POST /api/emails  { id, recipient, subject, threadId, sentAt }
app.post('/api/emails', (req, res) => {
  const { id, recipient, subject, threadId, sentAt } = req.body
  if (!id || !recipient) {
    return res.status(400).json({ error: 'id and recipient are required' })
  }
  db.registerEmail(id, { recipient, subject, threadId, sentAt })
  res.json({ ok: true, id })
})

// ─── Get all tracked emails with stats ──────────────────────────────────────
app.get('/api/emails', (req, res) => {
  res.json(db.getAllEmails())
})

// ─── Get events for a single email ──────────────────────────────────────────
app.get('/api/emails/:emailId/events', (req, res) => {
  res.json(db.getEvents(req.params.emailId))
})

// ─── Health check ────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ ok: true }))

db.init().then(() => {
  app.listen(PORT, () => {
    console.log(`Pixel tracking server running on port ${PORT}`)
  })
}).catch(err => {
  console.error('Failed to initialize database:', err)
  process.exit(1)
})
