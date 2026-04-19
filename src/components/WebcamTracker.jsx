import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, AlertCircle, Zap, Users, Moon, CameraOff } from 'lucide-react';
import { apiUrl } from '../lib/api';
import { useStudy } from '../context/StudyContext';

const STATE_COLOR = {
  Focused: '#10b981',
  Tired: '#f59e0b',
  Distracted: '#ef4444',
  Confused: '#8b5cf6',
  Neutral: '#94a3b8',
  Error: '#ef4444'
};

const WebcamTracker = ({ onStateChange, sessionId }) => {
  const {
    applyEmotionResult,
    currentEmotion,
    detectionMeta,
    adaptiveActions,
    isNotesPaused,
    fatigueMode
  } = useStudy();

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const cameraRef = useRef(null);
  const meshRef = useRef(null);
  const pollingRef = useRef(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusMessage, setStatusMessage] = useState('Connecting camera...');

  const detectWithBackend = useCallback(async () => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video || video.readyState < 2) return;

    const now = Date.now();
    if (now - pollingRef.current < 1800) return;
    pollingRef.current = now;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const image = canvas.toDataURL('image/jpeg', 0.75);

    try {
      const response = await fetch(apiUrl('/api/emotion-detect'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image })
      });
      const result = await response.json();

      applyEmotionResult(result);
      setStatusMessage(result.message || result.adaptive?.uiMessage || 'Detection active');
      onStateChange?.(result.study_state || result.emotion || 'Focused');

      if (sessionId && result.study_state) {
        await fetch(apiUrl('/api/log-attention-event'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            session_id: sessionId,
            event_type: result.study_state,
            confidence: result.confidence,
            ignored_alert: result.study_state === 'Distracted'
          })
        });
      }
    } catch (backendError) {
      console.error('Emotion detection failed:', backendError);
      setStatusMessage('Backend emotion detection is unavailable right now.');
    }
  }, [applyEmotionResult, onStateChange, sessionId]);

  const onResults = useCallback((results) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const faces = results.multiFaceLandmarks || [];
    faces.slice(0, 2).forEach((landmarks, faceIndex) => {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      landmarks.forEach((point) => {
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
      });

      const x = minX * canvas.width;
      const y = minY * canvas.height;
      const width = (maxX - minX) * canvas.width;
      const height = (maxY - minY) * canvas.height;

      ctx.strokeStyle = faceIndex === 0 ? 'rgba(139, 92, 246, 0.9)' : 'rgba(244, 114, 182, 0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, width, height);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      try {
        const FaceMesh = window.FaceMesh;
        const Camera = window.Camera;
        if (!FaceMesh || !Camera) {
          throw new Error('MediaPipe scripts are unavailable.');
        }

        const faceMesh = new FaceMesh({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
        });
        faceMesh.setOptions({
          maxNumFaces: 2,
          refineLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5
        });
        faceMesh.onResults(onResults);
        meshRef.current = faceMesh;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' }
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        const camera = new Camera(videoRef.current, {
          width: 640,
          height: 480,
          onFrame: async () => {
            if (isNotesPaused || fatigueMode) return;
            await meshRef.current?.send({ image: videoRef.current });
            await detectWithBackend();
          }
        });

        cameraRef.current = camera;
        camera.start();
        setLoading(false);
      } catch (initError) {
        console.error(initError);
        setError(initError.message || 'Camera initialization failed.');
        setLoading(false);
      }
    };

    init();

    return () => {
      cancelled = true;
      cameraRef.current?.stop();
      videoRef.current?.srcObject?.getTracks().forEach((track) => track.stop());
    };
  }, [detectWithBackend, fatigueMode, isNotesPaused, onResults]);

  const tone = STATE_COLOR[currentEmotion] || STATE_COLOR.Neutral;

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', borderRadius: '16px', background: '#020617' }}>
      {(loading || error) && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.9rem', background: 'rgba(2,6,23,0.92)', color: '#fff' }}>
          {error ? <AlertCircle size={32} color="#ef4444" /> : <Loader2 size={32} className="animate-spin" color="#8b5cf6" />}
          <div style={{ fontSize: '0.75rem', fontWeight: 700, maxWidth: '80%', textAlign: 'center' }}>
            {error || 'Preparing emotion detection...'}
          </div>
        </div>
      )}

      <video ref={videoRef} autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.48 }} />
      <canvas ref={canvasRef} width={640} height={480} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />

      <div style={{ position: 'absolute', top: 12, left: 12, right: 12, display: 'flex', justifyContent: 'space-between', gap: '0.5rem', zIndex: 10 }}>
        <div style={{ padding: '0.45rem 0.7rem', borderRadius: '999px', background: 'rgba(15,23,42,0.72)', border: `1px solid ${tone}55`, color: '#fff', fontSize: '0.7rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Zap size={12} color={tone} />
          {currentEmotion || 'Neutral'}
        </div>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          {detectionMeta.multipleFaces && <div style={{ padding: '0.45rem 0.7rem', borderRadius: '999px', background: 'rgba(15,23,42,0.72)', color: '#fbbf24', fontSize: '0.68rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Users size={12} />Multiple faces</div>}
          {detectionMeta.lowLight && <div style={{ padding: '0.45rem 0.7rem', borderRadius: '999px', background: 'rgba(15,23,42,0.72)', color: '#93c5fd', fontSize: '0.68rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Moon size={12} />Low light</div>}
          {!detectionMeta.faceCount && !loading && <div style={{ padding: '0.45rem 0.7rem', borderRadius: '999px', background: 'rgba(15,23,42,0.72)', color: '#fca5a5', fontSize: '0.68rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><CameraOff size={12} />No face</div>}
        </div>
      </div>

      <div style={{ position: 'absolute', left: 12, right: 12, bottom: 12, zIndex: 10, padding: '0.75rem 0.9rem', borderRadius: '14px', background: 'rgba(15,23,42,0.82)', border: `1px solid ${tone}33`, backdropFilter: 'blur(10px)' }}>
        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#fff', marginBottom: '0.2rem' }}>{adaptiveActions?.uiMessage || statusMessage}</div>
        <div style={{ fontSize: '0.68rem', color: '#cbd5e1', lineHeight: 1.4 }}>{statusMessage}</div>
      </div>
    </div>
  );
};

export default WebcamTracker;
