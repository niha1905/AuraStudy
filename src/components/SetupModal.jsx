import React, { useState, useRef } from 'react';
import { useStudy } from '../context/StudyContext';
import { BookOpen, Clock, Zap, Upload, FileText, CheckCircle, Sparkles } from 'lucide-react';

const SetupModal = ({ onComplete }) => {
  const { setSyllabusData } = useStudy();
  const [syllabus, setSyllabus] = useState('');
  const [duration, setDuration] = useState('');
  const [mode, setMode] = useState('study-week');
  const [uploadedFile, setUploadedFile] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setUploadedFile(file);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!syllabus && !uploadedFile) return;
    if (!duration) return;
    
    let fileUrl = null;
    let fileType = null;
    
    if (uploadedFile) {
      fileUrl = URL.createObjectURL(uploadedFile);
      fileType = uploadedFile.type || (uploadedFile.name.endsWith('.pdf') ? 'application/pdf' : 'application/vnd.ms-powerpoint');
    }

    const data = {
      syllabus,
      duration: parseInt(duration, 10),
      mode,
      uploadedFile,
      fileUrl,
      fileType
    };
    setSyllabusData(data);
    onComplete(data);
  };

  return (
    <div className="setup-modal animate-fade-in">
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(139, 92, 246, 0.1)', margin: '0 auto 1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
           <Zap color="#f59e0b" fill="#f59e0b" size={24} />
        </div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fff', letterSpacing: '-0.5px', marginBottom: '0.25rem' }}>
          Initialize Your Flow
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Set your intent and Aura will handle the rest.</p>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        
        {/* Compact Upload Section */}
        <div 
          onClick={() => fileInputRef.current.click()}
          style={{ 
            border: '2px dashed rgba(255,255,255,0.1)', 
            borderRadius: '12px', 
            padding: '1.5rem', 
            textAlign: 'center', 
            cursor: 'pointer',
            transition: 'all 0.3s ease',
            background: uploadedFile ? 'rgba(16, 185, 129, 0.05)' : 'rgba(255,255,255,0.02)',
            borderColor: uploadedFile ? 'var(--success-color)' : 'rgba(255,255,255,0.1)'
          }}
          onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--accent-color)'}
          onMouseLeave={(e) => e.currentTarget.style.borderColor = uploadedFile ? 'var(--success-color)' : 'rgba(255,255,255,0.1)'}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            style={{ display: 'none' }} 
            accept=".pdf,.ppt,.pptx,.txt"
          />
          {uploadedFile ? (
            <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              <CheckCircle color="#10b981" size={32} />
              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{uploadedFile.name}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Original document loaded</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              <Upload color="var(--text-muted)" size={32} />
              <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Click to Upload PPT / PDF</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Aura will render the original file</div>
            </div>
          )}
        </div>

        <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.15)', fontSize: '0.65rem', fontWeight: 800, letterSpacing: '2px' }}>OR MANUALLY DEFINE</div>

        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Syllabus / Topics</label>
          <textarea 
            className="glass-input" 
            rows="2" 
            placeholder="e.g. Molecular Biology, Calculus..."
            value={syllabus}
            onChange={(e) => setSyllabus(e.target.value)}
            style={{ margin: 0, padding: '0.8rem', fontSize: '0.9rem', background: 'rgba(0,0,0,0.4)', borderRadius: '10px' }}
          ></textarea>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Duration ({mode === 'lock-in' ? 'Hrs' : 'Days'})</label>
            <input 
              type="number" 
              className="glass-input" 
              placeholder="Qty"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              required
              style={{ margin: 0, padding: '0.8rem', fontSize: '0.9rem', background: 'rgba(0,0,0,0.4)', borderRadius: '10px' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Intensity</label>
            <div style={{ display: 'flex', background: 'rgba(0,0,0,0.4)', padding: '3px', borderRadius: '10px' }}>
              <div 
                onClick={() => setMode('lock-in')}
                className={`glass-button ${mode === 'lock-in' ? 'primary' : ''}`}
                style={{ flex: 1, fontSize: '0.75rem', padding: '0.6rem', border: 'none' }}
              >
                Lock In
              </div>
              <div 
                onClick={() => setMode('study-week')}
                className={`glass-button ${mode === 'study-week' ? 'primary' : ''}`}
                style={{ flex: 1, fontSize: '0.75rem', padding: '0.6rem', border: 'none' }}
              >
                Normal
              </div>
            </div>
          </div>
        </div>

        <button type="submit" className="glass-button primary button-pulse" style={{ marginTop: '0.5rem', width: '100%', padding: '1rem', fontWeight: 800, fontSize: '1rem', borderRadius: '12px' }}>
          <Sparkles size={18} style={{marginRight: '8px'}} /> START YOUR JOURNEY
        </button>
      </form>
    </div>
  );
};

export default SetupModal;
