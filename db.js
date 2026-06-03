'use strict'

const path = require('path')
const fs   = require('fs')
const initSqlJs = require('sql.js')

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'tracking.db')

let db = null

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS emails (
    id          TEXT PRIMARY KEY,
    recipient   TEXT NOT NULL,
    subject     TEXT DEFAULT '',
    thread_id   TEXT DEFAULT '',
    sent_at     TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
  );
  CREATE TABLE IF NOT EXISTS events (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    email_id    TEXT NOT NULL,
    type        TEXT NOT NULL,
    link_url    TEXT,
    ip          TEXT,
    user_agent  TEXT,
    occurred_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_events_email ON events(email_id);
`

function save() {
  const data = db.export()
  fs.writeFileSync(DB_PATH, Buffer.from(data))
}

async function init() {
  const SQL = await initSqlJs()
  if (fs.existsSync(DB_PATH)) {
    const buf = fs.readFileSync(DB_PATH)
    db = new SQL.Database(buf)
  } else {
    db = new SQL.Database()
  }
  db.run(SCHEMA)
  save()
  return db
}

module.exports = {
  init,

  registerEmail(id, { recipient, subject, threadId, sentAt }) {
    db.run(
      `INSERT OR IGNORE INTO emails (id, recipient, subject, thread_id, sent_at)
       VALUES (?, ?, ?, ?, ?)`,
      [id, recipient, subject || '', threadId || '', sentAt || new Date().toISOString()]
    )
    save()
  },

  logEvent(emailId, type, { linkUrl, ip, userAgent } = {}) {
    db.run(
      `INSERT INTO events (email_id, type, link_url, ip, user_agent)
       VALUES (?, ?, ?, ?, ?)`,
      [emailId, type, linkUrl || null, ip || null, userAgent || null]
    )
    save()
  },

  getAllEmails() {
    const stmt = db.prepare(`
      SELECT
        e.id, e.recipient, e.subject, e.thread_id, e.sent_at, e.created_at,
        COUNT(CASE WHEN ev.type = 'open'  THEN 1 END) AS open_count,
        COUNT(CASE WHEN ev.type = 'click' THEN 1 END) AS click_count,
        MAX(CASE WHEN ev.type = 'open'  THEN ev.occurred_at END) AS last_opened_at,
        MAX(CASE WHEN ev.type = 'click' THEN ev.occurred_at END) AS last_clicked_at
      FROM emails e
      LEFT JOIN events ev ON ev.email_id = e.id
      GROUP BY e.id
      ORDER BY e.sent_at DESC
    `)
    const rows = []
    while (stmt.step()) rows.push(stmt.getAsObject())
    stmt.free()
    return rows
  },

  getEvents(emailId) {
    const stmt = db.prepare(
      `SELECT * FROM events WHERE email_id = ? ORDER BY occurred_at DESC`,
      [emailId]
    )
    const rows = []
    while (stmt.step()) rows.push(stmt.getAsObject())
    stmt.free()
    return rows
  }
}
