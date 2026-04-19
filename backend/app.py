from collections import deque
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_socketio import SocketIO, emit
from werkzeug.utils import secure_filename
import base64
import io
import json
import os
import random
import re
import requests
import time
import uuid
from urllib.parse import parse_qs, quote_plus, unquote, urljoin, urlparse

import cv2
import numpy as np
from PIL import Image
from bs4 import BeautifulSoup
from dotenv import load_dotenv
from transformers import pipeline

try:
    from sentence_transformers import SentenceTransformer, util
except Exception:
    SentenceTransformer = None
    util = None

try:
    import fitz  # PyMuPDF
except Exception:
    fitz = None

load_dotenv(os.path.join(os.getcwd(), ".env"))

app = Flask(__name__)
CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*")

UPLOAD_FOLDER = os.path.join(os.getcwd(), "uploads")
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

emotion_history = deque(maxlen=15)
math_store = {}
question_answer_store = {}
session_store = {}
attention_events = []
pdf_store = []
HTTP_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/123.0.0.0 Safari/537.36"
    )
}

try:
    from tensorflow.keras.models import load_model
except Exception:
    load_model = None

emotion_model = None
emotion_model_error = None
doc_qa = None
doc_qa_error = None
summarizer = None
summarizer_error = None
text_qa = None
text_qa_error = None
embedder = None
embedder_error = None
deepseek_error = None

emotion_dict = {
    0: "Angry",
    1: "Disgusted",
    2: "Fearful",
    3: "Happy",
    4: "Neutral",
    5: "Sad",
    6: "Surprised",
}

face_cascade = cv2.CascadeClassifier(
    cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
)


def load_emotion_model():
    global emotion_model, emotion_model_error
    if emotion_model is not None or emotion_model_error is not None:
        return
    if load_model is None:
        emotion_model_error = "TensorFlow/Keras not installed"
        return
    try:
        model_path = os.path.join(os.getcwd(), "Emotion-Music-Recommendation-main", "model.h5")
        emotion_model = load_model(model_path)
    except Exception as error:
        emotion_model_error = str(error)


def load_doc_qa():
    global doc_qa, doc_qa_error
    if doc_qa is not None or doc_qa_error is not None:
        return
    try:
        doc_qa = pipeline(
            "document-question-answering",
            model="impira/layoutlm-document-qa",
        )
    except Exception as error:
        doc_qa_error = str(error)


def load_summarizer():
    global summarizer, summarizer_error
    if summarizer is not None or summarizer_error is not None:
        return
    try:
        summarizer = pipeline(
            "summarization",
            model="facebook/bart-large-cnn",
        )
    except Exception as error:
        summarizer_error = str(error)


def load_text_qa():
    global text_qa, text_qa_error
    if text_qa is not None or text_qa_error is not None:
        return
    try:
        text_qa = pipeline(
            "question-answering",
            model="deepset/roberta-base-squad2",
        )
    except Exception as error:
        text_qa_error = str(error)


def load_embedder():
    global embedder, embedder_error
    if embedder is not None or embedder_error is not None:
        return
    if SentenceTransformer is None:
        embedder_error = "sentence-transformers is not installed"
        return
    try:
        embedder = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
    except Exception as error:
        embedder_error = str(error)


def smooth_emotion(new_emotion):
    emotion_history.append(new_emotion)
    return max(set(emotion_history), key=emotion_history.count)


def estimate_lighting(gray):
    brightness = float(np.mean(gray)) if gray.size else 0.0
    return {
        "brightness": round(brightness, 2),
        "low_light": brightness < 55,
    }


def map_emotion_to_study_state(raw_emotion, confidence, face_count=1, low_light=False):
    if face_count == 0 or face_count > 1 or low_light:
        return "Distracted"

    lowered = (raw_emotion or "Neutral").lower()
    if lowered in {"neutral", "happy"} and confidence >= 0.35:
        return "Focused"
    if lowered in {"sad", "fearful"}:
        return "Tired"
    if lowered == "surprised":
        return "Confused"
    if lowered in {"angry", "disgusted"}:
        return "Distracted"
    return "Focused"


def detect_emotion(image_data):
    load_emotion_model()
    try:
        image_data = image_data.split(",")[1] if "," in image_data else image_data
        img = Image.open(io.BytesIO(base64.b64decode(image_data))).convert("RGB")
        img = np.array(img)

        gray = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY)
        lighting = estimate_lighting(gray)
        faces = face_cascade.detectMultiScale(gray, 1.3, 5)

        if len(faces) == 0:
            stable_state = smooth_emotion("Distracted")
            return {
                "emotion": "No Face Detected",
                "study_state": stable_state,
                "confidence": 0.0,
                "face_count": 0,
                "multiple_faces": False,
                **lighting,
                "message": "Move back into frame so Aura can resume detection.",
            }

        x, y, w, h = max(faces, key=lambda face: face[2] * face[3])
        roi = gray[y : y + h, x : x + w]
        roi = cv2.resize(roi, (48, 48)) / 255.0
        roi = np.reshape(roi, (1, 48, 48, 1))

        if emotion_model:
            pred = emotion_model.predict(roi, verbose=0)
            idx = int(np.argmax(pred))
            emotion = emotion_dict.get(idx, "Neutral")
            confidence = float(pred[0][idx])
        else:
            emotion = random.choice(list(emotion_dict.values()))
            confidence = 0.35

        study_state = map_emotion_to_study_state(
            emotion,
            confidence,
            face_count=len(faces),
            low_light=lighting["low_light"],
        )
        stable_emotion = smooth_emotion(study_state)
        return {
            "emotion": stable_emotion,
            "raw_emotion": emotion,
            "study_state": stable_emotion,
            "confidence": confidence,
            "face_count": len(faces),
            "multiple_faces": len(faces) > 1,
            **lighting,
            "message": (
                "Multiple faces detected; using the largest visible face."
                if len(faces) > 1
                else "Detection running normally."
            ),
        }
    except Exception as error:
        return {
            "emotion": "Error",
            "study_state": "Distracted",
            "confidence": 0.0,
            "error": str(error),
        }


def pdf_to_images(path):
    if fitz is None:
        return []
    images = []
    doc = fitz.open(path)
    for page in doc:
        pix = page.get_pixmap()
        img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
        images.append(img)
    return images


def extract_text_from_pdf(path, max_pages=10):
    if fitz is None:
        return ""
    try:
        doc = fitz.open(path)
        chunks = []
        for i, page in enumerate(doc):
            if i >= max_pages:
                break
            chunks.append(page.get_text("text"))
        return "\n".join(chunks).strip()
    except Exception:
        return ""


def extract_page_texts_from_pdf(path, max_pages=10):
    if fitz is None:
        return []
    try:
        doc = fitz.open(path)
        pages = []
        for i, page in enumerate(doc):
            if i >= max_pages:
                break
            pages.append(normalize_whitespace(page.get_text("text")))
        return pages
    except Exception:
        return []


def ask_doc(image, question):
    load_doc_qa()
    if doc_qa is None:
        return {
            "answer": "Document QA model is unavailable.",
            "confidence": 0.0,
            "error": doc_qa_error or "Model not loaded",
        }
    try:
        result = doc_qa(image, question)
        return {
            "answer": result.get("answer", ""),
            "confidence": float(result.get("score", 0.0)),
        }
    except Exception as error:
        return {"answer": "", "confidence": 0.0, "error": str(error)}


def extract_structured_data(image):
    questions = [
        "What is the title?",
        "What is the main topic?",
        "List key points",
        "What is the conclusion?",
    ]
    data = {}
    for question in questions:
        res = ask_doc(image, question)
        data[question] = res.get("answer", "")
    return data


def extract_image_from_url(url):
    try:
        response = requests.get(url, headers=HTTP_HEADERS, timeout=10)
        soup = BeautifulSoup(response.text, "html.parser")
        img_tag = soup.find("img")
        if not img_tag:
            return None
        src = img_tag.get("src")
        if not src:
            return None
        if not src.startswith("http"):
            src = urljoin(url, src)
        img_data = requests.get(src, headers=HTTP_HEADERS, timeout=10).content
        return Image.open(io.BytesIO(img_data))
    except Exception:
        return None


def find_video(query):
    api_key = os.getenv("YOUTUBE_API_KEY") or os.getenv("VITE_YOUTUBE_API_KEY")
    if api_key:
        try:
            response = requests.get(
                "https://www.googleapis.com/youtube/v3/search",
                params={
                    "part": "snippet",
                    "type": "video",
                    "maxResults": 3,
                    "q": query,
                    "key": api_key,
                    "safeSearch": "moderate",
                    "videoEmbeddable": "true",
                },
                timeout=8,
            )
            items = response.json().get("items", [])
            if items:
                return items[0]["id"]["videoId"]
        except Exception:
            pass
    try:
        url = f"https://www.youtube.com/results?search_query={quote_plus(query)}"
        html = requests.get(url, headers=HTTP_HEADERS, timeout=10).text
        match = re.search(r'"videoId":"([^"]+)"', html)
        if match:
            return match.group(1)
    except Exception:
        pass
    return None


def generate_math(difficulty=1):
    difficulty = max(1, min(int(difficulty or 1), 5))
    operation = random.choice(["+", "-", "*"] if difficulty >= 3 else ["+", "-"])
    max_num = max(10, 10 + (difficulty * 5))
    a, b = random.randint(1, max_num), random.randint(1, max_num)

    if operation == "-":
        a, b = max(a, b), min(a, b)
        answer = a - b
    elif operation == "*":
        a = random.randint(2, 4 + difficulty)
        b = random.randint(2, 4 + difficulty)
        answer = a * b
    else:
        answer = a + b

    question = f"{a} {operation} {b}"
    pid = str(uuid.uuid4())
    math_store[pid] = answer
    question_answer_store[question] = answer
    question_answer_store[pid] = answer
    return pid, question, answer


def analyze_break(emotion, duration, trend=None):
    trend = trend or []
    tired_events = sum(1 for item in trend if item == "Tired")
    confused_events = sum(1 for item in trend if item == "Confused")
    distracted_events = sum(1 for item in trend if item == "Distracted")
    if duration > 4500:
        return True, "Long study session"
    if emotion in ["Tired", "Sad"] or tired_events >= 3:
        return True, "Fatigue detected"
    if emotion == "Distracted" or distracted_events >= 5:
        return True, "Low focus detected"
    if confused_events >= 4:
        return True, "Repeated confusion detected"
    return False, ""


def build_confusion_help(concept, context=""):
    search_terms = [
        normalize_whitespace(concept),
        f"{normalize_whitespace(concept)} explained",
        f"{normalize_whitespace(concept)} tutorial",
    ]
    videos = []
    seen_ids = set()

    for term in search_terms:
        video_id = find_video(term)
        if video_id and video_id not in seen_ids:
            seen_ids.add(video_id)
            videos.append(
                {
                    "videoId": video_id,
                    "title": term,
                    "embedUrl": f"https://www.youtube.com/embed/{video_id}",
                }
            )
        if len(videos) >= 2:
            break

    explanation = respond_with_ai(
        f"Explain {concept} in very simple words for a confused student.",
        context=context or concept,
        mode="eli5",
    )
    if not explanation:
        explanation = (
            f"{concept} is easier when you break it into one key idea, one example, "
            f"and one short practice question."
        )

    return {
        "concept": concept,
        "explanation": explanation,
        "videos": videos,
        "searchTerms": search_terms,
    }


def summarize_text(text):
    if not text:
        return "PDF uploaded successfully, but no extractable text was found."
    cleaned = " ".join(text.split())
    return cleaned[:400] + ("..." if len(cleaned) > 400 else "")


def normalize_whitespace(text):
    return re.sub(r"\s+", " ", (text or "")).strip()


def split_text_into_chunks(text, max_words=180):
    cleaned = normalize_whitespace(text)
    if not cleaned:
        return []

    sentences = re.split(r"(?<=[.!?])\s+", cleaned)
    chunks = []
    current = []
    current_words = 0

    for sentence in sentences:
        words = sentence.split()
        if not words:
            continue
        if current and current_words + len(words) > max_words:
            chunks.append(" ".join(current))
            current = [sentence]
            current_words = len(words)
        else:
            current.append(sentence)
            current_words += len(words)

    if current:
        chunks.append(" ".join(current))
    return chunks


def summarize_chunk(text, max_length=120, min_length=40):
    load_summarizer()
    if summarizer is None:
        return summarize_text(text)
    try:
        result = summarizer(
            text,
            max_length=max_length,
            min_length=min_length,
            do_sample=False,
        )
        if result:
            return normalize_whitespace(result[0].get("summary_text", ""))
    except Exception:
        pass
    return summarize_text(text)


def build_local_ai_fallback(question, context="", mode="chat"):
    cleaned_context = normalize_whitespace(context)
    if not cleaned_context:
        if mode == "eli5":
            return "In simple words: share a module or some notes and I will simplify it step by step."
        return "I need a little more study context to answer that well. Open a module or include the topic in your question."

    chunks = split_text_into_chunks(cleaned_context, max_words=140)
    ranked_chunks = rank_text_chunks(question, chunks, top_k=2)
    supporting_text = " ".join(ranked_chunks).strip() or cleaned_context[:500]
    concise = summarize_text(supporting_text)

    if mode == "eli5":
        return (
            "In simple words: "
            + concise
        )
    return concise


def call_deepseek_chat(question, context="", mode="chat"):
    api_key = os.getenv("DEEPSEEK_API_KEY", "").strip()
    if not api_key:
        return None

    cleaned_context = normalize_whitespace(context)
    if mode == "eli5":
        system_prompt = (
            "You are a patient study assistant. Explain the topic in very simple words "
            "for a beginner. Keep it short, clear, and concrete."
        )
        user_prompt = (
            f"Question: {question}\n\n"
            f"Study context:\n{cleaned_context[:5000] or 'No additional context provided.'}\n\n"
            "Give an ELI5 explanation in 3 short paragraphs or fewer."
        )
        temperature = 0.4
        max_tokens = 220
    else:
        system_prompt = (
            "You are a helpful study assistant. Answer using the provided study context when possible. "
            "Be concise, accurate, and easy to understand."
        )
        user_prompt = (
            f"Question: {question}\n\n"
            f"Study context:\n{cleaned_context[:5000] or 'No additional context provided.'}"
        )
        temperature = 0.3
        max_tokens = 260

    try:
        response = requests.post(
            "https://api.deepseek.com/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": os.getenv("DEEPSEEK_MODEL", "deepseek-chat"),
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                "temperature": temperature,
                "max_tokens": max_tokens,
            },
            timeout=20,
        )
        response.raise_for_status()
        data = response.json()
        message = (
            data.get("choices", [{}])[0]
            .get("message", {})
            .get("content", "")
        )
        return normalize_whitespace(message)
    except Exception:
        return None


def build_module_summary(topic, body_text="", key_topics=None, takeaway=""):
    clean_topic = normalize_whitespace(topic) or "This module"
    clean_takeaway = normalize_whitespace(takeaway)
    clean_body = normalize_whitespace(body_text)
    topics = [normalize_whitespace(item) for item in (key_topics or []) if normalize_whitespace(item)]

    if clean_body:
        core_idea = summarize_chunk(clean_body[:2200], max_length=90, min_length=30)
    else:
        core_idea = f"{clean_topic} is a foundational topic that should be understood through definition, structure, and practice."

    if not clean_takeaway:
        clean_takeaway = (
            f"Focus on understanding the central idea of {clean_topic}, then connect it to examples and likely exam-style questions."
        )

    focus_line = ", ".join(topics[:3]) if topics else clean_topic
    return "\n".join(
        [
            f"Core idea: {core_idea}",
            f"Focus areas: {focus_line}",
            f"Remember: {clean_takeaway}",
        ]
    )


def rank_text_chunks(question, chunks, top_k=3):
    if not chunks:
        return []

    load_embedder()
    if embedder is not None and util is not None:
        try:
            question_embedding = embedder.encode(question, convert_to_tensor=True)
            chunk_embeddings = embedder.encode(chunks, convert_to_tensor=True)
            scores = util.cos_sim(question_embedding, chunk_embeddings)[0]
            ranked_indices = np.argsort(scores.cpu().numpy())[::-1][:top_k]
            return [chunks[index] for index in ranked_indices]
        except Exception:
            pass

    question_words = set(re.findall(r"[a-zA-Z]{3,}", question.lower()))
    ranked = []
    for chunk in chunks:
        chunk_words = set(re.findall(r"[a-zA-Z]{3,}", chunk.lower()))
        overlap = len(question_words & chunk_words)
        ranked.append((overlap, chunk))
    ranked.sort(key=lambda item: item[0], reverse=True)
    return [chunk for _, chunk in ranked[:top_k]]


def extract_key_topics(text):
    if not text:
        return ["Study Material", "PDF Notes", "Revision"]
    words = re.findall(r"[A-Za-z]{5,}", text.lower())
    stop_words = {
        "which",
        "their",
        "there",
        "about",
        "would",
        "could",
        "should",
        "these",
        "those",
        "where",
        "while",
        "because",
        "being",
        "through",
    }
    filtered = [word for word in words if word not in stop_words]
    if not filtered:
        return ["Study Material", "PDF Notes", "Revision"]
    freq = {}
    for word in filtered:
        freq[word] = freq.get(word, 0) + 1
    ordered = sorted(freq.items(), key=lambda item: item[1], reverse=True)
    return [topic.title() for topic, _ in ordered[:5]]


def extract_topics_from_syllabus(text, max_topics=4):
    if not text:
        return []

    raw_parts = re.split(r"[\n,;|]+", text)
    topics = []
    seen = set()

    for part in raw_parts:
        cleaned = normalize_whitespace(re.sub(r"^[\-\d.)\s]+", "", part))
        if len(cleaned) < 3:
            continue
        lowered = cleaned.lower()
        if lowered in seen:
            continue
        seen.add(lowered)
        topics.append(cleaned)
        if len(topics) >= max_topics:
            break

    if topics:
        return topics

    fallback = normalize_whitespace(text)
    return [fallback] if fallback else []


def decode_search_result_url(url):
    if not url:
        return ""
    if url.startswith("//"):
        url = f"https:{url}"
    parsed = urlparse(url)
    if "duckduckgo.com" in parsed.netloc and parsed.path.startswith("/l/"):
        target = parse_qs(parsed.query).get("uddg", [""])[0]
        if target:
            return unquote(target)
    return url


def is_readable_learning_url(url):
    if not url:
        return False
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        return False
    blocked_fragments = (
        "youtube.com",
        "youtu.be",
        "facebook.com",
        "instagram.com",
        "linkedin.com",
        "twitter.com",
        "x.com",
        ".pdf",
    )
    return not any(fragment in url.lower() for fragment in blocked_fragments)


def search_learning_sources(query, max_results=3):
    try:
        search_url = f"https://html.duckduckgo.com/html/?q={quote_plus(query)}"
        response = requests.get(search_url, headers=HTTP_HEADERS, timeout=6)
        soup = BeautifulSoup(response.text, "html.parser")
        links = []

        for anchor in soup.select("a.result__a, a[href]"):
            href = decode_search_result_url(anchor.get("href", ""))
            title = normalize_whitespace(anchor.get_text(" ", strip=True))
            if not is_readable_learning_url(href):
                continue
            if not title:
                title = href
            if href not in {item["url"] for item in links}:
                links.append({"title": title, "url": href})
            if len(links) >= max_results:
                break
        return links
    except Exception:
        return []


def dedupe_source_docs(source_docs, limit=None):
    deduped = []
    seen_urls = set()
    for doc in source_docs:
        url = normalize_whitespace((doc or {}).get("url", ""))
        if not url or url in seen_urls:
            continue
        seen_urls.add(url)
        deduped.append(
            {
                "title": normalize_whitespace(doc.get("title", "")) or url,
                "url": url,
                "content": normalize_whitespace(doc.get("content", "")),
            }
        )
        if limit and len(deduped) >= limit:
            break
    return deduped


def fetch_page_text(url, max_chars=2500):
    try:
        response = requests.get(url, headers=HTTP_HEADERS, timeout=6)
        response.raise_for_status()
        soup = BeautifulSoup(response.text, "html.parser")

        for tag in soup(["script", "style", "noscript", "svg", "footer", "nav", "form"]):
            tag.decompose()

        title = normalize_whitespace(
            soup.title.get_text(" ", strip=True) if soup.title else ""
        )
        blocks = []
        for node in soup.find_all(["h1", "h2", "h3", "p", "li"]):
            text = normalize_whitespace(node.get_text(" ", strip=True))
            if len(text) < 40:
                continue
            blocks.append(text)
            joined = " ".join(blocks)
            if len(joined) >= max_chars:
                break

        content = normalize_whitespace(" ".join(blocks))[:max_chars]
        return {"title": title, "content": content, "url": url}
    except Exception:
        return {"title": "", "content": "", "url": url}


def collect_source_docs(queries, per_query_results=2, max_docs=4, max_chars=2500):
    candidate_results = []
    seen_urls = set()

    for query in queries:
        for result in search_learning_sources(query, max_results=per_query_results):
            url = normalize_whitespace(result.get("url", ""))
            if not url or url in seen_urls:
                continue
            seen_urls.add(url)
            candidate_results.append(
                {
                    "title": normalize_whitespace(result.get("title", "")) or url,
                    "url": url,
                }
            )
            if len(candidate_results) >= max(max_docs * 2, per_query_results):
                break
        if len(candidate_results) >= max(max_docs * 2, per_query_results):
            break

    if not candidate_results:
        return []

    source_docs = []
    worker_count = min(6, len(candidate_results))
    with ThreadPoolExecutor(max_workers=worker_count) as executor:
        future_map = {
            executor.submit(fetch_page_text, item["url"], max_chars): item
            for item in candidate_results
        }
        for future in as_completed(future_map):
            item = future_map[future]
            try:
                doc = future.result()
            except Exception:
                doc = {"title": "", "content": "", "url": item["url"]}

            if doc.get("content"):
                doc["title"] = normalize_whitespace(doc.get("title", "")) or item["title"]
                source_docs.append(doc)
            if len(source_docs) >= max_docs:
                break

    return dedupe_source_docs(source_docs, limit=max_docs)


def build_source_items(source_docs, limit=6):
    items = []
    for doc in dedupe_source_docs(source_docs, limit=limit):
        items.append(
            {
                "title": doc.get("title") or doc.get("url", ""),
                "url": doc.get("url", ""),
            }
        )
    return items


def build_topic_fallback_module(topic, source_docs):
    cleaned_topic = normalize_whitespace(topic) or "this topic"
    topic_words = [word for word in re.findall(r"[A-Za-z][A-Za-z0-9+-]*", cleaned_topic) if len(word) > 2]
    focus_terms = topic_words[:3] or ["core idea", "main parts", "real examples"]
    lead_term = focus_terms[0]
    second_term = focus_terms[1] if len(focus_terms) > 1 else "key parts"
    third_term = focus_terms[2] if len(focus_terms) > 2 else "practical examples"

    content_sections = [
        f"{cleaned_topic} is an important part of your syllabus. Start by understanding what {lead_term} means, why it matters, and where it appears in real study or problem-solving situations.",
        f"Once the definition is clear, connect it to {second_term}. Ask what pieces make up the topic, how those pieces relate to one another, and what a teacher is likely to test about them.",
        f"After that, practice with {third_term}. Good revision usually means comparing examples, identifying patterns, and explaining the concept in your own words before moving on.",
        f"Use this module as a guided starter for {cleaned_topic}: define it, break it into parts, study one worked example, and then answer one short question without notes.",
    ]
    takeaway = (
        f"Start with the definition of {cleaned_topic}, then revise its main parts and one simple example before testing yourself."
    )

    return {
        "title": cleaned_topic,
        "content": "\n\n".join(content_sections),
        "summary": build_module_summary(
            cleaned_topic,
            body_text=" ".join(content_sections),
            key_topics=focus_terms,
            takeaway=takeaway,
        ),
        "eli5": (
            f"{cleaned_topic} is a topic you learn by first understanding the basic idea, "
            f"then seeing its parts, and finally practicing with simple examples."
        ),
        "videoSearchTerms": [
            f"{cleaned_topic} tutorial",
            f"{cleaned_topic} explained for beginners",
        ],
        "mcq": {
            "question": f"What is the best first step when learning {cleaned_topic}?",
            "options": [
                f"Understand the basic idea and definition of {cleaned_topic}",
                "Memorize random facts without context",
                "Skip examples and jump to final answers",
                "Ignore the topic until the exam",
            ],
            "correctAnswer": 0,
        },
        "sources": build_source_items(source_docs),
    }


def build_syllabus_module(topic, source_docs):
    combined_text = "\n\n".join(
        [
            f"Source: {doc['title'] or doc['url']}\n{doc['content']}"
            for doc in source_docs
            if doc.get("content")
        ]
    ).strip()

    if not combined_text:
        return build_topic_fallback_module(topic, source_docs)

    topics = extract_key_topics(combined_text)
    concise_summary = summarize_chunk(combined_text[:3000], max_length=120, min_length=40)
    summary_lines = [f"- {point}" for point in topics[:3]] or [f"- {topic}"]
    return {
        "title": topic,
        "content": combined_text[:1400],
        "summary": build_module_summary(
            topic,
            body_text=combined_text,
            key_topics=topics,
            takeaway=concise_summary,
        ),
        "eli5": f"{topic} means the important ideas in this topic and how they fit together. {concise_summary}",
        "videoSearchTerms": [f"{topic} tutorial", f"{topic} explained for beginners"],
        "mcq": {
            "question": f"What is the main focus of {topic}?",
            "options": (topics[:3] + ["Core concepts from the topic"])[:4],
            "correctAnswer": 0,
        },
        "sources": build_source_items(source_docs),
    }


def enrich_module_from_web(topic, context=""):
    cleaned_topic = normalize_whitespace(topic) or "Study Topic"
    cleaned_context = normalize_whitespace(context)
    queries = [
        f"{cleaned_topic} tutorial",
        f"{cleaned_topic} explained",
        f"{cleaned_topic} for beginners",
    ]
    if cleaned_context:
        key_terms = extract_key_topics(cleaned_context)[:2]
        queries.extend([f"{cleaned_topic} {' '.join(key_terms)}"] if key_terms else [])

    source_docs = collect_source_docs(
        queries,
        per_query_results=3,
        max_docs=6,
        max_chars=3200,
    )

    module = build_syllabus_module(cleaned_topic, source_docs)
    if cleaned_context:
        merged_content = normalize_whitespace(f"{cleaned_context}\n\n{module.get('content', '')}")[:2200]
        merged_topics = extract_key_topics(f"{cleaned_topic} {cleaned_context} {module.get('content', '')}")
        module["content"] = merged_content
        module["summary"] = build_module_summary(
            cleaned_topic,
            body_text=merged_content,
            key_topics=merged_topics,
            takeaway=module.get("summary", ""),
        )
        module["eli5"] = (
            f"{cleaned_topic} is easier if you treat it like three steps: "
            f"first learn the basic idea, then see the main parts, then practice one simple example. "
            f"{summarize_text(merged_content)[:220]}"
        )
    return module


def generate_syllabus_modules_from_web(syllabus_text):
    topics = extract_topics_from_syllabus(syllabus_text)
    modules = []

    for index, topic in enumerate(topics):
        queries = [
            f"{topic} tutorial",
            f"{topic} explained",
        ]
        source_docs = collect_source_docs(
            queries,
            per_query_results=2,
            max_docs=4,
            max_chars=2500,
        )

        module = build_syllabus_module(topic, source_docs)
        module["id"] = index
        if not module["title"].lower().startswith("module"):
            module["title"] = f"Module {index + 1}: {module['title']}"
        modules.append(module)

    return modules


def looks_like_topic_list(text):
    if not text:
        return False
    line_count = len([line for line in re.split(r"[\n,;|]+", text) if normalize_whitespace(line)])
    word_count = len(text.split())
    return line_count >= 2 and word_count <= 80


def build_fallback_notes(content, file_name):
    cleaned = " ".join(content.split())
    paragraphs = re.split(r"(?<=[.!?])\s+", cleaned)
    chunks = []
    current = []
    current_words = 0

    for paragraph in paragraphs:
        words = paragraph.split()
        if not words:
            continue
        if current_words + len(words) > 120 and current:
            chunks.append(" ".join(current))
            current = [paragraph]
            current_words = len(words)
        else:
            current.append(paragraph)
            current_words += len(words)

    if current:
        chunks.append(" ".join(current))

    if not chunks:
        chunks = [cleaned[:600]]

    notes = []
    for index, chunk in enumerate(chunks[:5]):
        topics = extract_key_topics(chunk)
        title = topics[0] if topics else f"Module {index + 1}"
        bullet_points = "\n".join([f"- {topic}" for topic in topics[:3]]) or "- Key concept"
        notes.append(
            {
                "id": index,
                "title": f"Module {index + 1}: {title}",
                "content": chunk[:1200],
                "summary": bullet_points,
                "eli5": f"This part of {file_name} explains {title.lower()} in a simpler way.",
                "videoSearchTerms": [
                    f"{title} tutorial",
                    f"{file_name.replace('.pdf', '')} explained",
                ],
                "mcq": {
                    "question": f"What is the main focus of Module {index + 1}?",
                    "options": (topics[:3] + ["General overview"])[:4],
                    "correctAnswer": 0,
                },
            }
        )
    return notes


def clean_docqa_answer(value):
    return re.sub(r"\s+", " ", (value or "")).strip(" .:-\n\t")


def looks_like_person_name(value):
    value = clean_docqa_answer(value)
    if not value:
        return True
    words = value.split()
    if len(words) > 4:
        return False
    honorifics = {"mr", "mrs", "ms", "dr", "prof", "sir", "madam"}
    lowered = [word.lower().strip(".") for word in words]
    if lowered and lowered[0] in honorifics:
        return True
    if len(words) in {2, 3} and all(word[:1].isupper() and word[1:].islower() for word in words):
        return True
    return False


def looks_like_generic_ui_label(value):
    value = clean_docqa_answer(value)
    lowered = value.lower()
    blocked = {
        "player",
        "video",
        "audio",
        "play",
        "pause",
        "next",
        "previous",
        "menu",
        "home",
        "back",
        "close",
        "open",
        "slide",
        "page",
        "chapter",
        "module",
    }
    if lowered in blocked:
        return True
    if len(lowered.split()) <= 2 and any(term in lowered for term in {"click", "tap", "button"}):
        return True
    return False


def looks_like_generic_document_label(value):
    value = clean_docqa_answer(value)
    lowered = value.lower()
    blocked = {
        "journal",
        "article",
        "paper",
        "document",
        "notes",
        "summary",
        "introduction",
        "conclusion",
        "reference",
        "references",
        "abstract",
        "table",
        "figure",
        "appendix",
    }
    if lowered in blocked:
        return True
    if lowered.startswith("module ") or lowered.startswith("page "):
        return True
    return False


def looks_like_placeholder_sentence(value, topic=""):
    cleaned = clean_docqa_answer(value)
    lowered = cleaned.lower()
    topic_lower = clean_docqa_answer(topic).lower()
    templates = [
        "important ideas are presented about",
        "this page explains",
        "this section explains",
        "this page is about",
        "the main topic is",
    ]
    if any(lowered.startswith(template) for template in templates):
        return True
    if topic_lower and lowered in {topic_lower, f"about {topic_lower}", f"explains {topic_lower}"}:
        return True
    return False


def choose_concept_label(*candidates):
    for candidate in candidates:
        cleaned = clean_docqa_answer(candidate)
        if not cleaned:
            continue
        if looks_like_person_name(cleaned):
            continue
        if looks_like_generic_ui_label(cleaned):
            continue
        if looks_like_generic_document_label(cleaned):
            continue
        if len(cleaned) < 4:
            continue
        return cleaned
    return ""


def build_pdf_text_note(index, text_chunk, file_name):
    cleaned_chunk = normalize_whitespace(text_chunk)
    topics = extract_key_topics(cleaned_chunk)
    title = choose_concept_label(
        topics[0] if topics else "",
        f"{file_name.replace('.pdf', '')} Topic {index + 1}",
    ) or f"{file_name.replace('.pdf', '')} Topic {index + 1}"
    takeaway = summarize_chunk(cleaned_chunk[:1400], max_length=75, min_length=25)

    return {
        "id": index,
        "title": f"Module {index + 1}: {title}",
        "content": cleaned_chunk[:1400],
        "summary": build_module_summary(
            title,
            body_text=cleaned_chunk,
            key_topics=topics,
            takeaway=takeaway,
        ),
        "eli5": f"This page is mainly about {title}. In simple words: {takeaway}",
        "videoSearchTerms": [
            f"{title} tutorial",
            f"{title} explained",
        ],
        "mcq": {
            "question": f"What is the main topic of Module {index + 1}?",
            "options": (topics[:3] + ["Core idea from the page"])[:4],
            "correctAnswer": 0,
        },
    }


def build_docqa_notes_from_pdf(path, file_name):
    images = pdf_to_images(path)
    extracted_text = extract_text_from_pdf(path)
    page_texts = extract_page_texts_from_pdf(path)
    text_chunks = split_text_into_chunks(extracted_text, max_words=150)
    doc_topics = extract_key_topics(extracted_text)

    if not images:
        return build_fallback_notes(extracted_text or file_name, file_name)

    notes = []
    page_limit = min(len(images), 5)
    for index in range(page_limit):
        image = images[index]
        page_text = page_texts[index] if index < len(page_texts) else ""
        page_topics = extract_key_topics(page_text) if page_text else []
        topic_res = ask_doc(
            image,
            "What academic concept, subject, or process is mainly explained on this page? Answer with the concept, not a person's name.",
        )
        concept_res = ask_doc(
            image,
            "Which concept or idea should a student revise from this page? Do not answer with a person's name.",
        )
        points_res = ask_doc(
            image,
            "What important idea or key point is explained on this page for studying?",
        )
        conclusion_res = ask_doc(
            image,
            "What is the main takeaway a student should remember from this page?",
        )

        topic = choose_concept_label(
            page_topics[0] if page_topics else "",
            topic_res.get("answer"),
            concept_res.get("answer"),
            doc_topics[index] if index < len(doc_topics) else "",
            doc_topics[0] if doc_topics else "",
            f"{file_name.replace('.pdf', '')} Topic {index + 1}",
        )
        raw_key_points = clean_docqa_answer(points_res.get("answer"))
        if not raw_key_points or looks_like_placeholder_sentence(raw_key_points, topic):
            raw_key_points = summarize_text(page_text[:900])
        key_points = raw_key_points or f"Important ideas are presented about {topic}."

        raw_takeaway = clean_docqa_answer(conclusion_res.get("answer"))
        if not raw_takeaway or looks_like_placeholder_sentence(raw_takeaway, topic):
            raw_takeaway = summarize_chunk(page_text[:1200], max_length=70, min_length=25)
        takeaway = raw_takeaway or f"This page explains {topic}."

        weak_topic = looks_like_generic_document_label(topic) or looks_like_generic_ui_label(topic)
        weak_content = (
            looks_like_placeholder_sentence(key_points, topic)
            or looks_like_placeholder_sentence(takeaway, topic)
            or len(normalize_whitespace(page_text)) < 80
        )
        if weak_topic or weak_content:
            fallback_chunk = ""
            if index < len(text_chunks):
                fallback_chunk = text_chunks[index]
            elif page_text:
                fallback_chunk = page_text
            elif extracted_text:
                fallback_chunk = extracted_text[:1400]

            if normalize_whitespace(fallback_chunk):
                notes.append(build_pdf_text_note(index, fallback_chunk, file_name))
                continue

        notes.append(
            {
                "id": index,
                "title": f"Module {index + 1}: {topic}",
                "content": (
                    f"Main topic: {topic}\n\n"
                    f"Key points: {key_points}\n\n"
                    f"Takeaway: {takeaway}"
                )[:1400],
                "summary": build_module_summary(
                    topic,
                    body_text=f"{key_points} {takeaway}",
                    key_topics=extract_key_topics(f"{topic} {key_points} {takeaway}"),
                    takeaway=takeaway,
                ),
                "eli5": f"This page is mostly about {topic}. The big idea is: {takeaway}",
                "videoSearchTerms": [
                    f"{topic} tutorial",
                    f"{topic} explained",
                ],
                "mcq": {
                    "question": f"What is the main topic of Module {index + 1}?",
                    "options": [
                        topic[:60] or "Main topic",
                        "An unrelated example",
                        "A formatting note",
                        "A random detail",
                    ],
                    "correctAnswer": 0,
                },
            }
        )

    return notes or build_fallback_notes(extracted_text or file_name, file_name)


def generate_notes_with_ai(content, file_name):
    if not content.strip():
        return build_fallback_notes(content, file_name)
    chunks = split_text_into_chunks(content, max_words=170)
    if not chunks:
        return build_fallback_notes(content, file_name)

    notes = []
    for index, chunk in enumerate(chunks[:5]):
        summary = summarize_chunk(chunk, max_length=100, min_length=35)
        topics = extract_key_topics(chunk)
        title = topics[0] if topics else f"{file_name} Topic {index + 1}"
        note = {
            "id": index,
            "title": f"Module {index + 1}: {title}",
            "content": chunk[:1200],
            "summary": build_module_summary(
                title,
                body_text=chunk,
                key_topics=topics,
                takeaway=summary,
            ),
            "eli5": f"This module is mainly about {title.lower()}. In simple terms: {summary}",
            "videoSearchTerms": [
                f"{title} tutorial",
                f"{title} explained",
            ],
            "mcq": {
                "question": f"What is the best summary of Module {index + 1}?",
                "options": [
                    summary[:80] or title,
                    "A completely unrelated topic",
                    "Only formatting details",
                    "Random background information",
                ],
                "correctAnswer": 0,
            },
        }
        notes.append(note)

    return notes or build_fallback_notes(content, file_name)


def summarize_with_ai(text, file_name):
    cleaned = " ".join(text.split())
    fallback = summarize_text(cleaned)
    if not cleaned:
        return fallback
    chunks = split_text_into_chunks(cleaned, max_words=220)
    if not chunks:
        return fallback

    chunk_summaries = [
        summarize_chunk(chunk, max_length=110, min_length=35)
        for chunk in chunks[:4]
    ]
    merged_summary = " ".join([item for item in chunk_summaries if item]).strip()
    if not merged_summary:
        return fallback

    if len(chunk_summaries) > 1:
        merged_summary = summarize_chunk(merged_summary, max_length=140, min_length=45)
    return merged_summary or fallback


def respond_with_ai(question, context="", mode="chat"):
    cleaned_context = normalize_whitespace(context)
    if mode == "eli5":
        return build_local_ai_fallback(question, context=cleaned_context, mode=mode)

    deepseek_response = call_deepseek_chat(question, context=cleaned_context, mode=mode)
    if deepseek_response:
        return deepseek_response

    if not cleaned_context:
        return build_local_ai_fallback(question, context="", mode=mode)
    load_text_qa()
    if text_qa is None:
        return build_local_ai_fallback(question, context=cleaned_context, mode=mode)

    chunks = split_text_into_chunks(cleaned_context, max_words=180)
    ranked_chunks = rank_text_chunks(question, chunks, top_k=3)
    qa_context = "\n".join(ranked_chunks)[:4000] if ranked_chunks else cleaned_context[:4000]

    try:
        result = text_qa(question=question, context=qa_context)
        answer = normalize_whitespace(result.get("answer", ""))
        score = float(result.get("score", 0.0))
    except Exception:
        return build_local_ai_fallback(question, context=qa_context, mode=mode)

    if not answer or score < 0.08:
        return build_local_ai_fallback(question, context=qa_context, mode=mode)

    if mode == "eli5":
        return f"In simple words: {answer}."
    return answer


@app.route("/")
def home():
    return "Aura Study Backend Running"


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


@app.route("/api/emotion", methods=["POST"])
def emotion_api():
    data = request.get_json(silent=True) or {}
    result = detect_emotion(data.get("image", ""))
    result["adaptive"] = get_adaptive_actions(
        result.get("study_state", result.get("emotion", "Distracted")),
        result.get("confidence", 0.0),
        result,
    )
    return jsonify(result)


@app.route("/api/emotion-detect", methods=["POST"])
def emotion_detect():
    data = request.get_json(silent=True) or {}
    result = detect_emotion(data.get("image", ""))
    result["adaptive"] = get_adaptive_actions(
        result.get("study_state", result.get("emotion", "Distracted")),
        result.get("confidence", 0.0),
        result,
    )
    return jsonify(result)


@app.route("/api/adaptive-plan", methods=["POST"])
def adaptive_plan():
    data = request.get_json(silent=True) or {}
    return jsonify(
        get_adaptive_actions(
            data.get("emotion", "Focused"),
            data.get("confidence", 0.0),
            data,
        )
    )


@app.route("/api/parse-doc", methods=["POST"])
def parse_doc():
    file = request.files.get("file")
    question = request.form.get("question", "What is the main topic?")
    if not file:
        return jsonify({"error": "Missing file"}), 400

    filename = secure_filename(file.filename or f"upload-{int(time.time())}.pdf")
    path = os.path.join(UPLOAD_FOLDER, filename)
    file.save(path)

    results = []
    if filename.lower().endswith(".pdf"):
        images = pdf_to_images(path)
        for image in images:
            results.append(ask_doc(image, question))
    else:
        image = Image.open(path)
        results.append(ask_doc(image, question))

    if not results:
        return jsonify({"answer": "", "confidence": 0.0, "error": "No pages processed"})
    best = max(results, key=lambda result: result.get("confidence", 0.0))
    return jsonify(best)


@app.route("/api/extract", methods=["POST"])
def extract():
    file = request.files.get("file")
    if not file:
        return jsonify({"error": "Missing file"}), 400

    filename = secure_filename(file.filename or f"upload-{int(time.time())}.png")
    path = os.path.join(UPLOAD_FOLDER, filename)
    file.save(path)
    image = Image.open(path)
    return jsonify(extract_structured_data(image))


@app.route("/api/parse-url", methods=["POST"])
def parse_url():
    data = request.get_json(silent=True) or {}
    url = data.get("url")
    question = data.get("question", "What is shown in this image?")
    if not url:
        return jsonify({"error": "Missing url"}), 400

    image = extract_image_from_url(url)
    if image is None:
        return jsonify({"error": "No image found"}), 404
    return jsonify(ask_doc(image, question))


@app.route("/api/video", methods=["POST"])
def video():
    data = request.get_json(silent=True) or {}
    concept = data.get("concept", "")
    vid = find_video(concept)
    return jsonify({"videoId": vid if vid else "dQw4w9WgXcQ"})


@app.route("/api/find-video", methods=["POST"])
def find_video_api():
    data = request.get_json(silent=True) or {}
    concept = data.get("concept", "")
    vid = find_video(concept)
    return jsonify({"videoId": vid if vid else "dQw4w9WgXcQ"})


@app.route("/api/confusion-help", methods=["POST"])
def confusion_help():
    data = request.get_json(silent=True) or {}
    concept = normalize_whitespace(data.get("concept", "")) or "current study topic"
    context = data.get("context", "")
    return jsonify(build_confusion_help(concept, context))


@app.route("/api/ai/module-help", methods=["POST"])
def ai_module_help():
    data = request.get_json(silent=True) or {}
    topic = normalize_whitespace(data.get("topic", ""))
    context = data.get("context", "")

    if not topic:
        return jsonify({"error": "Missing topic"}), 400

    return jsonify({"note": enrich_module_from_web(topic, context)})


@app.route("/api/math", methods=["GET"])
def math():
    pid, question, _ = generate_math(1)
    return jsonify({"id": pid, "question": question})


@app.route("/api/generate-math-problem", methods=["POST"])
def generate_math_problem():
    data = request.get_json(silent=True) or {}
    difficulty = data.get("difficulty", 1)
    pid, question, answer = generate_math(difficulty)
    return jsonify({"id": pid, "question": question, "answer": answer})


@app.route("/api/verify", methods=["POST"])
def verify():
    data = request.get_json(silent=True) or {}
    correct = math_store.get(data.get("id"))
    return jsonify({"correct": str(correct) == str(data.get("answer"))})


@app.route("/api/verify-math-answer", methods=["POST"])
def verify_math_answer():
    data = request.get_json(silent=True) or {}
    pid = data.get("id")
    if pid:
        expected = math_store.get(pid)
        if expected is None:
            return jsonify({"correct": False, "error": "Unknown problem"}), 400
        return jsonify({"correct": str(expected) == str(data.get("answer"))})
    question = data.get("question")
    expected = question_answer_store.get(question)
    if expected is None:
        return jsonify({"correct": False, "error": "Unknown question"}), 400
    return jsonify({"correct": str(expected) == str(data.get("answer"))})


@app.route("/api/break", methods=["POST"])
def break_api():
    data = request.get_json(silent=True) or {}
    should, reason = analyze_break(
        data.get("emotion"),
        data.get("duration", 0),
        data.get("trend", []),
    )
    return jsonify({"break": should, "reason": reason})


@app.route("/api/session", methods=["POST"])
def create_session():
    data = request.get_json(silent=True) or {}
    session_id = str(uuid.uuid4())
    session_store[session_id] = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "duration": data.get("duration", 0),
        "focus_score": data.get("focus_score", 100),
        "events_count": data.get("events_count", 0),
        "emotion_trend": [],
        "ignored_alerts": 0,
    }
    return jsonify({"session_id": session_id})


@app.route("/api/log-attention-event", methods=["POST"])
def log_attention_event():
    data = request.get_json(silent=True) or {}
    event = {
        "session_id": data.get("session_id"),
        "event_type": normalize_whitespace(data.get("event_type", "unknown")).title(),
        "confidence": data.get("confidence", 0),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    attention_events.append(event)
    session_id = data.get("session_id")
    if session_id in session_store:
        session_store[session_id]["events_count"] += 1
        trend = session_store[session_id].setdefault("emotion_trend", [])
        trend.append(event["event_type"])
        session_store[session_id]["emotion_trend"] = trend[-30:]
        if event["event_type"] == "Distracted" and data.get("ignored_alert"):
            session_store[session_id]["ignored_alerts"] += 1
    return jsonify({"success": True, "event": event})


@app.route("/api/session-insights/<session_id>", methods=["GET"])
def session_insights(session_id):
    session = session_store.get(session_id)
    if not session:
        return jsonify({"error": "Session not found"}), 404

    trend = session.get("emotion_trend", [])
    should_break, reason = analyze_break(
        trend[-1] if trend else "Focused",
        session.get("duration", 0),
        trend[-10:],
    )
    return jsonify(
        {
            "session_id": session_id,
            "trend": trend[-10:],
            "ignored_alerts": session.get("ignored_alerts", 0),
            "break_recommended": should_break,
            "break_reason": reason,
        }
    )


@app.route("/api/upload-pdf", methods=["POST"])
def upload_pdf():
    file = request.files.get("file")
    if not file:
        return jsonify({"error": "Missing file"}), 400

    filename = secure_filename(file.filename or f"upload-{int(time.time())}.pdf")
    if not filename.lower().endswith(".pdf"):
        return jsonify({"error": "Only PDF files are supported"}), 400

    path = os.path.join(UPLOAD_FOLDER, filename)
    file.save(path)

    extracted_text = extract_text_from_pdf(path)
    summary = summarize_with_ai(extracted_text, filename)
    key_topics = extract_key_topics(extracted_text)
    questions = [
        f"What is the main concept in {filename}?",
        "Which section should I revise first?",
        "Give me a quick test question from this document.",
    ]

    record = {
        "id": str(uuid.uuid4()),
        "filename": filename,
        "summary": summary,
        "key_topics": key_topics,
        "questions": questions,
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
    }
    pdf_store.append(record)
    return jsonify(record)


@app.route("/api/get-pdfs", methods=["GET"])
def get_pdfs():
    return jsonify({"pdfs": pdf_store})


@app.route("/api/get-pdf/<pdf_id>", methods=["GET"])
def get_pdf(pdf_id):
    for record in pdf_store:
        if record["id"] == pdf_id:
            return jsonify(record)
    return jsonify({"error": "PDF not found"}), 404


@app.route("/api/ai/notes", methods=["POST"])
def ai_notes():
    data = request.get_json(silent=True) or {}
    content = data.get("content", "").strip()
    file_name = data.get("fileName", "Study Material")
    mode = data.get("mode", "").strip().lower()
    if not content:
        return jsonify({"error": "Missing content"}), 400
    if mode == "webscrape" or looks_like_topic_list(content):
        return jsonify({"notes": generate_syllabus_modules_from_web(content)})
    return jsonify({"notes": generate_notes_with_ai(content, file_name)})


@app.route("/api/ai/pdf-notes", methods=["POST"])
def ai_pdf_notes():
    file = request.files.get("file")
    if not file:
        return jsonify({"error": "Missing file"}), 400

    filename = secure_filename(file.filename or f"upload-{int(time.time())}.pdf")
    if not filename.lower().endswith(".pdf"):
        return jsonify({"error": "Only PDF files are supported"}), 400

    path = os.path.join(UPLOAD_FOLDER, filename)
    file.save(path)

    notes = build_docqa_notes_from_pdf(path, filename)
    return jsonify({"notes": notes})


@app.route("/api/ai/respond", methods=["POST"])
def ai_respond():
    data = request.get_json(silent=True) or {}
    question = data.get("question", "").strip()
    context = data.get("context", "").strip()
    mode = data.get("mode", "chat").strip() or "chat"

    if not question:
        return jsonify({"error": "Missing question"}), 400

    response_text = respond_with_ai(question, context=context, mode=mode)
    if response_text:
        return jsonify({"text": response_text})

    fallback = "I couldn't reach the AI service right now. Please try again in a moment."
    return jsonify({"text": fallback})


@app.route("/api/ai/syllabus-modules", methods=["POST"])
def ai_syllabus_modules():
    data = request.get_json(silent=True) or {}
    syllabus = data.get("syllabus", "").strip()

    if not syllabus:
        return jsonify({"error": "Missing syllabus"}), 400

    modules = generate_syllabus_modules_from_web(syllabus)
    if not modules:
        return jsonify({"error": "Could not generate modules from syllabus"}), 503

    return jsonify({"notes": modules})


@socketio.on('connect')
def handle_connect():
    print('Client connected')
    emit('status', {'message': 'Connected to Aura Study'})

@socketio.on('disconnect')
def handle_disconnect():
    print('Client disconnected')

@socketio.on('emotion_update')
def handle_emotion_update(data):
    emotion = data.get('emotion', 'Focused')
    confidence = data.get('confidence', 0)
    actions = get_adaptive_actions(emotion, confidence, data)
    emit('adaptive_actions', actions)

@socketio.on('break_request')
def handle_break_request(data):
    duration = data.get('duration', 0)
    emotion = data.get('emotion', 'Focused')
    should_break, reason = analyze_break(emotion, duration, data.get('trend', []))
    emit('break_recommendation', {'should_break': should_break, 'reason': reason})

@socketio.on('confusion_help')
def handle_confusion_help(data):
    concept = data.get('concept', '')
    context = data.get('context', '')
    emit('help_resources', build_confusion_help(concept, context))

def get_adaptive_actions(emotion, confidence, meta=None):
    meta = meta or {}
    actions = {
        'emotion': emotion,
        'confidence': confidence,
        'music': 'neutral',
        'musicLabel': 'Minimal ambience',
        'targetVolumes': {'rain': 10, 'waves': 0, 'cafe': 0, 'fire': 0},
        'alert': False,
        'break_suggestion': False,
        'help_needed': False,
        'focus_mode': False,
        'uiMessage': 'Aura is monitoring your study state.',
        'tips': [],
    }
    
    if emotion == 'Focused':
        actions['music'] = 'lofi'
        actions['musicLabel'] = 'Lofi + light cafe'
        actions['targetVolumes'] = {'rain': 35, 'waves': 0, 'cafe': 20, 'fire': 0}
        actions['uiMessage'] = 'Focus looks stable. Keep this pace.'
    elif emotion in ['Tired', 'Sad']:
        actions['music'] = 'nature'
        actions['musicLabel'] = 'Nature reset'
        actions['targetVolumes'] = {'rain': 15, 'waves': 40, 'cafe': 0, 'fire': 8}
        actions['break_suggestion'] = True
        actions['uiMessage'] = 'Fatigue signals detected. A short break can protect retention.'
    elif emotion == 'Distracted':
        actions['alert'] = True
        actions['focus_mode'] = True
        actions['musicLabel'] = 'Low-stimulation focus mode'
        actions['targetVolumes'] = {'rain': 0, 'waves': 0, 'cafe': 0, 'fire': 0}
        actions['uiMessage'] = 'Focus drift detected. Aura is reducing stimulation.'
    elif emotion == 'Confused':
        actions['help_needed'] = True
        actions['music'] = 'soft'
        actions['musicLabel'] = 'Soft support mode'
        actions['targetVolumes'] = {'rain': 18, 'waves': 12, 'cafe': 0, 'fire': 0}
        actions['uiMessage'] = 'Confusion detected. Aura can simplify the topic and surface a tutorial.'

    if meta.get('low_light'):
        actions['tips'].append('Low light may reduce detection accuracy.')
    if meta.get('multiple_faces'):
        actions['tips'].append('Multiple faces are in frame, so readings may be noisy.')
    
    return actions


if __name__ == "__main__":
    debug_mode = os.getenv("FLASK_DEBUG", "true").strip().lower() not in {"0", "false", "no"}
    reloader_setting = os.getenv("FLASK_USE_RELOADER", "").strip().lower()
    if reloader_setting:
        use_reloader = reloader_setting in {"1", "true", "yes"}
    else:
        # Werkzeug's stat reloader can throw WinError 10038 during restarts on Windows.
        use_reloader = os.name != "nt"

    socketio.run(
        app,
        debug=debug_mode,
        port=int(os.getenv("PORT", "5000")),
        use_reloader=use_reloader,
    )
