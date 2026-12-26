![KrishiMitra AI project banner](docs/project-banner.svg)

<div align="center">
  <h1>🌱 KrishiMitra AI</h1>
  <p><strong>A smart farm-planning assistant for more informed agricultural decisions.</strong></p>
  <p>
    <img src="https://img.shields.io/badge/Frontend-HTML%20%7C%20CSS%20%7C%20JavaScript-E34F26?style=for-the-badge" alt="HTML CSS JavaScript" />
    <img src="https://img.shields.io/badge/Backend-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
    <img src="https://img.shields.io/badge/ML-scikit--learn-F7931E?style=for-the-badge&logo=scikitlearn&logoColor=white" alt="scikit-learn" />
  </p>
  <p>
    <a href="https://krishimitra-ai-rtcd.onrender.com/">Open the KrishiMitra AI deployment ↗</a>
  </p>
</div>

---

## About the project

**KrishiMitra AI** is a web-based agriculture assistant focused on practical farm planning. It combines a browser interface with a Python API and data services for crop planning, farm records, weather, mandi prices, and optional AI-powered chat.

The project is designed around Indian farming contexts and supports an English/Hindi interface. Its outputs are decision-support estimates: farmers should verify local conditions, current market information, and agronomic guidance before making financial or cultivation decisions.

## Features and modules

| Module | Purpose |
|---|---|
| Farm planner | Maintain farm and field details, including area and saved location information |
| Crop planning | Explore crop calendars and compare options using editable planning assumptions |
| Cost and profit tools | Estimate cultivation costs, revenue, net return, ROI, and break-even values |
| Yield research | Review historical district/crop/season yield estimates where a matching series exists |
| Mandi market | Retrieve dated market reports and compare available market observations |
| Weather | View forecast information and configure weather watches for saved farms |
| AI assistant | Optional Gemini-powered agricultural conversation |
| Account and data | Authenticate users and save farm-planning state |

Market and weather information depends on upstream providers. The AI assistant is available only when the server has been configured to enable it.

## Technology stack

| Technology | Role |
|---|---|
| HTML, CSS, JavaScript | Browser interface in `public/` |
| Python | Backend application and data processing |
| FastAPI and Uvicorn | HTTP API and application server |
| Supabase Auth | User identity verification when cloud auth is configured |
| Supabase REST / PostgreSQL | Cloud persistence when configured |
| SQLite | Local persistence fallback |
| Google Gemini API | Optional AI chat service |
| Open-Meteo | Weather forecasts |
| data.gov.in and mandi data provider | Agricultural market reports |
| pandas, NumPy, scikit-learn | Historical yield-model training |
| Pillow and httpx | Image handling and HTTP integrations |

## Architecture

```text
Browser (public/)
      │
      ▼
Python FastAPI application (server.py)
      │
      ├── Authentication checks
      │     └── Supabase Auth, when configured
      │
      ├── Farm and user data
      │     ├── Supabase REST / PostgreSQL
      │     └── SQLite local fallback
      │
      ├── External data providers
      │     ├── Open-Meteo weather
      │     └── Mandi market data
      │
      ├── Optional Gemini chat
      │
      └── Historical yield estimates
            └── data/models.json
```

The FastAPI application serves the static frontend from `public/` and exposes application endpoints under `/api/`.

## Run locally

### 1. Clone the repository

You need access to this private repository.

```bash
git clone https://github.com/1461yogesh/KrishiMitra-AI.git
cd KrishiMitra-AI
```

### 2. Create and activate a virtual environment

**Windows PowerShell**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**macOS / Linux**
```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 3. Install backend dependencies

```bash
python -m pip install -r requirements.txt
```

### 4. Configure local mode or cloud services

Create a `.env` file in the project root. For a local demo without Supabase cloud storage, use:

```env
LOCAL_DEMO=1
```

For cloud-backed storage and authentication, configure the following instead:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_server_side_secret_key
SUPABASE_PUBLISHABLE_KEY=your_browser_publishable_key
```

The cloud data store expects the configured Supabase table and policies from `database.sql`. Keep the service credential on the server only; never expose it in browser JavaScript or commit it to Git.

### 5. Start the application

```bash
uvicorn server:app --reload --host 127.0.0.1 --port 8000
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000).

## Optional service configuration

### Gemini AI assistant

The backend uses the Gemini model `gemini-3.1-flash-lite`. The server enables this integration only when both settings are configured:

```env
GEMINI_FREE_CONFIRMED=1
GEMINI_API_KEY=your_gemini_api_key
```

Keep the Gemini key in the backend environment. Do not add it to files served from `public/`.

### Mandi market data

The server can use a data.gov.in API key for market-data requests:

```env
DATA_GOV_API_KEY=your_data_gov_api_key
```

Market observations are date- and provider-dependent. Missing reports, delayed updates, provider limits, and incomplete responses can affect availability.

### Weather

The weather module requests forecasts from Open-Meteo. Forecast availability depends on location, network access, and the upstream service.

## Historical yield model

The repository includes a district-level yield experiment in `data/models.json`, with its methodology documented in [MODEL-CARD.md](MODEL-CARD.md).

The model card reports:

- 1,915 historical district, crop, and season series across 28 state/territory labels.
- Target years from 2007 through 2016; it does not provide a present-year yield forecast.
- A historical mean absolute error of **2.44 quintals per acre**, compared with **2.63** for the repeat-previous-year baseline on the selected series.

These are retrospective results on filtered historical data, not a guarantee of accuracy for an individual farm or current season. Data coverage, units, changing practices, local conditions, and source quality limit how the estimates should be used. Read the model card before interpreting or refreshing the model.

### Rebuild the yield experiment

Install the optional training dependencies:

```bash
python -m pip install -r ml/requirements.txt
```

Prepare a reviewed CSV following `ml/template.csv`, then run:

```bash
python ml/train.py path/to/reviewed-data.csv --out data/candidate.json
```

Review provenance, units, missing years, local error, and holdout performance before replacing the checked-in model file.

## Project structure

```text
KrishiMitra-AI/
├── public/             # Browser application
├── server.py           # FastAPI app and API routes
├── store.py            # Supabase / SQLite persistence
├── mandi.py            # Market data collection and processing
├── alerts.py           # Weather alerts and subscriptions
├── monitor.py           # Service monitoring helpers
├── data/
│   └── models.json     # Historical yield experiment output
├── ml/
│   ├── train.py        # Yield experiment training script
│   ├── requirements.txt
│   └── template.csv
├── database.sql       # Supabase table definition
├── MODEL-CARD.md      # Model methodology and limitations
└── requirements.txt   # Backend dependencies
```

## Important limitations and responsible use

- Crop calendars, default water bands, costs, prices, and yield values include teaching or planning assumptions; replace them with locally reviewed information.
- Yield estimates are available only for matching historical series and are not current-season guarantees.
- Market prices are dated reports, not guaranteed sale prices.
- Weather forecasts can change and may be unavailable.
- Profit and break-even calculations depend on user-entered inputs and omitted costs.
- AI-generated responses can be incomplete or incorrect. Verify important agricultural decisions with local experts and trusted sources.

## Deployment

The repository's configured deployment URL is:

**[https://krishimitra-ai-rtcd.onrender.com/](https://krishimitra-ai-rtcd.onrender.com/)**

Cloud deployment requires the appropriate server environment variables, Supabase configuration, and provider credentials. Never place backend-only secrets in the static frontend.

## Developer and license

**Developer:** [Yogesh Kumar](https://github.com/1461yogesh)  
**Repository:** [1461yogesh/KrishiMitra-AI](https://github.com/1461yogesh/KrishiMitra-AI)  
**License:** MIT (as listed in the repository metadata)

---

<div align="center">
  <strong>KrishiMitra AI — Smarter planning, better-informed farming.</strong>
  <p><sub>Technology should help farmers make informed decisions—not replace local knowledge.</sub></p>
</div>
