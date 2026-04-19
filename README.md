# Aura Study

Aura Study is an adaptive study assistant with a React frontend and a Flask backend. It watches webcam activity, estimates a study state, adjusts the study environment, processes PDFs into notes, answers questions from study material, and suggests breaks or recovery actions when focus drops.

## Features

- Webcam-based study-state detection with states like `Focused`, `Tired`, `Distracted`, and `Confused`
- Adaptive ambience guidance returned from the backend
- PDF upload, summarization, key topic extraction, and study question generation
- AI-assisted module notes and question answering over study content
- Confusion support with simplified explanations and related video suggestions
- Break recommendation and anti-procrastination math challenges
- Real-time updates through Socket.IO

## Tech Stack

- Frontend: React, Vite, React Router, Socket.IO client
- Backend: Flask, Flask-CORS, Flask-SocketIO
- Vision and document processing: OpenCV, Pillow, PyMuPDF
- AI/NLP: Transformers, Sentence Transformers, TensorFlow

## Project Structure

```text
.
|-- backend/
|   |-- app.py
|   `-- requirements.txt
|-- src/
|-- public/
|-- uploads/
|-- package.json
|-- requirements.txt
`-- README.md
```

## Prerequisites

- Node.js 18+
- Python 3.10+
- `pip`

## Setup

### 1. Install frontend dependencies

```bash
npm install
```

### 2. Install Python dependencies

From the project root:

```bash
pip install -r requirements.txt
```

Or from the backend folder:

```bash
cd backend
pip install -r requirements.txt
```

### 3. Create a `.env` file in the project root

Example:

```env
VITE_API_BASE_URL=http://127.0.0.1:5000
YOUTUBE_API_KEY=your_youtube_api_key
DEEPSEEK_API_KEY=your_deepseek_api_key
DEEPSEEK_MODEL=deepseek-chat
PORT=5000
FLASK_DEBUG=true
```

Notes:
- `YOUTUBE_API_KEY` is optional. Without it, the backend falls back to scraping YouTube search results.
- `DEEPSEEK_API_KEY` is optional. Without it, the app falls back to local summarization and QA helpers.
- `tensorflow`, `torch`, and transformer-based features are heavier dependencies and may take longer to install.

## Running the App

### Start the backend

```bash
cd backend
python app.py
```

The Flask server runs on `http://127.0.0.1:5000` by default.

### Start the frontend

From the project root:

```bash
npm run dev
```

The Vite dev server will usually run on `http://127.0.0.1:5173`.

## Main API Endpoints

- `GET /api/health` - backend health check
- `POST /api/emotion-detect` - detect study state from a webcam frame
- `POST /api/adaptive-plan` - return adaptive ambience and support actions
- `POST /api/upload-pdf` - upload a PDF and generate summary metadata
- `POST /api/ai/pdf-notes` - create module-style notes from a PDF
- `POST /api/ai/respond` - answer questions using provided context
- `POST /api/confusion-help` - return simplified help and video suggestions
- `POST /api/generate-math-problem` - generate a recovery math challenge
- `GET /api/session-insights/<session_id>` - return recent session insights

## Notes About Dependencies

The backend imports these direct Python packages:

- `flask`
- `flask-cors`
- `flask-socketio`
- `requests`
- `beautifulsoup4`
- `PyMuPDF`
- `opencv-python`
- `Pillow`
- `numpy`
- `python-dotenv`
- `transformers`
- `sentence-transformers`
- `torch`
- `tensorflow`

If you want, we can also split these into `requirements.txt` and a lighter `requirements-min.txt` for faster setup on systems that do not need the full AI stack.
