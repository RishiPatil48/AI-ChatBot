<<<<<<< HEAD
# Contexta AI

A full-stack chatbot built with **Flask** and **Google Gemini** (`gemini-3.5-flash-lite`).
It remembers the conversation, formats Markdown and code, and fetches **live weather** from Open-Meteo.

## Features
- Separate multi-turn memory for each conversation, with sidebar switching while replies continue
- Markdown rendering with `marked.js` (headings, lists, tables, code blocks with **Copy code**)
- Upload and analyze PDFs, images, and common text/code files; attachments appear in the composer
- Live current weather (Open-Meteo geocoding + current conditions, via Python `urllib`, no API key needed)
- Retry with exponential backoff for `429` and `503` errors
- Friendly handling of invalid API key, network failure, empty messages and server errors
- Responsive collapsible sidebar, light/dark theme, animated Contexta mark, and password visibility toggle
- Animated wave backgrounds and cursor-triggered bubble effects across the landing, sign-in, and chat screens
- Animated Contexta AI landing page and a glowing, glass-style sign-in experience
- Bold, letter-spaced Contexta AI wordmark and a larger attachment control icon

## Project structure
```
AI_Chatbot/
├── chat.py            Flask backend (routes, Gemini, weather, retries)
├── requirements.txt
├── .env.example       Template for your API key
├── users.sqlite3      Local account database (created automatically; ignored by Git)
├── .gitignore
├── README.md
├── templates/
│   ├── _brand_mark.html  Shared Contexta AI star logo
│   ├── landing.html   Public landing page
│   ├── auth.html      Sign-in and sign-up
│   └── index.html     Chat interface
└── static/
    ├── style.css
    ├── chatbot1.js
    └── images/           Existing decorative image assets
```

## Setup on Windows (VS Code)
1. Install Python 3.9+ and open the `AI_Chatbot` folder in VS Code.
2. Open the terminal (Ctrl + `) and run:
```bash
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```
3. Get a free key at https://aistudio.google.com/apikey
4. Copy `.env.example` to a new file named `.env` and set your key:
```env
GEMINI_API_KEY=your_actual_api_key_here
FLASK_SECRET_KEY=use-a-long-random-value
```
5. Run:
```bash
python chat.py
```
6. Open **http://127.0.0.1:5000** in your browser. The Contexta AI splash screen appears for 1.5 seconds, then the sign-in page opens; use its signup link if you need an account.

The local SQLite database stores account email addresses and one-way password hashes. It is not committed to Git. For a demo, you can register with `demo@contexta.local` and `ContextaDemo2026!`; these are sample credentials, so choose a different password for personal use.

(macOS/Linux: activate with `source venv/bin/activate`.)

## API endpoints
| Method | Route   | Body                                      | Result                              |
|--------|---------|-------------------------------------------|-------------------------------------|
| POST   | `/chat` | `message`, `conversation_id`, optional `files` (multipart form) | `{"reply": "..."}` or `{"error": "..."}` |
| POST   | `/clear`| `{"conversation_id": "UUID"}`             | `{"status": "cleared"}`             |

## How it works
- **Memory:** `get_chat()` creates a Gemini chat for each signed-in user and conversation UUID. Switching chats does not cancel in-flight requests; replies are added to the conversation that started them. `/clear` removes only the selected chat's memory. The sidebar list is held in browser memory and clears on page reload; Gemini chat state is in server memory and resets when the server restarts.
- **Uploads:** PDF, JPEG, PNG, and WebP files are sent to Gemini as in-memory parts. UTF-8 text/code files are included as prompt context. Up to five files can be attached, each at most 10 MB and 14 MB total; extracted text is limited to 100,000 characters. Files are not saved to the app's local disk. The selected files are processed by Google's Gemini API.
- **Context:** Gemini is instructed to answer general questions and use the confirmed Contexta AI feature list when users ask about this chatbot. It should not invent deployment or account details.
- **Weather:** if the message contains words like *weather*, *temperature*, *humidity* or *wind speed*, the backend extracts the city, geocodes it, fetches current conditions, and gives the real numbers to Gemini to phrase. Because it avoids Google Search grounding, it does not hit the grounding quota (429).
- **Retries:** `send_with_retry()` waits 1s, 2s, 4s, 8s on `429`/`503` before showing an error. The lightweight flash-lite model also reduces 503 busy errors.
- **Security:** the API key is only read by the backend from `.env`; `.env` is in `.gitignore`.

## Demo script
1. `Write a short Python function to check for prime numbers.` (code formatting + Copy code)
2. `My name is Alex and my project is on ARM processors.` then `What is my name and topic?` (per-chat memory)
3. Attach a PDF/image or a `.txt`/code file and ask Contexta to summarize it.
4. Start another chat while a response is in progress, then return to the original conversation.
5. `What is the weather today in Bengaluru?` (live weather), then click **Clear chat** to wipe that chat's memory.

## Troubleshooting
- **"API key is invalid"**: re-check `.env` (no quotes or spaces), then restart `python chat.py`.
- **"GEMINI_API_KEY is missing"**: make sure `.env` is beside `chat.py` in the `AI_Chatbot` folder. The app loads this file relative to its script, regardless of the terminal's current directory. Restart the server after changing it.
- **"Gemini rejected the request" or "API key is invalid"**: verify that `GEMINI_API_KEY` is a valid Gemini API key and that the configured model is available to your account. The server terminal logs the diagnostic; never paste API keys into chat or source code.
- **429 / 503**: wait a minute; the app already retries automatically.
- **Weather says it can't reach the service**: check your internet connection.
=======
# AI-ChatBot
>>>>>>> 6bbdbe600b6dd2dd042047e4ebe2a0549e1377f7
