<div align="center">

# Contexta AI

**A full-stack AI chatbot with multi-conversation memory, file analysis and live weather.**

![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-backend-000000?logo=flask&logoColor=white)
![Gemini](https://img.shields.io/badge/Google-Gemini-8E75B2?logo=googlegemini&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-accounts-003B57?logo=sqlite&logoColor=white)

[Features](#features) · [Architecture](#architecture) · [Quick start](#quick-start) · [API](#api-reference) · [Troubleshooting](#troubleshooting)

</div>

---

## Overview

Contexta AI is built with **Flask** and **Google Gemini** (`gemini-3.5-flash-lite`). It keeps a separate memory for each conversation, renders Markdown and code, analyzes uploaded files, and answers weather questions with live data from [Open-Meteo](https://open-meteo.com/).

## Features

| Area | Capabilities |
|---|---|
| **Conversations** | Separate multi-turn memory per chat, and sidebar switching while replies continue |
| **Rendering** | Markdown via `marked.js` (headings, lists, tables, code blocks with **Copy code**) |
| **File analysis** | PDF, image and text/code uploads, shown as attachments in the composer |
| **Live weather** | Open-Meteo geocoding and current conditions via `urllib`, with no API key needed |
| **Resilience** | Exponential backoff for `429` and `503`, with friendly error messages |
| **Interface** | Landing page, glass-style sign-in, collapsible sidebar, light/dark theme, password visibility toggle |
| **Visual design** | Animated brand mark, wave backgrounds and cursor-triggered bubble effects |

## Architecture

```mermaid
flowchart LR
    U(["User"]) --> UI["Browser UI<br/>HTML, CSS, JavaScript"]
    UI -->|"POST /chat, /clear"| API["Flask backend<br/>chat.py"]
    API --> DB[("SQLite<br/>users.sqlite3")]
    API --> MEM[["In-memory chat sessions<br/>per user and conversation"]]
    API -->|"prompt and files"| GEM["Google Gemini API"]
    API -->|"weather questions"| OM["Open-Meteo API"]
```

### Request lifecycle

```mermaid
sequenceDiagram
    actor User
    participant UI as Browser
    participant API as Flask
    participant W as Open-Meteo
    participant G as Gemini

    User->>UI: Send message and optional files
    UI->>API: POST /chat (multipart form)
    API->>API: Get chat for user and conversation UUID
    opt Weather keywords detected
        API->>W: Geocode city and fetch conditions
        W-->>API: Current weather data
    end
    API->>G: Send prompt with context
    G-->>API: Generated reply
    API-->>UI: JSON reply or error
    UI-->>User: Render Markdown
```

### Retry strategy

`send_with_retry()` backs off on `429` and `503` responses before showing an error.

```mermaid
flowchart LR
    A["Send request"] --> B{"429 or 503?"}
    B -->|No| C["Handle response"]
    B -->|Yes| D{"Retries left?"}
    D -->|"Yes: wait 1s, 2s, 4s, 8s"| A
    D -->|No| E["Show friendly error"]
```

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript, `marked.js` |
| Backend | Python, Flask |
| AI model | Google Gemini (`gemini-3.5-flash-lite`) |
| Database | SQLite |
| External data | Open-Meteo |

## Quick start

### Prerequisites

- Python 3.9 or later
- A free [Gemini API key](https://aistudio.google.com/apikey)

### Installation

Open the `AI_Chatbot` project folder in a terminal, then create a virtual environment:

```bash
python -m venv venv

# Windows
venv\Scripts\activate

# macOS / Linux
source venv/bin/activate

pip install -r requirements.txt
```

### Configuration

Copy `.env.example` to `.env` in the same folder as `chat.py`, then set your values:

```env
GEMINI_API_KEY=your_actual_api_key_here
FLASK_SECRET_KEY=use-a-long-random-value
```

### Run

```bash
python chat.py
```

Open **http://127.0.0.1:5000**. The splash screen shows for 1.5 seconds, followed by the sign-in page. Use the signup link to create an account.

> **Demo account:** you can register with `demo@contexta.local` / `ContextaDemo2026!`. These are public sample credentials, so use a different password for personal accounts.

## Project structure

```text
AI_Chatbot/
├── chat.py               # Flask backend: routes, Gemini, weather, retries
├── requirements.txt
├── .env.example          # Environment variable template
├── users.sqlite3         # Account database (auto-created, git-ignored)
├── .gitignore
├── README.md
├── templates/
│   ├── _brand_mark.html  # Shared Contexta AI logo
│   ├── landing.html      # Public landing page
│   ├── auth.html         # Sign-in and sign-up
│   └── index.html        # Chat interface
└── static/
    ├── style.css
    ├── chatbot1.js
    └── images/           # Decorative assets
```

## API reference

| Method | Route | Request | Response |
|---|---|---|---|
| `POST` | `/chat` | `message`, `conversation_id`, optional `files` (multipart form) | `{"reply": "..."}` or `{"error": "..."}` |
| `POST` | `/clear` | `{"conversation_id": "UUID"}` | `{"status": "cleared"}` |

## How it works

**Memory.** `get_chat()` creates one Gemini chat for each signed-in user and conversation UUID. Switching chats does not cancel requests in progress, and each reply returns to the conversation that started it. `/clear` removes only the selected chat's memory.

**Context.** Gemini answers general questions and uses the confirmed feature list when asked about Contexta AI. It is instructed not to invent deployment or account details.

**Weather.** Messages mentioning *weather*, *temperature*, *humidity* or *wind speed* trigger a city lookup. The real readings are passed to Gemini to phrase the answer. This avoids Google Search grounding and its quota limits.

### Upload limits

| Limit | Value |
|---|---|
| Supported types | PDF, JPEG, PNG, WebP, UTF-8 text/code |
| Files per message | 5 |
| Size per file | 10 MB |
| Total size | 14 MB |
| Extracted text | 100,000 characters |

## Security and privacy

- The API key is read only by the backend from `.env`, which is git-ignored.
- Passwords are stored as one-way hashes alongside account email addresses.
- Uploaded files are not saved to the app's local disk. They **are sent to Google's Gemini API** for processing.

## Known limitations

- The sidebar conversation list is held in the browser and clears on page reload.
- Chat memory lives in server memory and resets when the server restarts.

## Demo walkthrough

| Step | Try this | Demonstrates |
|---|---|---|
| 1 | `Write a short Python function to check for prime numbers.` | Code formatting and Copy code |
| 2 | `My name is Alex and my project is on ARM processors.` then `What is my name and topic?` | Per-chat memory |
| 3 | Attach a PDF, image or code file and ask for a summary | File analysis |
| 4 | Start another chat while a reply is loading, then switch back | Concurrent conversations |
| 5 | `What is the weather today in Bengaluru?` | Live weather |
| 6 | Click **Clear chat** | Memory reset |

## Troubleshooting

| Problem | Solution |
|---|---|
| **API key is invalid** or **Gemini rejected the request** | Check `GEMINI_API_KEY` in `.env` (no quotes or spaces) and confirm your account can use the configured model. See the server terminal log, then restart. |
| **GEMINI_API_KEY is missing** | Place `.env` beside `chat.py` and restart the server. |
| **429 / 503 errors** | The app retries automatically. If they persist, wait a minute and try again. |
| **Weather service unreachable** | Check your internet connection. |

> Never paste API keys into the chat or source code.
