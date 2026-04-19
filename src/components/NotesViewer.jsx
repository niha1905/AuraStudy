import React, { useEffect, useState } from 'react';
import { useStudy } from '../context/StudyContext';
import { 
  ChevronLeft, ChevronRight, BookOpen, Clock, FileText, 
  Upload, Presentation, Maximize2, Minimize2, CheckCircle, Circle, ListTodo,
  ExternalLink, Eye, Info, Play, Check, X, Youtube, Loader2
} from 'lucide-react';

const NotesViewer = ({ isMaximized, toggleMaximized }) => {
  const { 
    notes, currentPage, setCurrentPage, isNotesPaused, syllabusData, 
    completedModules, toggleModuleComplete, isProcessingPDF, fetchMoreHelpForModule
  } = useStudy();

  const [viewMode, setViewMode] = useState('ai-notes'); // 'ai-notes' or 'original'
  const [conceptClear, setConceptClear] = useState(null); // null, 'yes', 'no'
  const [showMCQ, setShowMCQ] = useState(false);
  const [mcqAnswer, setMcqAnswer] = useState(null);
  const [mcqResult, setMcqResult] = useState(null);
  const [isFetchingMoreHelp, setIsFetchingMoreHelp] = useState(false);

  useEffect(() => {
    setConceptClear(null);
    setShowMCQ(false);
    setMcqAnswer(null);
    setMcqResult(null);
  }, [currentPage, notes]);

  useEffect(() => {
    if (currentPage >= notes.length && notes.length > 0) {
      setCurrentPage(0);
    }
  }, [currentPage, notes.length, setCurrentPage]);

  if (!notes || notes.length === 0) return (
    <div className="glass-panel animate-fade-in" style={{ padding: '4rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
      <Upload size={48} color="rgba(255,255,255,0.1)" />
      <p style={{ color: 'var(--text-muted)', maxWidth: '300px' }}>
        Configure your session to load study materials or provide a syllabus.
      </p>
    </div>
  );

  const currentNote = notes[currentPage] || notes[0];
  const totalPages = notes.length;
  const isUploaded = syllabusData.uploadedFile !== null;
  const isPdf = syllabusData.fileType?.includes('pdf');
  const sourceLinks = Array.isArray(currentNote?.sources) ? currentNote.sources.filter((source) => source?.url) : [];

  const handleNext = () => {
    if (currentPage < totalPages - 1) setCurrentPage(currentPage + 1);
  };

  const handlePrev = () => {
    if (currentPage > 0) setCurrentPage(currentPage - 1);
  };

  const handleNeedMoreHelp = async () => {
    setConceptClear('no');
    setIsFetchingMoreHelp(true);
    try {
      await fetchMoreHelpForModule(currentNote);
    } finally {
      setIsFetchingMoreHelp(false);
    }
  };

  return (
    <div className={`glass-panel animate-fade-in ${isNotesPaused ? 'paused-blur' : ''}`} style={{ 
      display: 'flex', 
      flexDirection: 'row', 
      height: '100%', 
      position: 'relative',
      overflow: 'hidden',
      border: '2px solid rgba(139, 92, 246, 0.15)',
      boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
      background: 'rgba(15, 23, 42, 0.6)'
    }}>
      
      {/* Left-side Module Checklist */}
      {!isMaximized && (
        <div style={{ 
          width: '240px', 
          background: 'rgba(0,0,0,0.3)', 
          borderRight: '1px solid rgba(255,255,255,0.05)', 
          display: 'flex', 
          flexDirection: 'column' 
        }}>
          <div style={{ padding: '1.2rem', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ListTodo size={16} color="var(--accent-color)" />
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#fff', letterSpacing: '1px' }}>CURRICULUM</span>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
            {notes.map((module, i) => (
              <div 
                key={module.id} 
                onClick={() => { setCurrentPage(i); setViewMode('ai-notes'); }}
                style={{ 
                  padding: '12px 10px', 
                  borderRadius: '10px', 
                  marginBottom: '6px', 
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  background: currentPage === i ? 'rgba(139, 92, 246, 0.1)' : 'transparent',
                  transition: 'all 0.2s'
                }}
              >
                <div onClick={(e) => { e.stopPropagation(); toggleModuleComplete(module.id); }} style={{ cursor: 'pointer' }}>
                   {completedModules.includes(module.id) ? <CheckCircle size={16} color="#10b981" fill="#10b98133" /> : <Circle size={16} color="rgba(255,255,255,0.2)" />}
                </div>
                <span style={{ 
                  fontSize: '0.8rem', 
                  color: currentPage === i ? '#fff' : 'var(--text-muted)', 
                  fontWeight: currentPage === i ? 700 : 400,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  textDecoration: completedModules.includes(module.id) ? 'line-through' : 'none',
                  opacity: completedModules.includes(module.id) ? 0.5 : 1
                }}>
                  {module.title}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Content (Notes/PPT) */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Header / Info */}
        <div className="widget-header" style={{ padding: '0.8rem 1.5rem', background: 'rgba(0,0,0,0.3)', backdropFilter: 'blur(10px)', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            {isUploaded ? <Presentation size={20} color="#10b981" /> : <BookOpen size={20} color="#8b5cf6" />}
            
            {/* View Mode Switcher */}
            {isUploaded && (
              <div style={{ display: 'flex', background: 'rgba(0,0,0,0.4)', padding: '3px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <button 
                    onClick={() => setViewMode('ai-notes')}
                    style={{ padding: '5px 12px', borderRadius: '8px', background: viewMode === 'ai-notes' ? 'var(--accent-color)' : 'transparent', border: 'none', color: '#fff', fontSize: '0.65rem', fontWeight: 800, cursor: 'pointer' }}
                  >
                    AI NOTES
                  </button>
                  <button 
                    onClick={() => setViewMode('original')}
                    style={{ padding: '5px 12px', borderRadius: '8px', background: viewMode === 'original' ? '#10b981' : 'transparent', border: 'none', color: '#fff', fontSize: '0.65rem', fontWeight: 800, cursor: 'pointer' }}
                  >
                    ORIGINAL DOC
                  </button>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
            <button onClick={toggleMaximized} className="glass-button" style={{ padding: '4px 10px', fontSize: '0.7rem' }}>
              {isMaximized ? <><Minimize2 size={14} /> Close Full View</> : <><Maximize2 size={14} /> Go Full View</>}
            </button>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '1rem', fontWeight: 800, color: '#10b981' }}>{Math.round((completedModules.length/totalPages)*100)}%</div>
              <div style={{ fontSize: '0.55rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Session Score</div>
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="widget-content" style={{ flex: 1, overflowY: 'auto', position: 'relative', background: viewMode === 'original' ? '#000' : 'rgba(0,0,0,0.1)' }}>
          {/* Pause Overlay */}
          {isNotesPaused && (
            <div className="animate-fade-in" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(12px)', zIndex: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '2rem' }}>
              <Clock size={56} color="#f59e0b" className="animate-pulse" style={{ marginBottom: '1.5rem' }} />
              <h3 style={{ fontWeight: 900, color: '#fff', fontSize: '1.8rem' }}>SENSE PAUSED</h3>
              <p style={{ color: 'rgba(255,255,255,0.7)', maxWidth: '300px' }}>Your study session is paused. Check the AI panel to resume.</p>
            </div>
          )}

          {/* Notes Processing Loading Overlay */}
          {isProcessingPDF && (
            <div className="animate-fade-in" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.9)', backdropFilter: 'blur(12px)', zIndex: 110, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '2rem' }}>
              <div className="animate-spin" style={{ width: '64px', height: '64px', border: '4px solid rgba(139, 92, 246, 0.3)', borderTop: '4px solid #8b5cf6', borderRadius: '50%', marginBottom: '1.5rem' }} />
              <h3 style={{ fontWeight: 900, color: '#fff', fontSize: '1.8rem' }}>BUILDING NOTES</h3>
              <p style={{ color: 'rgba(255,255,255,0.7)', maxWidth: '400px' }}>Aura is scraping learning material and turning it into modules. This may take a moment...</p>
            </div>
          )}

          <div style={{ opacity: isNotesPaused ? 0.1 : 1, transition: 'opacity 0.4s', height: '100%' }}>
            {viewMode === 'original' ? (
              // ORIGINAL DOCUMENT VIEW
              isPdf ? (
                <iframe 
                  src={`${syllabusData.fileUrl}#toolbar=0&navpanes=0`}
                  title="PDF Viewer"
                  style={{ width: '100%', height: '100%', border: 'none' }}
                />
              ) : (
                <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#fff', gap: '1rem', padding: '2rem' }}>
                   <Presentation size={64} color="rgba(255,255,255,0.1)" />
                   <h2 style={{ fontWeight: 900 }}>PPT Rendering Mode</h2>
                   <p style={{ opacity: 0.6, maxWidth: '400px', textAlign: 'center' }}>
                     Browsers don't support native PPT rendering. Aura has converted the key points into the AI NOTES tab for better readability.
                   </p>
                   <button onClick={() => setViewMode('ai-notes')} className="glass-button primary">Switch to AI Optimized Notes</button>
                </div>
              )
            ) : (
              // AI NOTES VIEW (Existing logic)
              isUploaded ? (
                <div style={{ width: '100%', height: '100%', padding: isMaximized ? '2.75rem' : '2rem', background: 'radial-gradient(circle at top, rgba(30, 41, 59, 0.96), rgba(15, 23, 42, 0.98))', color: '#e5eefb' }}>
                   <div style={{ maxWidth: '980px', margin: '0 auto' }}>
                     <div style={{ padding: isMaximized ? '2.2rem' : '1.7rem', marginBottom: '1.8rem', background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.16), rgba(15, 23, 42, 0.78))', border: '1px solid rgba(139, 92, 246, 0.28)', borderRadius: '24px', boxShadow: '0 24px 80px rgba(0, 0, 0, 0.28)' }}>
                       <div style={{ fontSize: '0.82rem', color: '#c4b5fd', fontWeight: 800, letterSpacing: '1.6px', marginBottom: '10px', textTransform: 'uppercase' }}>Module {currentPage + 1} • Synthesis</div>
                       <h1 style={{ fontSize: isMaximized ? '3.1rem' : '2.3rem', fontWeight: 900, color: '#f8fafc', lineHeight: 1.1, marginBottom: '0.9rem' }}>{currentNote.title}</h1>
                       <p style={{ margin: 0, color: 'rgba(226, 232, 240, 0.82)', fontSize: isMaximized ? '1rem' : '0.92rem', lineHeight: 1.7 }}>
                         Cleaned AI notes for quick revision, follow-up help, and source jumping.
                       </p>
                     </div>

                     <div style={{ padding: isMaximized ? '2.2rem' : '1.7rem', background: 'rgba(15, 23, 42, 0.72)', border: '1px solid rgba(148, 163, 184, 0.18)', borderRadius: '24px', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)', backdropFilter: 'blur(14px)' }}>
                       <div style={{ fontSize: isMaximized ? '1.28rem' : '1.08rem', lineHeight: 1.95, color: '#dbe7f5', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                         {currentNote.content}

                         {sourceLinks.length > 0 && (
                           <div style={{ marginTop: '2.5rem', padding: '1.5rem', background: 'rgba(59, 130, 246, 0.09)', borderRadius: '20px', border: '1px solid rgba(96, 165, 250, 0.26)' }}>
                         <h4 style={{ fontWeight: 900, color: '#93c5fd', fontSize: '1.1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
                           <ExternalLink size={20} /> Web Sources
                         </h4>
                         <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                           {sourceLinks.map((source, i) => (
                             <a
                               key={`${source.url}-${i}`}
                               href={source.url}
                               target="_blank"
                               rel="noopener noreferrer"
                               style={{ textDecoration: 'none', color: '#dbeafe', background: 'rgba(15, 23, 42, 0.72)', border: '1px solid rgba(147, 197, 253, 0.18)', borderRadius: '14px', padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}
                             >
                               <span style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{source.title || source.url}</span>
                               <ExternalLink size={16} />
                             </a>
                           ))}
                         </div>
                       </div>
                     )}
                     
                     {/* Video Section */}
                     {currentNote.videoSearchTerms && currentNote.videoSearchTerms.length > 0 && (
                       <div style={{ marginTop: '2.5rem', padding: '1.5rem', background: 'rgba(239, 68, 68, 0.08)', borderRadius: '20px', border: '1px solid rgba(248, 113, 113, 0.22)' }}>
                         <h4 style={{ fontWeight: 900, color: '#fda4af', fontSize: '1.1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
                           <Youtube size={20} /> Related Videos
                         </h4>
                         <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
                           {currentNote.videoSearchTerms.map((term, i) => (
                             <a 
                               key={i}
                               href={`https://www.youtube.com/results?search_query=${encodeURIComponent(term)}`}
                               target="_blank"
                               rel="noopener noreferrer"
                               style={{ padding: '10px 15px', borderRadius: '20px', textDecoration: 'none', background: 'linear-gradient(135deg, #ef4444, #dc2626)', color: '#fff', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}
                             >
                               <Play size={16} /> {term}
                             </a>
                           ))}
                         </div>
                       </div>
                     )}

                     {/* Concept Clear Feedback */}
                     <div style={{ marginTop: '2.5rem', padding: '1.5rem', background: 'rgba(139, 92, 246, 0.08)', borderRadius: '20px', border: '1px solid rgba(167, 139, 250, 0.22)' }}>
                        <h4 style={{ fontWeight: 900, color: '#c4b5fd', fontSize: '1.1rem', marginBottom: '1rem' }}>Is this concept clear to you?</h4>
                        <div style={{ display: 'flex', gap: '1rem' }}>
                          <button 
                            style={{ padding: '12px 25px', borderRadius: '30px', background: conceptClear === 'yes' ? '#10b981' : 'rgba(15, 23, 42, 0.68)', color: '#fff', border: '1px solid rgba(167, 139, 250, 0.2)', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}
                            onClick={() => setConceptClear('yes')}
                          >
                            <Check size={18} /> Yes, clear!
                          </button>
                          <button 
                            style={{ padding: '12px 25px', borderRadius: '30px', background: conceptClear === 'no' ? '#ef4444' : 'rgba(15, 23, 42, 0.68)', color: '#fff', border: '1px solid rgba(167, 139, 250, 0.2)', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}
                            onClick={handleNeedMoreHelp}
                            disabled={isFetchingMoreHelp}
                          >
                            {isFetchingMoreHelp ? <Loader2 size={18} className="animate-spin" /> : <X size={18} />} Need more help
                          </button>
                        </div>
                        {conceptClear === 'no' && (
                          <p style={{ marginTop: '1rem', color: 'rgba(226, 232, 240, 0.76)' }}>
                            {isFetchingMoreHelp ? 'Finding more learning material for this module...' : 'More supporting material has been added for this module. You can also revisit the videos above.'}
                          </p>
                        )}
                     </div>

                     {/* MCQ Test */}
                     <div style={{ marginTop: '2.5rem', padding: '1.5rem', background: 'rgba(16, 185, 129, 0.08)', borderRadius: '20px', border: '1px solid rgba(74, 222, 128, 0.2)' }}>
                        <h4 style={{ fontWeight: 900, color: '#86efac', fontSize: '1.1rem', marginBottom: '1rem' }}>Quick Test</h4>
                        {!showMCQ ? (
                          <button 
                            style={{ padding: '12px 25px', borderRadius: '30px', background: '#16a34a', color: '#fff', border: 'none', fontWeight: 600 }}
                            onClick={() => setShowMCQ(true)}
                          >
                            Take MCQ Test
                          </button>
                        ) : (
                          <div>
                            <p style={{ marginBottom: '1rem', fontWeight: 600, color: '#f8fafc' }}>{currentNote.mcq?.question}</p>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                              {currentNote.mcq?.options?.map((option, i) => (
                                <button
                                  key={i}
                                  style={{ textAlign: 'left', padding: '12px 20px', borderRadius: '15px', background: mcqAnswer === i ? '#16a34a' : 'rgba(15, 23, 42, 0.7)', color: '#fff', border: '1px solid rgba(74, 222, 128, 0.16)', fontWeight: 500 }}
                                  onClick={() => {
                                    setMcqAnswer(i);
                                    setMcqResult(i === currentNote.mcq.correctAnswer);
                                  }}
                                  disabled={mcqResult !== null}
                                >
                                  {option}
                                </button>
                              ))}
                            </div>
                            {mcqResult !== null && (
                              <div style={{ marginTop: '1rem', padding: '1rem', borderRadius: '15px', background: mcqResult ? '#dcfce7' : '#fef2f2', border: `1px solid ${mcqResult ? '#bbf7d0' : '#fecaca'}` }}>
                                <p style={{ fontWeight: 600, color: mcqResult ? '#166534' : '#991b1b' }}>
                                  {mcqResult ? 'Correct! Well done!' : `Incorrect. The correct answer is: ${currentNote.mcq?.options?.[currentNote.mcq.correctAnswer]}`}
                                </p>
                                <button 
                                  style={{ marginTop: '1rem', padding: '8px 20px', borderRadius: '20px', background: '#16a34a', color: '#fff', border: 'none', fontWeight: 600 }}
                                  onClick={() => {
                                    setShowMCQ(false);
                                    setMcqAnswer(null);
                                    setMcqResult(null);
                                    if (mcqResult) toggleModuleComplete(currentNote.id);
                                  }}
                                >
                                  {mcqResult ? 'Complete Module' : 'Try Again'}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                     </div>

                     <div style={{ marginTop: '2.5rem', padding: '1.5rem', background: 'rgba(148, 163, 184, 0.08)', borderRadius: '20px', border: '1px solid rgba(148, 163, 184, 0.16)', display: 'flex', gap: '2rem' }}>
                       <div style={{ flex: 1 }}>
                          <h4 style={{ fontWeight: 900, color: '#c4b5fd', fontSize: '1.1rem', marginBottom: '1rem' }}>AI Summary</h4>
                          <p style={{ whiteSpace: 'pre-wrap', color: '#dbe7f5' }}>{currentNote.summary}</p>
                       </div>
                       <button className={`glass-button ${completedModules.includes(currentNote.id) ? 'primary' : ''}`} onClick={() => toggleModuleComplete(currentNote.id)} style={{ alignSelf: 'center', padding: '15px 30px', borderRadius: '30px', background: completedModules.includes(currentNote.id) ? '#10b981' : 'rgba(15, 23, 42, 0.68)', color: '#fff', border: '1px solid rgba(148, 163, 184, 0.16)', fontWeight: 800 }}>
                         {completedModules.includes(currentNote.id) ? 'Completed' : 'Complete Module'}
                       </button>
                     </div>
                     </div>
                   </div>
                </div>
                </div>
              ) : (
                <div style={{ padding: isMaximized ? '4rem' : '2.5rem' }}>
                   <div style={{ marginBottom: '3rem' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 900, color: '#8b5cf6', textTransform: 'uppercase', letterSpacing: '3px', background: 'rgba(139, 92, 246, 0.1)', padding: '5px 15px', borderRadius: '30px' }}>MODULE {currentPage + 1}</span>
                      <h2 style={{ fontSize: isMaximized ? '3.5rem' : '2.4rem', marginTop: '1rem', color: '#fff', fontWeight: 900 }}>{currentNote.title}</h2>
                   </div>
                   <div style={{ fontSize: isMaximized ? '1.4rem' : '1.15rem', lineHeight: 2, color: '#e2e8f0', whiteSpace: 'pre-wrap' }}>
                     {currentNote.content}

                     {sourceLinks.length > 0 && (
                       <div style={{ marginTop: '3rem', padding: '2.5rem', background: 'rgba(59, 130, 246, 0.08)', borderRadius: '25px', border: '1px solid rgba(59, 130, 246, 0.22)' }}>
                         <h4 style={{ fontWeight: 800, color: '#60a5fa', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
                           <ExternalLink size={20} /> Web Sources
                         </h4>
                         <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                           {sourceLinks.map((source, i) => (
                             <a
                               key={`${source.url}-${i}`}
                               href={source.url}
                               target="_blank"
                               rel="noopener noreferrer"
                               className="glass-button"
                               style={{ textDecoration: 'none', padding: '14px 16px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}
                             >
                               <span style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{source.title || source.url}</span>
                               <ExternalLink size={16} />
                             </a>
                           ))}
                         </div>
                       </div>
                     )}
                     
                     {/* Video Section */}
                     {currentNote.videoSearchTerms && currentNote.videoSearchTerms.length > 0 && (
                       <div style={{ marginTop: '3rem', padding: '2.5rem', background: 'rgba(239, 68, 68, 0.05)', borderRadius: '25px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                         <h4 style={{ fontWeight: 800, color: '#ef4444', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
                           <Youtube size={20} /> Related Videos
                         </h4>
                         <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
                           {currentNote.videoSearchTerms.map((term, i) => (
                             <a 
                               key={i}
                               href={`https://www.youtube.com/results?search_query=${encodeURIComponent(term)}`}
                               target="_blank"
                               rel="noopener noreferrer"
                               className="glass-button"
                               style={{ padding: '10px 15px', borderRadius: '20px', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '8px' }}
                             >
                               <Play size={16} /> {term}
                             </a>
                           ))}
                         </div>
                       </div>
                     )}

                     {/* Concept Clear Feedback */}
                     <div style={{ marginTop: '3rem', padding: '2.5rem', background: 'rgba(139, 92, 246, 0.05)', borderRadius: '25px', border: '1px solid rgba(139, 92, 246, 0.2)' }}>
                        <h4 style={{ fontWeight: 800, color: '#8b5cf6', marginBottom: '1rem' }}>Is this concept clear to you?</h4>
                        <div style={{ display: 'flex', gap: '1rem' }}>
                          <button 
                            className={`glass-button ${conceptClear === 'yes' ? 'primary' : ''}`}
                            onClick={() => setConceptClear('yes')}
                            style={{ padding: '12px 25px', borderRadius: '30px', display: 'flex', alignItems: 'center', gap: '8px' }}
                          >
                            <Check size={18} /> Yes, clear!
                          </button>
                          <button 
                            className={`glass-button ${conceptClear === 'no' ? 'primary' : ''}`}
                            onClick={handleNeedMoreHelp}
                            disabled={isFetchingMoreHelp}
                            style={{ padding: '12px 25px', borderRadius: '30px', display: 'flex', alignItems: 'center', gap: '8px' }}
                          >
                            {isFetchingMoreHelp ? <Loader2 size={18} className="animate-spin" /> : <X size={18} />} Need more help
                          </button>
                        </div>
                        {conceptClear === 'no' && (
                          <p style={{ marginTop: '1rem', opacity: 0.8 }}>
                            {isFetchingMoreHelp ? 'Finding more learning material for this module...' : 'More supporting material has been added for this module. You can also revisit the videos above.'}
                          </p>
                        )}
                     </div>

                     {/* MCQ Test */}
                     <div style={{ marginTop: '3rem', padding: '2.5rem', background: 'rgba(16, 185, 129, 0.05)', borderRadius: '25px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                        <h4 style={{ fontWeight: 800, color: '#10b981', marginBottom: '1rem' }}>Quick Test</h4>
                        {!showMCQ ? (
                          <button 
                            className="glass-button primary" 
                            onClick={() => setShowMCQ(true)}
                            style={{ padding: '12px 25px', borderRadius: '30px' }}
                          >
                            Take MCQ Test
                          </button>
                        ) : (
                          <div>
                            <p style={{ marginBottom: '1rem', fontWeight: 600 }}>{currentNote.mcq?.question}</p>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                              {currentNote.mcq?.options?.map((option, i) => (
                                <button
                                  key={i}
                                  className={`glass-button ${mcqAnswer === i ? 'primary' : ''}`}
                                  onClick={() => {
                                    setMcqAnswer(i);
                                    setMcqResult(i === currentNote.mcq.correctAnswer);
                                  }}
                                  style={{ textAlign: 'left', padding: '12px 20px', borderRadius: '15px' }}
                                  disabled={mcqResult !== null}
                                >
                                  {option}
                                </button>
                              ))}
                            </div>
                            {mcqResult !== null && (
                              <div style={{ marginTop: '1rem', padding: '1rem', borderRadius: '15px', background: mcqResult ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', border: `1px solid ${mcqResult ? '#10b981' : '#ef4444'}` }}>
                                <p style={{ fontWeight: 600, color: mcqResult ? '#10b981' : '#ef4444' }}>
                                  {mcqResult ? 'Correct! Well done!' : `Incorrect. The correct answer is: ${currentNote.mcq?.options?.[currentNote.mcq.correctAnswer]}`}
                                </p>
                                <button 
                                  className="glass-button primary" 
                                  onClick={() => {
                                    setShowMCQ(false);
                                    setMcqAnswer(null);
                                    setMcqResult(null);
                                    if (mcqResult) toggleModuleComplete(currentNote.id);
                                  }}
                                  style={{ marginTop: '1rem', padding: '8px 20px', borderRadius: '20px' }}
                                >
                                  {mcqResult ? 'Complete Module' : 'Try Again'}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                     </div>

                     {/* Concept Synthesis */}
                     <div style={{ marginTop: '3rem', padding: '2.5rem', background: 'rgba(139, 92, 246, 0.05)', borderRadius: '25px', border: '1px solid rgba(139, 92, 246, 0.2)' }}>
                        <h4 style={{ fontWeight: 800, color: '#8b5cf6', marginBottom: '1rem' }}>Concept Synthesis</h4>
                        <p style={{ opacity: 0.8, whiteSpace: 'pre-wrap' }}>{currentNote.summary}</p>
                        <button className="glass-button primary" onClick={() => toggleModuleComplete(currentNote.id)} style={{ marginTop: '2rem', padding: '12px 25px', borderRadius: '30px' }}>
                          {completedModules.includes(currentNote.id) ? 'Review Completed' : 'Finish This Module'}
                        </button>
                     </div>
                   </div>
                </div>
              )
            )}
          </div>
        </div>

        {/* Footer Navigation (Only for AI Notes) */}
        {viewMode === 'ai-notes' && (
          <div style={{ padding: '1rem 2rem', background: 'rgba(0,0,0,0.4)', display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
            <button className="glass-button" disabled={currentPage === 0} onClick={handlePrev}><ChevronLeft /> Previous</button>
            <div style={{ textAlign: 'center', opacity: 0.6 }}><div style={{ fontWeight: 800 }}>{currentPage + 1} / {totalPages}</div><div style={{ fontSize: '0.6rem' }}>PAGE</div></div>
            <button className="glass-button primary" disabled={currentPage === totalPages - 1} onClick={handleNext}>Next <ChevronRight /></button>
          </div>
        )}
      </div>

      <style>{`
        .paused-blur .widget-content { filter: blur(25px); pointer-events: none; }
        .animate-pulse { animation: pulse 1.5s infinite ease-in-out; }
        @keyframes pulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.05); opacity: 0.7; } }
      `}</style>
    </div>
  );
};

export default NotesViewer;


