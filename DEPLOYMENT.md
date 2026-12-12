# Zaika Restaurant — Supabase & Vercel Deployment Guide

## 1. Environment Variables
Set these **server-side** environment variables in Vercel (Project Settings → Environment Variables) and in `.env.local` for local `vercel dev`:

| Variable Name | Description |
| :--- | :--- |
| `SUPABASE_URL` | Your Supabase project URL (e.g., `https://xxxx.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase `service_role` secret key (found in Supabase → Project Settings → API). **Never** expose this in frontend code. |

---

## 2. Supabase Database Setup
1. Create a new project in [Supabase](https://supabase.com/).
2. Open the **SQL Editor** in your Supabase dashboard.
3. Copy and run the entire contents of `supabase/schema.sql`.
4. Verify that:
   - `restaurant_tables` has **10 rows** (`Table 1` through `Table 10`).
   - `reservations` has exclusion constraints `no_overlapping_table_booking`, `no_duplicate_email_booking`, and `no_duplicate_phone_booking`.
   - `rate_limits` table and RPC functions (`check_rate_limit`, `get_table_availability`, `create_reservation`) are created.
   - Row Level Security (RLS) is enabled on all tables.

---

## 3. Deploy to Vercel
1. Push this repository to GitHub/GitLab/Bitbucket (ensure `.env` and `.env.local` are **not** committed).
2. Import the repository into [Vercel](https://vercel.com/).
3. Framework Preset: **Other** (Static HTML + `/api` Serverless Functions).
4. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Vercel **Environment Variables**.
5. Click **Deploy**.

---

## 4. Verification Checklist
After deploying:
1. Open `/reservation.html` and verify all **10 tables** load with **Available** status.
2. Submit a reservation for **Table 3** — verify a booking confirmation card appears with a `ZAIKA-XXXXXX` code, and **Table 3** immediately updates to **Reserved**.
3. Try booking **Table 3** again for the same/overlapping time (within 90 minutes) with a different customer — verify the backend returns **HTTP 409** (`TABLE_ALREADY_RESERVED`).
4. Try booking **Table 4** using the **same email or phone number** for the same/overlapping time — verify the backend returns **HTTP 409** (`CUSTOMER_DUPLICATE_BOOKING`).
5. Submit more than 5 reservation requests within 15 minutes from the same IP — verify the backend returns **HTTP 429** (`RATE_LIMIT_EXCEEDED`).
