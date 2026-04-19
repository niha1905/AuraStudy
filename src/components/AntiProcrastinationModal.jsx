import React, { useState, useEffect } from 'react';
import { apiUrl } from '../lib/api';
import { AlertTriangle, Calculator, CheckCircle, XCircle } from 'lucide-react';

const AntiProcrastinationModal = ({ isActive, onSolve, onDismiss, difficulty = 1 }) => {
  const [problem, setProblem] = useState(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [isCorrect, setIsCorrect] = useState(null);
  const [timeLeft, setTimeLeft] = useState(300); // 5 minutes
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (isActive) {
      generateProblem();
      setTimeLeft(300);
      setAttempts(0);
      setIsCorrect(null);
      setUserAnswer('');

      // Start countdown timer
      const timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            onDismiss(); // Auto dismiss after timeout
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [isActive, difficulty]);

  const generateProblem = async () => {
    try {
      const response = await fetch(apiUrl('/api/generate-math-problem'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ difficulty })
      });
      const data = await response.json();
      setProblem(data);
    } catch (error) {
      console.error('Failed to generate math problem:', error);
      // Fallback problem
      setProblem({
        question: "What is 2 + 2?",
        answer: 4
      });
    }
  };

  const handleSubmit = async () => {
    if (!problem || !userAnswer.trim()) return;

    try {
      const response = await fetch(apiUrl('/api/verify-math-answer'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: problem.id,
          answer: userAnswer.trim()
        })
      });
      const result = await response.json();

      setIsCorrect(result.correct);
      setAttempts(prev => prev + 1);

      if (result.correct) {
        setTimeout(() => onSolve(), 1500); // Delay to show success
      } else if (attempts >= 2) {
        // Increase difficulty after 3 failed attempts
        generateProblem();
        setAttempts(0);
      }
    } catch (error) {
      console.error('Failed to verify answer:', error);
      setIsCorrect(false);
    }
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  if (!isActive) return null;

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
      zIndex: 10000,
      backdropFilter: 'blur(10px)'
    }}>
      <div style={{
        background: 'linear-gradient(135deg, #1e1b4b, #312e81)',
        borderRadius: '20px',
        padding: '2rem',
        maxWidth: '500px',
        width: '90%',
        border: '2px solid #ef4444',
        boxShadow: '0 20px 40px rgba(239, 68, 68, 0.3)',
        animation: 'modalSlideIn 0.5s ease-out'
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <AlertTriangle size={48} color="#ef4444" style={{ margin: '0 auto 1rem' }} />
          <h2 style={{ color: '#fff', fontSize: '1.5rem', fontWeight: 800, marginBottom: '0.5rem' }}>
            FOCUS REQUIRED
          </h2>
          <p style={{ color: '#ccc', fontSize: '0.9rem', lineHeight: 1.5 }}>
            We've detected you're getting distracted. Solve this math problem to continue studying.
          </p>
        </div>

        {/* Timer */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          marginBottom: '1.5rem',
          padding: '0.5rem 1rem',
          background: timeLeft < 60 ? 'rgba(239, 68, 68, 0.2)' : 'rgba(139, 92, 246, 0.2)',
          borderRadius: '10px',
          border: `1px solid ${timeLeft < 60 ? '#ef4444' : '#8b5cf6'}`
        }}>
          <span style={{
            color: timeLeft < 60 ? '#ef4444' : '#8b5cf6',
            fontSize: '1.2rem',
            fontWeight: 800,
            fontFamily: 'monospace'
          }}>
            {formatTime(timeLeft)}
          </span>
        </div>

        {/* Math Problem */}
        {problem && (
          <div style={{ marginBottom: '2rem' }}>
            <div style={{
              background: 'rgba(0, 0, 0, 0.3)',
              padding: '1.5rem',
              borderRadius: '12px',
              marginBottom: '1rem',
              border: '1px solid rgba(255, 255, 255, 0.1)'
            }}>
              <div style={{
                fontSize: '1.3rem',
                fontWeight: 700,
                color: '#fff',
                textAlign: 'center',
                fontFamily: 'monospace'
              }}>
                {problem.question}
              </div>
            </div>

            {/* Answer Input */}
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
              <input
                type="text"
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSubmit()}
                placeholder="Enter your answer..."
                style={{
                  flex: 1,
                  padding: '0.75rem 1rem',
                  borderRadius: '8px',
                  border: '2px solid rgba(255, 255, 255, 0.2)',
                  background: 'rgba(0, 0, 0, 0.3)',
                  color: '#fff',
                  fontSize: '1rem',
                  fontWeight: 600,
                  outline: 'none',
                  transition: 'border-color 0.3s ease'
                }}
                autoFocus
              />
              <button
                onClick={handleSubmit}
                disabled={!userAnswer.trim()}
                style={{
                  padding: '0.75rem 1.5rem',
                  borderRadius: '8px',
                  border: 'none',
                  background: userAnswer.trim() ? '#10b981' : 'rgba(16, 185, 129, 0.3)',
                  color: '#fff',
                  fontWeight: 700,
                  cursor: userAnswer.trim() ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.3s ease'
                }}
              >
                <Calculator size={18} />
                Submit
              </button>
            </div>

            {/* Result Feedback */}
            {isCorrect !== null && (
              <div style={{
                marginTop: '1rem',
                padding: '0.75rem',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                background: isCorrect ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                border: `1px solid ${isCorrect ? '#10b981' : '#ef4444'}`
              }}>
                {isCorrect ? (
                  <>
                    <CheckCircle color="#10b981" size={20} />
                    <span style={{ color: '#10b981', fontWeight: 600 }}>Correct! Continuing study session...</span>
                  </>
                ) : (
                  <>
                    <XCircle color="#ef4444" size={20} />
                    <span style={{ color: '#ef4444', fontWeight: 600 }}>
                      Incorrect. {attempts >= 3 ? 'Generating harder problem...' : 'Try again.'}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Attempts Counter */}
        <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
          <span style={{ color: '#ccc', fontSize: '0.8rem' }}>
            Attempts: {attempts}/3
          </span>
        </div>

        {/* Dismiss Button (only show after some time) */}
        {timeLeft < 240 && (
          <div style={{ textAlign: 'center' }}>
            <button
              onClick={onDismiss}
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
              Dismiss (Study session will end)
            </button>
          </div>
        )}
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

export default AntiProcrastinationModal;
