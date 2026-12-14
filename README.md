# KrishiMitra AI V2.0

Start with **V2.md** or **KrishiMitra-V2-Guide.pdf** for upgrades. No schema changes are required for Satellite Fix users. Use START.md for first-time account configuration.

Start with **START.md** or **KrishiMitra-V2-Guide.pdf**. For Windows, extract the ZIP, install Python 3.11 or 3.12 with the Windows launcher, and double-click Start-Windows.bat. Keep the terminal open and visit http://127.0.0.1:8000. Choose Local workspace for the full single-user demo. Try the planner opens a separate browser-only workspace.

The frontend is plain HTML, CSS and JavaScript. FastAPI serves it and the API on one origin. No Node build is required. The bundled Supabase browser SDK is third-party code under the included MIT notice. Update and review dependencies before public rollout.

## Manual launch

Copy .env.example to .env. Create and activate a virtual environment. From this directory run

    python -m pip install -r requirements.txt
    python -m uvicorn server:app --host 127.0.0.1 --port 8000

Open Admin with an authorized account to see service status. Public status is limited to app startup settings. Never publish .env, krishi.sqlite3, chat exports, service keys or private datasets. For server deployment upload only the application source and public assets. Set secrets through the host's environment panel.

## Files

- KrishiMitra-V2-Guide.pdf covers Windows, accounts, secrets, cloud hosting and final checks.
- STATUS.md lists each phase and its limits.
- MODEL-CARD.md explains historical errors, assumptions and how to retrain.
- database.sql creates the private Supabase table. Run it in a dedicated project.
- render.yaml describes the single-service deployment.
- tests/test_api.py and test_ui.py contain reproducible checks.

## Data and operations

Browser guest data is local to the site origin. The public app shell can work offline after a successful online visit. Connected accounts need network access. The app never caches private API responses in the service worker. A failed save remains in the current tab until retry or export. JSON export is an archive. There is no automated restore or migration from guest to cloud. Keep the original until you have re-entered records and checked the new copy. Changing a district can clear cached weather, market history and calendar overrides. Add a new farm when preserving old records.

Local workspace uses one shared SQLite identity without default admin privileges and is restricted to loopback. Anyone with local access may see its records. Do not expose it through a tunnel or reverse proxy. Cloud mode checks the Supabase access token on every protected request. The server uses a privileged key only on the backend. Browser roles cannot query km_records directly. Deleting a Supabase Auth user does not erase this generic table automatically. Remove that user's rows by owner_id under your retention policy.

Community messages are visible to signed-in members once approved. Only assign expert roles after checking credentials. Existing posts retain the badge recorded when posted. Remove outdated badges or misleading posts manually. A deleted parent may leave replies in storage. Review moderation and deletion workflows before inviting users.

The backend uses small per-process limits. For public use enforce shared quotas, request size limits, abuse controls, HTTPS and trusted hosts at the edge. Set provider billing caps where available. The app limit resets after restart. Restrict privileged dashboard access, use MFA, maintain backups and test recovery. Set retention for logs. Audit access policies with two real accounts. Publish a privacy notice, consent and deletion contact, including third-party processing and voice services. Confirm commercial data licenses, attribution and quota terms. Arrange local agricultural review and escalation. Keep this an evaluation pilot until those checks pass.

Data providers include [Open-Meteo](https://open-meteo.com/), [data.gov.in](https://data.gov.in/apis/9ef84268-d588-465a-a308-a864a43d0070), [NASA GIBS](https://www.earthdata.nasa.gov/platforms/other/gibs) and optional [Gemini](https://ai.google.dev/). Check the dates and coordinates of external results. No external deployment has been performed.
