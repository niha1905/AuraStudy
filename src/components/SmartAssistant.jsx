import React, { useState } from 'react';
import YouTube from 'react-youtube';
import { BrainCircuit, AlertCircle, Coffee, Timer, Bell, CheckCircle2, Sparkles, PlayCircle, Moon, Users } from 'lucide-react';
import { useStudy } from '../context/StudyContext';

const SmartAssistant = () => {
  const {
    adaptiveActions,
    confusionHelp,
    setIsNotesPaused,
    fatigueMode,
    setFatigueMode,
    restTimer,
    setRestTimer,
    isAlarmActive,
    mathProblem,
    notes,
    currentPage,
    currentEmotion,
    emotionVideoId,
    detectionMeta,
    requestConfusionHelp,
    dismissRecoveryAlarm
  } = useStudy();

  const [mathInput, setMathInput] = useState('');
  const currentTopic = notes[currentPage] || {};

  const resumeSession = () => {
    setFatigueMode(null);
    setIsNotesPaused(false);
  };

  const handleMathSubmit = (event) => {
    event.preventDefault();
    if (mathInput === mathProblem.a) {
      setMathInput('');
      dismissRecoveryAlarm();
    } else {
      setMathInput('');
    }
  };

  const formatRestTime = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <div className="glass-panel" style={{ padding: '1.5rem', flex: 1, display: 'flex', flexDirection: 'column', minHeight: '400px', border: '1px solid rgba(139, 92, 246, 0.2)', background: 'rgba(15, 23, 42, 0.4)' }}>
      <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '1rem', color: '#fff', fontSize: '0.9rem', fontWeight: 800, letterSpacing: '1px' }}>
        <BrainCircuit color="#8b5cf6" size={20} /> AURA AI CO-PILOT
      </h3>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem' }}>
        <div style={{ color: '#d1d5db', fontSize: '0.82rem', lineHeight: 1.5 }}>
          <div>Detected state: <span style={{ color: '#fff', fontWeight: 700 }}>{currentEmotion || 'Neutral'}</span></div>
          <div style={{ color: '#94a3b8' }}>{adaptiveActions?.uiMessage || 'Aura is monitoring your study state.'}</div>
        </div>
        {emotionVideoId && !fatigueMode && (
          <button className="glass-button" onClick={() => setFatigueMode('confuse')} style={{ fontSize: '0.75rem', padding: '6px 12px', borderRadius: '18px' }}>
            <PlayCircle size={14} style={{ marginRight: '6px' }} /> Mood music
          </button>
        )}
      </div>

      {(detectionMeta.lowLight || detectionMeta.multipleFaces) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '1rem' }}>
          {detectionMeta.lowLight && <div style={{ color: '#93c5fd', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Moon size={14} /> Low lighting may reduce detection accuracy.</div>}
          {detectionMeta.multipleFaces && <div style={{ color: '#fbbf24', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Users size={14} /> Multiple faces are visible, so Aura may misread the state.</div>}
        </div>
      )}

      {!fatigueMode && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {(adaptiveActions?.tips || []).map((tip, index) => (
            <div key={index} style={{ padding: '0.9rem 1rem', borderRadius: '14px', background: 'rgba(255,255,255,0.04)', color: '#dbe4ff', fontSize: '0.82rem', lineHeight: 1.5 }}>
              {tip}
            </div>
          ))}
          <button className="glass-button" onClick={() => requestConfusionHelp(currentTopic)} style={{ fontSize: '0.8rem', borderColor: 'rgba(139, 92, 246, 0.4)' }}>
            <BrainCircuit size={14} style={{ marginRight: '6px' }} /> Get help for this module
          </button>
        </div>
      )}

      {fatigueMode === 'choice' && (
        <div className="animate-fade-in" style={{ textAlign: 'center' }}>
          <div style={{ width: 70, height: 70, borderRadius: '50%', background: 'rgba(245, 158, 11, 0.1)', margin: '0 auto 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <AlertCircle size={40} color="#f59e0b" />
          </div>
          <h4 style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: '0.5rem', color: '#fff' }}>Fatigue Detected</h4>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '2rem', lineHeight: 1.5 }}>Aura noticed fatigue signals and recommends a recovery path before your retention drops.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <button className="glass-button primary" style={{ padding: '1rem', borderRadius: '16px' }} onClick={() => setFatigueMode('rest')}>
              <Coffee size={18} style={{ marginRight: '8px' }} /> Start guided break
            </button>
            <button className="glass-button" style={{ padding: '1rem', borderRadius: '16px' }} onClick={() => setFatigueMode('confuse')}>
              <Sparkles size={18} style={{ marginRight: '8px' }} /> Simplify the topic instead
            </button>
          </div>
        </div>
      )}

      {fatigueMode === 'rest' && (
        <div className="animate-fade-in" style={{ textAlign: 'center' }}>
          {isAlarmActive ? (
            <div>
              <Bell size={46} color="#ef4444" style={{ marginBottom: '1rem' }} />
              <h4 style={{ color: '#ef4444', fontWeight: 900, fontSize: '1.7rem', marginBottom: '1rem' }}>Resume Check</h4>
              <form onSubmit={handleMathSubmit}>
                <div style={{ fontSize: '2.4rem', fontWeight: 900, marginBottom: '1rem', color: '#fff' }}>{mathProblem.q}</div>
                <input type="text" className="glass-input" value={mathInput} onChange={(e) => setMathInput(e.target.value)} placeholder="Answer..." style={{ textAlign: 'center', fontSize: '1.4rem', padding: '1rem' }} />
                <button type="submit" className="glass-button primary" style={{ width: '100%', marginTop: '1rem', padding: '1rem', borderRadius: '16px' }}>Dismiss alarm</button>
              </form>
            </div>
          ) : (
            <div>
              <Timer size={42} color="#8b5cf6" style={{ marginBottom: '1rem' }} />
              <div style={{ fontSize: '3.5rem', fontWeight: 900, fontFamily: 'monospace', color: '#fff' }}>{formatRestTime(restTimer)}</div>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', margin: '1rem 0 1.5rem' }}>Walk, hydrate, breathe, and come back before burnout compounds.</p>
              <button className="glass-button" onClick={() => setFatigueMode('choice')}>Change break plan</button>
            </div>
          )}
        </div>
      )}

      {fatigueMode === 'confuse' && (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ padding: '1rem', borderRadius: '16px', background: 'rgba(139, 92, 246, 0.08)', borderLeft: '4px solid #8b5cf6' }}>
            <div style={{ fontSize: '0.72rem', color: '#c4b5fd', fontWeight: 800, marginBottom: '0.4rem' }}>SIMPLIFIED EXPLANATION</div>
            <p style={{ color: '#fff', lineHeight: 1.55, fontSize: '0.9rem' }}>{confusionHelp?.explanation || currentTopic.eli5 || 'Let us simplify the core idea before you continue.'}</p>
          </div>

          <div style={{ borderRadius: '16px', overflow: 'hidden', background: '#000', minHeight: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {confusionHelp?.videos?.[0]?.videoId ? (
              <YouTube videoId={confusionHelp.videos[0].videoId} opts={{ width: '100%', height: '180', playerVars: { autoplay: 0 } }} />
            ) : (
              <div style={{ color: '#94a3b8', fontSize: '0.82rem', padding: '1rem', textAlign: 'center' }}>No embedded tutorial available right now. Use the chat or retry the request.</div>
            )}
          </div>

          <button className="glass-button primary" onClick={resumeSession} style={{ padding: '1rem', borderRadius: '16px' }}>
            <CheckCircle2 size={18} style={{ marginRight: '8px' }} /> Resume module
          </button>
        </div>
      )}

      {!fatigueMode && emotionVideoId && (
        <div style={{ marginTop: 'auto', borderRadius: '16px', overflow: 'hidden', background: '#000' }}>
          <YouTube videoId={emotionVideoId} opts={{ width: '100%', height: '160', playerVars: { autoplay: 0 } }} />
        </div>
      )}
    </div>
  );
};

export default SmartAssistant;
