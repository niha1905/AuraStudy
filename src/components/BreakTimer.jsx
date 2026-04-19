import React, { useState, useEffect } from 'react';
import { Clock, Play, Pause, RotateCcw, Coffee, Brain, Battery } from 'lucide-react';

const BreakTimer = ({ isActive, onBreakComplete, currentEmotion, sessionDuration }) => {
  const [breakTime, setBreakTime] = useState(300); // 5 minutes default
  const [timeLeft, setTimeLeft] = useState(300);
  const [isRunning, setIsRunning] = useState(false);
  const [breakReason, setBreakReason] = useState('');
  const [breakType, setBreakType] = useState('short');

  useEffect(() => {
    if (isActive) {
      // Determine break type and duration based on emotion and session time
      let duration = 300; // 5 minutes
      let reason = 'Time for a quick break!';
      let type = 'short';

      const normalizedEmotion = (currentEmotion || '').toLowerCase();

      if (normalizedEmotion === 'tired' || normalizedEmotion === 'sleepy') {
        duration = 600; // 10 minutes
        reason = 'You look tired. Take a longer break to recharge.';
        type = 'rest';
      } else if (sessionDuration > 3600) { // 1 hour
        duration = 900; // 15 minutes
        reason = 'You\'ve been studying for over an hour. Time for a proper break!';
        type = 'long';
      } else if (normalizedEmotion === 'distracted') {
        duration = 180; // 3 minutes
        reason = 'You seem distracted. A short mindfulness break will help.';
        type = 'mindfulness';
      }

      setBreakTime(duration);
      setTimeLeft(duration);
      setBreakReason(reason);
      setBreakType(type);
      setIsRunning(true);
    } else {
      setIsRunning(false);
    }
  }, [isActive, currentEmotion, sessionDuration]);

  useEffect(() => {
    let interval = null;
    if (isRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            setIsRunning(false);
            if (onBreakComplete) onBreakComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (!isRunning) {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isRunning, timeLeft, onBreakComplete]);

  const toggleTimer = () => {
    setIsRunning(!isRunning);
  };

  const resetTimer = () => {
    setTimeLeft(breakTime);
    setIsRunning(false);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getBreakIcon = () => {
    switch (breakType) {
      case 'rest': return <Battery size={24} color="#10b981" />;
      case 'long': return <Coffee size={24} color="#f59e0b" />;
      case 'mindfulness': return <Brain size={24} color="#8b5cf6" />;
      default: return <Clock size={24} color="#6b7280" />;
    }
  };

  const getBreakColor = () => {
    switch (breakType) {
      case 'rest': return '#10b981';
      case 'long': return '#f59e0b';
      case 'mindfulness': return '#8b5cf6';
      default: return '#6b7280';
    }
  };

  if (!isActive) return null;

  const progressPercent = ((breakTime - timeLeft) / breakTime) * 100;
  const color = getBreakColor();

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0, 0, 0, 0.9)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      backdropFilter: 'blur(10px)'
    }}>
      <div style={{
        background: 'linear-gradient(135deg, #1e1b4b, #312e81)',
        borderRadius: '20px',
        padding: '2rem',
        maxWidth: '500px',
        width: '90%',
        border: `2px solid ${color}`,
        boxShadow: `0 20px 40px rgba(139, 92, 246, 0.3)`,
        animation: 'modalSlideIn 0.5s ease-out'
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{ marginBottom: '1rem' }}>
            {getBreakIcon()}
          </div>
          <h2 style={{ color: '#fff', fontSize: '1.5rem', fontWeight: 800, marginBottom: '0.5rem' }}>
            Break Time! ⏰
          </h2>
          <p style={{ color: '#ccc', fontSize: '1rem', lineHeight: 1.5 }}>
            {breakReason}
          </p>
        </div>

        {/* Timer Circle */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            position: 'relative',
            width: '200px',
            height: '200px',
            margin: '0 auto 1rem',
            borderRadius: '50%',
            background: `conic-gradient(${color} ${progressPercent}%, rgba(255,255,255,0.1) ${progressPercent}%)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: `0 0 30px ${color}40`
          }}>
            <div style={{
              width: '180px',
              height: '180px',
              borderRadius: '50%',
              background: 'rgba(15, 23, 42, 0.9)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <div style={{
                fontSize: '2.5rem',
                fontWeight: 800,
                color: '#fff',
                fontFamily: 'monospace',
                marginBottom: '0.25rem'
              }}>
                {formatTime(timeLeft)}
              </div>
              <div style={{
                fontSize: '0.8rem',
                color: '#ccc',
                fontWeight: 600
              }}>
                {breakType.charAt(0).toUpperCase() + breakType.slice(1)} Break
              </div>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginBottom: '2rem' }}>
          <button
            onClick={toggleTimer}
            style={{
              padding: '0.75rem 1.5rem',
              borderRadius: '10px',
              border: 'none',
              background: isRunning ? '#ef4444' : '#10b981',
              color: '#fff',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              transition: 'all 0.3s ease',
              boxShadow: `0 4px 15px ${isRunning ? '#ef444440' : '#10b98140'}`
            }}
          >
            {isRunning ? <Pause size={18} /> : <Play size={18} />}
            {isRunning ? 'Pause' : 'Resume'}
          </button>

          <button
            onClick={resetTimer}
            style={{
              padding: '0.75rem 1.5rem',
              borderRadius: '10px',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              background: 'transparent',
              color: '#fff',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              transition: 'all 0.3s ease'
            }}
          >
            <RotateCcw size={18} />
            Reset
          </button>
        </div>

        {/* Break Activities */}
        <div style={{ marginBottom: '1rem' }}>
          <h4 style={{ color: '#fff', fontSize: '1rem', fontWeight: 700, marginBottom: '0.75rem', textAlign: 'center' }}>
            Suggested Activities:
          </h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            {breakType === 'rest' && (
              <>
                <div style={{ padding: '0.5rem', background: 'rgba(16, 185, 129, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#10b981' }}>
                  💤 Take a power nap
                </div>
                <div style={{ padding: '0.5rem', background: 'rgba(16, 185, 129, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#10b981' }}>
                  🧘‍♀️ Deep breathing
                </div>
                <div style={{ padding: '0.5rem', background: 'rgba(16, 185, 129, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#10b981' }}>
                  🚶‍♀️ Short walk
                </div>
                <div style={{ padding: '0.5rem', background: 'rgba(16, 185, 129, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#10b981' }}>
                  💧 Hydrate
                </div>
              </>
            )}
            {breakType === 'long' && (
              <>
                <div style={{ padding: '0.5rem', background: 'rgba(245, 158, 11, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#f59e0b' }}>
                  ☕ Make coffee/tea
                </div>
                <div style={{ padding: '0.5rem', background: 'rgba(245, 158, 11, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#f59e0b' }}>
                  📱 Check messages
                </div>
                <div style={{ padding: '0.5rem', background: 'rgba(245, 158, 11, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#f59e0b' }}>
                  🎵 Listen to music
                </div>
                <div style={{ padding: '0.5rem', background: 'rgba(245, 158, 11, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#f59e0b' }}>
                  🪴 Look outside
                </div>
              </>
            )}
            {breakType === 'mindfulness' && (
              <>
                <div style={{ padding: '0.5rem', background: 'rgba(139, 92, 246, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#8b5cf6' }}>
                  🧘‍♀️ Meditation (2 min)
                </div>
                <div style={{ padding: '0.5rem', background: 'rgba(139, 92, 246, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#8b5cf6' }}>
                  📝 Journal thoughts
                </div>
                <div style={{ padding: '0.5rem', background: 'rgba(139, 92, 246, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#8b5cf6' }}>
                  🎯 Set intention
                </div>
                <div style={{ padding: '0.5rem', background: 'rgba(139, 92, 246, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#8b5cf6' }}>
                  🌱 Stretch
                </div>
              </>
            )}
            {breakType === 'short' && (
              <>
                <div style={{ padding: '0.5rem', background: 'rgba(107, 114, 128, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#6b7280' }}>
                  👀 Look at distance
                </div>
                <div style={{ padding: '0.5rem', background: 'rgba(107, 114, 128, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#6b7280' }}>
                  💧 Drink water
                </div>
                <div style={{ padding: '0.5rem', background: 'rgba(107, 114, 128, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#6b7280' }}>
                  🧘‍♀️ Deep breath
                </div>
                <div style={{ padding: '0.5rem', background: 'rgba(107, 114, 128, 0.2)', borderRadius: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#6b7280' }}>
                  😊 Smile
                </div>
              </>
            )}
          </div>
        </div>

        {/* Skip Button */}
        <div style={{ textAlign: 'center' }}>
          <button
            onClick={() => onBreakComplete && onBreakComplete()}
            style={{
              padding: '0.5rem 1rem',
              borderRadius: '6px',
              border: '1px solid rgba(239, 68, 68, 0.5)',
              background: 'transparent',
              color: '#ef4444',
              fontSize: '0.8rem',
              cursor: 'pointer',
              transition: 'all 0.3s ease'
            }}
          >
            Skip Break (Not recommended)
          </button>
        </div>
      </div>

      <style>{`
        @keyframes modalSlideIn {
          from {
            opacity: 0;
            transform: scale(0.8) translateY(-20px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
      `}</style>
    </div>
  );
};

export default BreakTimer;
