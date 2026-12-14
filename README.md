# KrishiMitra AI 2.0.1

## Existing GitHub + Render update
1. Pehle current GitHub commit ID note karo. ZIP ko naye folder mein extract karo. Is fresh copy mein .env mat daalo.
2. GitHub repo root par public folder aur alerts.py, mandi.py, server.py, store.py, monitor.py, preflight.py, requirements.txt ko ek hi commit mein update karo. public folder ka naam same rakho. server.py root mein aur core.js public ke andar rehna chahiye. No new SQL required for V2.0. Keep the existing Render service.
3. Existing Supabase, admin and dashboard settings rakho. LOCAL_DEMO=0, APP_ORIGIN=https://krishimitra-ai-rtcd.onrender.com and MANDI_WORKER=1 on just one running server if you want background checks. A sleeping instance cannot monitor round the clock.
4. For test, market and weather emails set BREVO_API_KEY and ALERT_FROM to a Brevo transactional API key and verified sender in Render only. Verify Render outbound ranges in Brevo if IP restrictions are on. Supabase Auth emails use separate settings. A successful send request cannot confirm inbox delivery.
5. After deployment reload with Ctrl+F5 and check AI 2.0.1. Open once online and let the offline cache finish. Offline mode uses the separate guest planner. Sign-in, cloud save, weather, map tiles and satellite imagery need connectivity. Test from a second device before public rollout. If necessary revert the GitHub commit and redeploy the previous release.

Never commit .env, .venv, sqlite files, personal exports or credentials. Do not copy your test runner to the server. The optional render.yaml is for a new service only. A new database uses database.sql once in a dedicated project. Keep admin membership restricted. For local Windows use copy your existing .env next to Start-Windows.bat in a separate private copy. Use a local APP_ORIGIN and disable MANDI_WORKER on a second copy. The installer defaults to a local demo without a configured .env.

## What changed
Includes prior weather, export, and Brevo patches. New satellite requests check NOAA-20, Aqua, Terra and Suomi NPP for the requested date. The older image search checks NOAA-20 and Aqua. Dates remain visible. Cloud cover and gaps are possible. 429 stops further requests. The worker now observes weather cooldowns before database scans. Optional icons no longer block offline installation. Static shell fallback handles 5xx responses. Account data and API requests are excluded from shell caching.

The new privacy and terms pages describe current behavior in English with Hindi summaries. Before wider rollout the operator should confirm support contacts, actual retention practices and provider settings. No legal review is implied.

## Checks
Use a clean, isolated test folder without .env or production credentials. Install requirements and run python -m unittest discover -s tests. Browser regression scripts need Playwright, Chromium, and CHROME_BIN if using a custom executable. tests/sdk.cjs uses Node. test_ui.py expects a separate local demo server at port 8123 with ADMIN_USER_IDS=demo. The external Live-Check utility is for the Windows operator only. No production keys are included.
