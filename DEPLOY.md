# Deploying the Pixel Tracking Server to Render.com

## What you need
- A Render.com account (render.com)
- This folder pushed to a GitHub repo

## Step 1 — Push to GitHub

```bash
cd "/Users/moxsha/Software/Email Campaign/pixel-server"
git init
git add .
git commit -m "Initial pixel tracking server"
# Create a new repo on github.com (e.g. "email-pixel-server"), then:
git remote add origin https://github.com/YOUR_USERNAME/email-pixel-server.git
git push -u origin main
```

## Step 2 — Create a Web Service on Render

1. Go to https://dashboard.render.com → **New → Web Service**
2. Connect your GitHub repo (`email-pixel-server`)
3. Render will auto-detect the `render.yaml` — confirm settings:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment:** Node
   - **Plan:** Starter ($7/mo) — needed for the persistent disk

> ⚠️ **Free plan limitation:** The free plan sleeps after 15 mins of inactivity.
> A sleeping server won't log email opens (pixel requests arrive instantly and
> the cold-start takes ~30s). Use at minimum the **Starter plan** so the
> server stays awake and the disk persists your data.

## Step 3 — Add Persistent Disk

If not auto-created by render.yaml:
1. In your service → **Disks** tab → **Add Disk**
2. Mount path: `/var/data`
3. Size: 1 GB

Then set the environment variable:
- `DB_PATH` = `/var/data/tracking.db`

## Step 4 — Deploy

Click **Deploy**. In ~2 minutes your server will be live at:
```
https://email-pixel-server.onrender.com
```

Test it:
```bash
curl https://email-pixel-server.onrender.com/health
# → {"ok":true}
```

## Step 5 — Paste the URL into your dashboard

Copy your Render URL and paste it into the **Settings** field at the top
of the Cold Email Reply Dashboard in Cowork.

---

## Troubleshooting your Render account

If your Render account isn't set up correctly, common fixes:
- **Email not verified** — check inbox for Render verification email
- **Credit card required** — Render requires a card even for free services
  (go to Account Settings → Billing)
- **Build failing** — check the Render build logs; usually a Node version mismatch
  (this server requires Node ≥ 18, set via `engines` in package.json)
