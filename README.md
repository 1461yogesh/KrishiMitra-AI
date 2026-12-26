# 🌱 KrishiMitra AI — Intelligent Agriculture Assistant

\<p align="center">
&#x20; \<strong>Empowering Farmers Through Artificial Intelligence\</strong>
\</p>

\<p align="center">
&#x20; An AI-powered smart agriculture platform designed to help farmers make informed decisions about crop cultivation, farming expenses, weather conditions, market prices, and agricultural problems.
\</p>

\<p align="center">
&#x20; \<img src="[https://img.shields.io/badge/Project-KrishiMitra%20AI-green?style=for-the-badge](https://img.shields.io/badge/Project-KrishiMitra%20AI-green?style=for-the-badge)" />
&#x20; \<img src="[https://img.shields.io/badge/AI-Powered-blueviolet?style=for-the-badge](https://img.shields.io/badge/AI-Powered-blueviolet?style=for-the-badge)" />
&#x20; \<img src="[https://img.shields.io/badge/Platform-Web-success?style=for-the-badge](https://img.shields.io/badge/Platform-Web-success?style=for-the-badge)" />
\</p>

---

## 📌 1. Project Overview

**KrishiMitra AI** is an intelligent agriculture assistance platform developed to support farmers through artificial intelligence, digital technology, and agricultural information services.

Agriculture is one of the most important sectors of the Indian economy. However, farmers frequently face challenges related to crop selection, cultivation schedules, plant diseases, unpredictable weather, agricultural investments, profitability, and market prices.

KrishiMitra AI aims to address these challenges by providing an integrated digital platform where farmers can access useful agricultural information and AI-powered assistance.

The platform combines an AI conversational assistant with smart farming utilities to make agricultural decision-making easier and more accessible.

The initial development focus was Uttar Pradesh, with the broader vision of supporting farmers across India.

## 🎯 2. Project Objectives

- Make agricultural knowledge more accessible.
- Provide AI-powered farming assistance.
- Help farmers understand crop-related problems.
- Support crop selection and cultivation planning.
- Estimate farming investment and profitability.
- Provide weather-related information.
- Help farmers access mandi price information.
- Maintain individual farm information and locations.
- Support Hindi, English, and Hinglish interactions.

## ✨ 3. Key Features

### 🤖 AI Farming Assistant

The AI assistant is designed to help farmers with agricultural questions and farming-related problems.

Capabilities include:

- Crop-related question answering.
- Agricultural guidance.
- Farming problem analysis.
- Crop cultivation suggestions.
- Conversational AI interaction.
- Hindi, English, and Hinglish communication.

### 🌾 Smart Crop Recommendations

The platform helps farmers understand crop-related decisions.

Features include:

- Crop recommendations.
- Crop suitability guidance.
- Crop timing information.
- Cultivation-related suggestions.
- Explanations behind recommendations.

### 💰 Farming Cost & Profit Calculator

A financial planning feature designed to help farmers understand the economics of cultivation.

Features include:

- Estimated farming investment.
- Cultivation cost analysis.
- Expected revenue calculations.
- Estimated profit and loss.
- Crop-wise financial planning.

*Calculations are estimates and depend on the input values and assumptions provided by the user.*

### 🌦️ Weather Information

Weather-related information helps farmers consider environmental conditions while planning agricultural activities.

Features include:

- Weather information.
- Location-related weather support.
- Weather-based farming considerations.

### 📊 Mandi Market Prices

The market module is designed to help farmers access agricultural commodity price information.

Features include:

- Crop selection.
- Mandi price checking.
- Market information retrieval.
- Commodity-related market data.

Availability depends on the configured market data provider and API service.

### 📍 My Farms

A dedicated farm management module that allows users to maintain information about their agricultural land.

Features include:

- Add and manage farms.
- Save farm locations.
- Select locations using a map pin.
- Store latitude and longitude.
- Maintain individual farm information.

### 🌐 Multilingual Experience

The platform is designed with Indian farmers in mind.

Supported conversational languages include:

- Hindi
- English
- Hinglish

## 🛠️ 4. Technology Stack

| Technology               | Purpose                                      |
| ------------------------ | -------------------------------------------- |
| HTML5                    | Web application structure                    |
| CSS3                     | User interface and styling                   |
| JavaScript               | Application functionality                    |
| Gemini API               | AI-powered conversational assistance         |
| Google AI Studio         | Gemini API configuration                     |
| Supabase                 | Backend and cloud services, where configured |
| Google OAuth             | Authentication                               |
| Weather API              | Weather information integration              |
| Mandi Data API           | Agricultural market information              |
| Maps / Location Services | Farm location management                     |
| Netlify                  | Deployment and hosting                       |
| Git & GitHub             | Version control                              |

*The exact API providers, frontend framework, and backend integrations should match the current repository implementation.*

## 🏗️ 5. System Architecture

KrishiMitra AI combines a web application frontend with AI services and external information providers.

```text
                   FARMER
                      |
                      v
              KRISHIMITRA AI
                WEB INTERFACE
                      |
                      v
               APPLICATION LOGIC
                      |
        +-------------+-------------+
        |             |             |
        v             v             v
    GEMINI AI     WEATHER API    MANDI API
        |             |             |
        v             v             v
    AI ANSWERS    WEATHER DATA   MARKET DATA
        |             |             |
        +-------------+-------------+
                      |
                      v
               FARMING ASSISTANCE
                      |
                      v
              INFORMED DECISIONS
```

Additional application services support authentication, user information, farm management, and location-related functionality where configured.

## 🧠 6. Artificial Intelligence Integration

KrishiMitra AI integrates Google's Gemini API to provide AI-powered conversational assistance.

### AI Workflow

1. The farmer opens the AI assistant.
2. The farmer submits a farming-related question.
3. The application processes the request.
4. The request is sent to the configured Gemini AI service.
5. Gemini generates a response.
6. The application displays the response to the farmer.

### AI Capabilities

- Agricultural question answering.
- Crop-related guidance.
- Farming recommendations.
- Conversational assistance.
- Multilingual interactions.

### AI Configuration

The Gemini API key is obtained through Google AI Studio.

For security, API credentials should be stored using the appropriate environment configuration and must never be committed to a public repository.

## 🌦️ 7. External API Integrations

KrishiMitra AI uses external services to extend its functionality.

| Service                 | Function                   |
| ----------------------- | -------------------------- |
| Gemini API              | AI farming assistance      |
| Weather Provider        | Weather information        |
| Mandi Data Provider     | Agricultural market prices |
| Google OAuth            | User authentication        |
| Maps / Location Service | Farm location selection    |

External services may experience rate limits, downtime, network errors, or temporary unavailability.

## 🔐 8. Authentication & User Management

The platform supports user authentication functionality, including:

- Google sign-in.
- Email-based authentication.
- User account management.
- Password recovery.
- Email confirmation.
- Session-based access.

Authentication configuration depends on the connected backend and identity provider.

## 📍 9. Farm Location Management

One of the important features of KrishiMitra AI is the My Farms module.

Farmers can save their farm locations using a map-based location selection interface.

The location information can include:

- Farm name.
- Location details.
- Latitude.
- Longitude.
- Other supported farm information.

This provides a foundation for location-aware farming assistance and future agricultural features.

## 🚀 10. Installation & Setup

### Prerequisites

- Git
- Modern web browser.
- Code editor (VS Code recommended).
- Google AI Studio account.
- Gemini API key.
- Supabase account, if required by the current project configuration.
- Required API credentials.

### Step 1: Clone Repository

```bash
git clone [GITHUB_REPOSITORY_URL]
```

### Step 2: Open Project

```bash
cd KrishiMitra-AI
```

### Step 3: Install Dependencies

If the project contains a `package.json` file:

```bash
npm install
```

If the project uses static HTML, CSS, and JavaScript without a package manager, use the configured local development server instead.

### Step 4: Configure Gemini API

Create an API key using Google AI Studio and configure it according to the project's environment setup.

### Step 5: Configure Backend

Set up the required authentication, database, and application services if they are part of the current deployment.

### Step 6: Configure External APIs

Provide the required credentials for weather, mandi, and mapping services.

### Step 7: Run Application

Start the application using the project's configured development command or local web server.

Open the application in your browser.

## 🔑 11. Environment Variables

Create a local environment configuration using the variable names expected by the application.

Example:

```env
GEMINI_API_KEY=your_gemini_api_key

SUPABASE_URL=your_supabase_project_url
SUPABASE_PUBLISHABLE_KEY=your_publishable_key

WEATHER_API_KEY=your_weather_api_key
MANDI_API_KEY=your_mandi_api_key
```

These are illustrative configuration names. Only configure variables actually required by the project.

**Security Guidelines:**

- Never upload API keys to GitHub.
- Keep `.env` files in `.gitignore`.
- Do not expose private credentials in frontend JavaScript.
- Use a secure server-side integration for secrets that must remain private.
- Rotate any credentials accidentally exposed publicly.

## 📂 12. Main Application Modules

| Module               | Description                                    |
| -------------------- | ---------------------------------------------- |
| AI Assistant         | Conversational agricultural assistance         |
| Crop Recommendations | Crop selection and cultivation guidance        |
| Cost Calculator      | Farming investment and profitability estimates |
| Weather              | Weather-related information                    |
| Mandi                | Agricultural market price information          |
| My Farms             | Farm information and location management       |
| Authentication       | User registration and login                    |
| Settings             | User preferences and application configuration |

## 📱 13. User Interface & Experience

KrishiMitra AI focuses on providing an accessible and farmer-friendly experience.

The design objectives include:

- Premium green-and-white visual identity.
- Responsive mobile-friendly interface.
- Simple navigation.
- Clear information presentation.
- Multilingual accessibility.
- Multiple theme options.
- Easy access to agricultural utilities.

## 🌍 14. Target Audience

KrishiMitra AI is designed for:

- Individual farmers.
- Small and medium-scale agricultural producers.
- Agricultural students.
- Farming communities.
- Agriculture-related learners.
- Users interested in smart farming technology.

## 🔮 15. Future Enhancements

Potential future improvements include:

- Advanced crop disease identification using image analysis.
- AI-based crop monitoring.
- More comprehensive regional agricultural recommendations.
- Improved mandi data coverage.
- Advanced weather-based alerts.
- Soil health information integration.
- Agricultural scheme information.
- Enhanced farm analytics.
- Additional Indian language support.
- More advanced AI-powered decision support.

## 📸 16. Screenshots

Add application screenshots inside a `screenshots/` folder.

Suggested structure:

```text
screenshots/
├── dashboard.png
├── ai-assistant.png
├── crop-recommendations.png
├── cost-calculator.png
├── weather.png
├── mandi.png
└── my-farms.png
```

Example:

```markdown
![KrishiMitra AI Dashboard](screenshots/dashboard.png)
```

## 🤝 17. Contributing

Contributions and suggestions are welcome.

1. Fork the repository.
2. Create a new feature branch.
3. Make your changes.
4. Test your implementation.
5. Submit a pull request.

## 📄 18. License

Choose and add an appropriate open-source license before distributing the project. Until a license is added, all rights remain reserved by the copyright holder.

## 👨‍💻 19. Developer

**Developed by:** [YOUR_NAME]

**Project:** KrishiMitra AI

**Category:** Artificial Intelligence / Smart Agriculture / Web Development

**AI Integration:** Google Gemini

**Repository:** [GITHUB_REPOSITORY_URL]

---

\<p align="center">   \<strong>KrishiMitra AI — Smart Farming. Better Decisions. Brighter Future.\</strong> \</p>

\<p align="center">   🌱 Technology for Farmers, Innovation for Agriculture. ❤️ \</p>
