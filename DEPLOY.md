# Kartz — Deploy guide

Frontend on **Vercel** (static), backend on **Render** (Node service), DB on **MongoDB Atlas** (free M0), payments via **Flutterwave** (Rwanda MTN MoMo / Airtel Money).

## 1. Database — MongoDB Atlas (free)

1. https://www.mongodb.com/cloud/atlas → free M0 cluster
2. Database Access → add user
3. Network Access → `0.0.0.0/0`
4. Connection string: `mongodb+srv://USER:PASS@cluster0.xxxx.mongodb.net/kartz?retryWrites=true&w=majority`

## 2. Payments — Flutterwave

1. https://dashboard.flutterwave.com → sign up
2. Settings → API → copy **Test Public Key** (`FLWPUBK_TEST-...`) and **Secret Key** (`FLWSECK_TEST-...`)
3. Settings → Webhooks → set callback URL to `https://kartz-backend.onrender.com/api/webhooks/flutterwave` → copy the **Secret Hash**
4. Switch to Live keys when ready for real payments (test mode is full-featured and free)

## 3. Backend — Render

1. New → Web Service → connect `gabriel-codes-droid/Kartz-Online-Store`
2. Render auto-detects `render.yaml` → click "Apply"
3. Set secret env vars in Render dashboard:
   - `MONGO_URI` = Atlas string from step 1
   - `JWT_SECRET` = run `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
   - `FLW_PUBLIC_KEY` / `FLW_SECRET_KEY` / `FLW_SECRET_HASH` = from step 2
   - `CORS_ORIGINS` = your Vercel URL (set after step 4)
4. Deploy → note the URL `https://kartz-backend.onrender.com`
5. Test: `curl https://kartz-backend.onrender.com/api/health`

## 4. Frontend — Vercel

1. New Project → import `gabriel-codes-droid/Kartz-Online-Store`
2. **Root Directory** = `frontend`
3. Framework: **Vite**
4. Env var:
   - `VITE_API_URL` = `https://kartz-backend.onrender.com/api`
5. Deploy → note the URL `https://kartz-frontend.vercel.app`

## 5. Wire CORS

Go back to Render → set `CORS_ORIGINS=https://kartz-frontend.vercel.app` → redeploy.

## 6. End-to-end smoke

- Open Vercel URL → sign up
- Upload an artwork (you'll need to be approved as artist first — use seed admin to promote)
- Browse → click an artwork → click Buy → Flutterwave modal opens
- Pay with Flutterwave test card `4187427415564246` / any future expiry / CVV `123` / PIN `3310` / OTP `12345`
- Verify order created in DB, artwork marked sold, 5% commission tracked

## 7. Make kartz an admin

After signup, in Atlas:
```js
db.users.updateOne({ email: "you@example.com" }, { $set: { role: "admin" } })
```

## Free tier gotchas

- Render free sleeps after 15 min idle → first buy attempt takes ~30s to wake
- Flutterwave test mode: no real money moves, but the flow is identical
- Uploads/ lives on Render's ephemeral disk — for production, swap to S3/Cloudinary
