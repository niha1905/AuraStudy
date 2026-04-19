import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Zap, BookOpen, MessageCircle, BrainCircuit, FileText } from 'lucide-react';
import { apiUrl } from '../lib/api';
import { useStudy } from '../context/StudyContext';
import SmartAssistant from './SmartAssistant';
import WebcamTracker from './WebcamTracker';
import NotesViewer from './NotesViewer';
import AuraChatbot from './AuraChatbot';
import PDFUploader from './PDFUploader';
import BreakTimer from './BreakTimer';
import AntiProcrastinationModal from './AntiProcrastinationModal';

const Dashboard = ({ activeOverlay, setActiveOverlay }) => {
  const {
    sessionTimer,
    resetSessionTimer,
    isSessionActive,
    setIsSessionActive,
    syllabusData,
    notes,
    completedModules,
    currentEmotion,
    currentState,
    adaptiveActions,
    sessionId,
    setSessionId,
    setFatigueMode,
    setIsNotesPaused
  } = useStudy();

  const [rightPanelTab, setRightPanelTab] = useState('assistant');
  const [isMaximized, setIsMaximized] = useState(false);
  const [showBreakTimer, setShowBreakTimer] = useState(false);
  const [showAntiProcrastination, setShowAntiProcrastination] = useState(false);
  const [stateHistory, setStateHistory] = useState([]);

  useEffect(() => {
    setIsSessionActive(true);
    const createSession = async () => {
      try {
        const response = await fetch(apiUrl('/api/session'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ duration: 0, focus_score: 100, events_count: 0 })
        });
        const data = await response.json();
        setSessionId(data.session_id);
      } catch (error) {
        console.error('Failed to create session:', error);
      }
    };
    createSession();
    return () => setIsSessionActive(false);
  }, [setIsSessionActive, setSessionId]);

  useEffect(() => {
    if (!currentEmotion) return;
    setStateHistory((prev) => [...prev.slice(-11), currentEmotion]);
  }, [currentEmotion]);

  useEffect(() => {
    const distractedCount = stateHistory.filter((item) => item === 'Distracted').length;
    const tiredCount = stateHistory.filter((item) => item === 'Tired').length;

    if (adaptiveActions?.break_suggestion || tiredCount >= 3) {
      setShowBreakTimer(true);
    }
    if (adaptiveActions?.alert && distractedCount >= 5) {
      setShowAntiProcrastination(true);
    }
  }, [adaptiveActions, stateHistory]);

  const handleBreakComplete = () => {
    setShowBreakTimer(false);
    setFatigueMode(null);
    setIsNotesPaused(false);
  };

  const handleProcrastinationSolve = () => {
    setShowAntiProcrastination(false);
    setStateHistory([]);
  };

  const handleProcrastinationDismiss = () => {
    setShowAntiProcrastination(false);
    setIsSessionActive(false);
  };

  const totalPages = notes.length || 1;
  const syllabusProgressPercent = Math.round((completedModules.length / totalPages) * 100);
  const isLockIn = syllabusData.mode === 'lock-in';
  const duration = syllabusData.duration || 1;
  const timeProgressPercent = Math.min((sessionTimer / (duration * 3600)) * 100, 100);

  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return h > 0
      ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const intensityLabel = useMemo(() => adaptiveActions?.musicLabel || 'Adaptive monitoring', [adaptiveActions]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', padding: '2rem' }}>
      {!isMaximized && (
        <div className="animate-fade-in" style={{ position: 'absolute', top: 0, left: '25px', right: '360px', padding: '1.2rem', zIndex: 30, display: 'flex', gap: '3rem' }}>
          {isLockIn && (
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '0.7rem', fontWeight: 800 }}>
                <span style={{ color: '#fff', letterSpacing: '1px' }}><Zap size={12} fill="#f59e0b" color="#f59e0b" style={{ marginRight: '6px' }} /> INTENSITY</span>
                <span style={{ color: 'var(--text-muted)' }}>{Math.round(timeProgressPercent)}%</span>
              </div>
              <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px', overflow: 'hidden' }}>
                <div style={{ width: `${timeProgressPercent}%`, height: '100%', background: 'linear-gradient(90deg, #8b5cf6, #d946ef)', transition: 'width 1s linear' }} />
              </div>
            </div>
          )}
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '0.7rem', fontWeight: 800 }}>
              <span style={{ color: '#fff', letterSpacing: '1px' }}><BookOpen size={12} style={{ marginRight: '6px' }} /> SYLLABUS COMPLETION</span>
              <span style={{ color: 'var(--text-muted)' }}>{syllabusProgressPercent}%</span>
            </div>
            <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px', overflow: 'hidden' }}>
              <div style={{ width: `${syllabusProgressPercent}%`, height: '100%', background: 'linear-gradient(90deg, #10b981, #34d399)', transition: 'width 0.5s ease-in-out' }} />
            </div>
          </div>
        </div>
      )}

      <div style={{ position: 'absolute', top: isMaximized ? '20px' : '80px', left: isMaximized ? '20px' : '25px', right: isMaximized ? '20px' : '380px', bottom: '25px', zIndex: isMaximized ? 200 : 20, transition: 'all 0.5s cubic-bezier(0.4, 0, 0.2, 1)' }}>
        <NotesViewer isMaximized={isMaximized} toggleMaximized={() => setIsMaximized(!isMaximized)} />
      </div>

      {!isMaximized && (
        <div className="animate-fade-in">
          {activeOverlay === 'timer' && (
            <div className="floating-widget animate-fade-in" style={{ left: '50px', top: '120px', width: '360px', zIndex: 100 }}>
              <div className="widget-header">
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700 }}>Study Timer</span>
                <span style={{ cursor: 'pointer', fontWeight: 800 }} onClick={() => setActiveOverlay(null)}>x</span>
              </div>
              <div className="widget-content" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '2rem' }}>
                <div style={{ fontSize: '5rem', fontWeight: 800, fontFamily: 'monospace', letterSpacing: '-3px', lineHeight: 1, color: '#fff' }}>{formatTime(sessionTimer)}</div>
                <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: '0.75rem' }}>{intensityLabel}</div>
                <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem', width: '100%' }}>
                  <button className="glass-button primary" onClick={() => setIsSessionActive(!isSessionActive)} style={{ flex: 1, padding: '1rem', fontWeight: 800 }}>{isSessionActive ? 'Pause' : 'Resume'}</button>
                  <button className="glass-button" onClick={resetSessionTimer} style={{ borderRadius: '50%', width: '50px' }}><RotateCcw size={18} /></button>
                </div>
              </div>
            </div>
          )}

          <div style={{ position: 'absolute', right: '35px', top: '35px', bottom: '35px', width: '330px', display: 'flex', flexDirection: 'column', gap: '20px', zIndex: 50 }}>
            <div className="floating-widget" style={{ position: 'relative', width: '100%', height: '350px' }}>
              <WebcamTracker onStateChange={() => {}} sessionId={sessionId} />
            </div>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <div style={{ padding: '0.8rem 1rem 0.2rem', color: '#c7d2fe', fontSize: '0.75rem', lineHeight: 1.4 }}>
                Detected emotion: <span style={{ color: '#fff', fontWeight: 700 }}>{currentEmotion || 'Neutral'}</span>
                <div style={{ color: '#94a3b8' }}>Attention state: {currentState || 'concentrating'}</div>
              </div>
              <div style={{ display: 'flex', background: 'rgba(0,0,0,0.5)', borderRadius: '16px 16px 0 0', padding: '5px' }}>
                <button onClick={() => setRightPanelTab('assistant')} style={{ flex: 1, padding: '10px', borderRadius: '12px', background: rightPanelTab === 'assistant' ? 'rgba(255,255,255,0.1)' : 'transparent', border: 'none', color: 'white' }}><BrainCircuit size={16} /></button>
                <button onClick={() => setRightPanelTab('chat')} style={{ flex: 1, padding: '10px', borderRadius: '12px', background: rightPanelTab === 'chat' ? 'rgba(255,255,255,0.1)' : 'transparent', border: 'none', color: 'white' }}><MessageCircle size={16} /></button>
                <button onClick={() => setRightPanelTab('pdf')} style={{ flex: 1, padding: '10px', borderRadius: '12px', background: rightPanelTab === 'pdf' ? 'rgba(255,255,255,0.1)' : 'transparent', border: 'none', color: 'white' }}><FileText size={16} /></button>
              </div>
              <div className="floating-widget" style={{ flex: 1, borderTopLeftRadius: 0, borderTopRightRadius: 0, overflow: 'hidden' }}>
                {rightPanelTab === 'assistant' ? <SmartAssistant /> : rightPanelTab === 'chat' ? <AuraChatbot /> : <PDFUploader />}
              </div>
            </div>
          </div>
        </div>
      )}

      <BreakTimer isActive={showBreakTimer} onBreakComplete={handleBreakComplete} currentEmotion={currentEmotion} sessionDuration={sessionTimer} />
      <AntiProcrastinationModal isActive={showAntiProcrastination} onSolve={handleProcrastinationSolve} onDismiss={handleProcrastinationDismiss} difficulty={stateHistory.filter((item) => item === 'Distracted').length >= 8 ? 3 : 2} />
    </div>
  );
};

export default Dashboard;
