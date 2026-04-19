import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { apiUrl } from '../lib/api';

// Set PDF.js worker - use local file
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

const StudyContext = createContext();

export const useStudy = () => useContext(StudyContext);

export const StudyProvider = ({ children }) => {
  const [currentState, setCurrentState] = useState('concentrating');
  const [sessionTimer, setSessionTimer] = useState(0);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [intervention, setIntervention] = useState(null);
  const [syllabusData, setSyllabusData] = useState({ syllabus: '', mode: 'study-week', duration: 1, uploadedFile: null, fileUrl: null, fileType: null });
  const [sessionId, setSessionId] = useState(null);

  // Notes Viewer & Curriculum
  const [notes, setNotes] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [isNotesPaused, setIsNotesPaused] = useState(false);
  const [completedModules, setCompletedModules] = useState([]);
  const [isProcessingPDF, setIsProcessingPDF] = useState(false);
  const [confusionVideoId, setConfusionVideoId] = useState(null);
  const [emotionVideoId, setEmotionVideoId] = useState(null);
  const [currentEmotion, setCurrentEmotion] = useState('Neutral');
  const [isFetchingVideo, setIsFetchingVideo] = useState(false);
  const [adaptiveActions, setAdaptiveActions] = useState(null);
  const [confusionHelp, setConfusionHelp] = useState(null);
  const [detectionMeta, setDetectionMeta] = useState({ lowLight: false, multipleFaces: false, faceCount: 0 });

  // Fatigue specialized states
  const [fatigueMode, setFatigueMode] = useState(null);
  const [restTimer, setRestTimer] = useState(600);
  const [isAlarmActive, setIsAlarmActive] = useState(false);
  const [mathProblem, setMathProblem] = useState({ q: '', a: '' });

  // Chatbot State
  const [chatMessages, setChatMessages] = useState([
    { role: 'aura', content: "Hello! I'm Aura, your study buddy. Need me to explain something like you're 5?" }
  ]);

  // Calendar Events
  const [calendarEvents, setCalendarEvents] = useState([
    { id: 1, title: 'Final Exam Prep', date: 'Today', time: '4:00 PM' },
    { id: 2, title: 'Syllabus Review', date: 'Tomorrow', time: '10:00 AM' },
    { id: 3, title: 'Group Study', date: 'Mar 25', time: '2:00 PM' }
  ]);

  // Tasks Management
  const [tasks, setTasks] = useState([
    { id: 1, title: 'Review Chapter 1-3', completed: false, priority: 'high', dueDate: 'Today' },
    { id: 2, title: 'Complete Problem Set', completed: false, priority: 'medium', dueDate: 'Tomorrow' },
    { id: 3, title: 'Read supplementary materials', completed: true, priority: 'low', dueDate: 'Mar 25' }
  ]);

  // Music & Sidebar
  const [connectedService, setConnectedService] = useState(null);
  const [currentTrack, setCurrentTrack] = useState({ title: 'Lofi Study Beats', artist: 'Aura Ambient', albumArt: 'https://images.unsplash.com/photo-1516280440614-37939bbdd4f1?w=300&h=300&fit=crop', isPlaying: false });
  const [scratchpad, setScratchpad] = useState('');
  const [ambientSounds, setAmbientSounds] = useState([
    { id: 'rain', label: 'Rain', volume: 0, icon: 'CloudRain' },
    { id: 'waves', label: 'Waves', volume: 0, icon: 'Waves' },
    { id: 'cafe', label: 'Cafe', volume: 0, icon: 'Coffee' },
    { id: 'fire', label: 'Fire', volume: 0, icon: 'Flame' },
  ]);
  const sessionStartRef = useRef(null);
  const sessionElapsedRef = useRef(0);
  const ignoredAlertCountRef = useRef(0);
  const focusStruggleStartRef = useRef(null);
  const focusAlarmIntervalRef = useRef(null);
  const focusAlarmAudioRef = useRef(null);

  const normalizeNote = (note, index) => {
    const safeTitle = (note?.title || `Module ${index + 1}`).toString();
    const safeContent = (note?.content || note?.summary || 'No notes were generated for this module yet.').toString();
    const safeSummary = (note?.summary || `- Revise ${safeTitle}`).toString();
    const rawOptions = Array.isArray(note?.mcq?.options) ? note.mcq.options.filter(Boolean).slice(0, 4) : [];
    const mcqOptions = rawOptions.length === 4
      ? rawOptions
      : [...rawOptions, 'Key concept', 'Supporting detail', 'Example', 'Overview'].slice(0, 4);
    const rawSources = Array.isArray(note?.sources) ? note.sources.filter(Boolean) : [];
    const normalizedSources = rawSources.map((source) => {
      if (typeof source === 'string') {
        return { title: source, url: source };
      }
      return {
        title: (source?.title || source?.url || 'Source').toString(),
        url: (source?.url || '').toString()
      };
    }).filter((source) => source.url);
    const dedupedSources = normalizedSources.filter((source, sourceIndex, list) => (
      list.findIndex((item) => item.url === source.url) === sourceIndex
    ));

    return {
      id: note?.id ?? index,
      title: safeTitle,
      content: safeContent,
      summary: safeSummary,
      eli5: (note?.eli5 || `This module explains ${safeTitle} in simpler words.`).toString(),
      videoSearchTerms: Array.isArray(note?.videoSearchTerms) ? note.videoSearchTerms.filter(Boolean).slice(0, 3) : [],
      sources: dedupedSources,
      mcq: {
        question: note?.mcq?.question || `What is the main idea in ${safeTitle}?`,
        options: mcqOptions,
        correctAnswer: Number.isInteger(note?.mcq?.correctAnswer)
          ? Math.min(Math.max(note.mcq.correctAnswer, 0), mcqOptions.length - 1)
          : 0
      }
    };
  };

  const normalizeNotes = (incomingNotes) => (
    Array.isArray(incomingNotes) ? incomingNotes.map((note, index) => normalizeNote(note, index)) : []
  );

  const generateNotesWithAI = async (content, fileName, mode = '') => {
    const response = await fetch(apiUrl('/api/ai/notes'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, fileName, mode })
    });

    const data = await response.json();
    if (!response.ok || data.error) {
      throw new Error(data.error || 'AI notes request failed');
    }
    return normalizeNotes(data.notes || []);
  };

  const generatePdfNotesWithDocQA = async (file) => {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(apiUrl('/api/ai/pdf-notes'), {
      method: 'POST',
      body: formData
    });

    const data = await response.json();
    if (!response.ok || data.error) {
      throw new Error(data.error || 'PDF notes request failed');
    }
    return normalizeNotes(data.notes || []);
  };

  const generateSyllabusModules = async (syllabus) => {
    const response = await fetch(apiUrl('/api/ai/syllabus-modules'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ syllabus })
    });

    const data = await response.json();
    if (!response.ok || data.error) {
      throw new Error(data.error || 'Syllabus modules request failed');
    }
    return normalizeNotes(data.notes || []);
  };

  const buildLocalFallbackNotes = (content, fileName) => {
    const normalized = content
      .replace(/[\x00-\x1F\x7F-\x9F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const sentences = normalized.split(/(?<=[.!?])\s+/).filter(Boolean);
    const chunks = [];
    let currentChunk = [];
    let currentWords = 0;

    for (const sentence of sentences) {
      const wordCount = sentence.split(/\s+/).length;
      if (currentChunk.length > 0 && currentWords + wordCount > 110) {
        chunks.push(currentChunk.join(' '));
        currentChunk = [sentence];
        currentWords = wordCount;
      } else {
        currentChunk.push(sentence);
        currentWords += wordCount;
      }
    }

    if (currentChunk.length > 0) {
      chunks.push(currentChunk.join(' '));
    }

    const sourceChunks = (chunks.length > 0 ? chunks : [normalized.slice(0, 1200)]).slice(0, 5);

    return sourceChunks.map((chunk, i) => {
      const words = chunk.match(/[A-Za-z]{5,}/g) || [];
      const counts = {};
      words.forEach((word) => {
        const key = word.toLowerCase();
        counts[key] = (counts[key] || 0) + 1;
      });

      const topTerms = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([word]) => word.charAt(0).toUpperCase() + word.slice(1));

      const mainTopic = topTerms[0] || fileName.replace('.pdf', '') || `Module ${i + 1}`;

      return {
        id: i,
        title: `Module ${i + 1}: ${mainTopic}`,
        content: chunk,
        summary: (topTerms.slice(0, 3).map((term) => `- ${term}`).join('\n')) || `- Key ideas from ${fileName}`,
        eli5: `${mainTopic} is one of the big ideas in ${fileName.replace('.pdf', '')}. It means understanding the topic in a simple, step-by-step way.`,
        videoSearchTerms: [`${mainTopic} tutorial`, `${fileName.replace('.pdf', '')} explained`],
        mcq: {
          question: `What is the main idea in Module ${i + 1}?`,
          options: [
            topTerms[0] || 'Main concept',
            topTerms[1] || 'Supporting detail',
            topTerms[2] || 'Example',
            'General overview'
          ],
          correctAnswer: 0
        }
      };
    });
  };

  // Function to parse PDF and extract text
  const parsePDF = async (file) => {
    try {
      console.log('Starting PDF parsing for file:', file.name, 'size:', file.size);

      // Check if file is actually a PDF
      if (!file.type.includes('pdf') && !file.name.toLowerCase().endsWith('.pdf')) {
        throw new Error('File is not a PDF');
      }

      const arrayBuffer = await file.arrayBuffer();
      console.log('ArrayBuffer created, size:', arrayBuffer.byteLength);

      if (arrayBuffer.byteLength === 0) {
        throw new Error('PDF file is empty');
      }

      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      console.log('PDF loaded, numPages:', pdf.numPages);

      if (pdf.numPages === 0) {
        throw new Error('PDF has no pages');
      }

      let text = '';
      const maxPages = Math.min(pdf.numPages, 10); // Limit to first 10 pages for performance

      for (let i = 1; i <= maxPages; i++) {
        console.log(`Processing page ${i}/${maxPages}`);
        try {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          const pageText = content.items.map(item => item.str || '').join(' ').trim();
          if (pageText) {
            text += pageText + '\n';
            console.log(`Page ${i} extracted ${pageText.length} characters, total so far: ${text.length}`);
          } else {
            console.warn(`Page ${i} has no extractable text`);
          }
        } catch (pageError) {
          console.warn(`Error processing page ${i}:`, pageError);
          continue; // Skip problematic pages
        }
      }

      if (text.trim().length === 0) {
        throw new Error('No readable text found in PDF. The PDF may contain only images or be corrupted.');
      }

      console.log('Total extracted text length:', text.length);
      return text;
    } catch (error) {
      console.error('PDF parsing error:', error);
      throw new Error(`Failed to parse PDF: ${error.message}`);
    }
  };

  // Function to generate notes using the backend AI service
  const generateNotesFromContent = async (content, fileName) => {
    let cleanContent = ''; // Declare outside try block for error handling
    try {
      // Clean and limit content - be more aggressive with cleaning
      cleanContent = content
        .replace(/[\x00-\x1F\x7F-\x9F]/g, ' ') // Remove control characters
        .replace(/\s+/g, ' ') // Normalize whitespace
        .trim()
        .substring(0, 6000); // Limit to 6000 chars for better processing

      console.log('Cleaned content preview (first 200 chars):', cleanContent.substring(0, 200));
      console.log('Cleaned content length:', cleanContent.length);

      if (cleanContent.length < 100) {
        throw new Error('Extracted content is too short to generate meaningful learning material. The PDF may contain mostly images or be corrupted.');
      }

      console.log('Sending content to backend AI notes service, length:', cleanContent.length);
      let notesData = [];
      try {
        notesData = await generateNotesWithAI(cleanContent, fileName);
      } catch (aiError) {
        console.warn('Backend AI notes unavailable, using local notes fallback:', aiError);
      }
      if (Array.isArray(notesData) && notesData.length > 0) {
        console.log('AI notes generated successfully, modules:', notesData.length);
        return normalizeNotes(notesData);
      }
      console.warn('AI notes response was empty, trying text extraction fallback');
      const lines = cleanContent.split(/[.!?]\s+/).filter(line => line.trim());
      const modules = [];

      for (let i = 0; i < Math.min(lines.length, 5); i++) {
        const line = lines[i];
        if (line.length > 20) {
          modules.push({
            id: i,
            title: `Module ${i + 1}: ${fileName.replace('.pdf', '')}`,
            content: line.substring(0, 400),
            summary: `Key concepts from ${fileName}`,
            eli5: `This module covers important information from the document`,
            videoSearchTerms: [`${fileName.replace('.pdf', '')} tutorial`, `${fileName.replace('.pdf', '')} explained`],
            mcq: {
              question: `What is covered in Module ${i + 1}?`,
              options: ['Basic concepts', 'Advanced topics', 'Key principles', 'Examples'],
              correctAnswer: 0
            }
          });
        }
      }

      if (modules.length > 0) {
        console.log('Created fallback modules from text:', modules.length);
        return normalizeNotes(modules);
      }

      console.warn('All parsing methods failed, using local fallback notes');
      return normalizeNotes(buildLocalFallbackNotes(cleanContent, fileName));
    } catch (error) {
      console.error('AI notes generation error:', error);
      return normalizeNotes(buildLocalFallbackNotes(cleanContent || content, fileName));
    }
  };

  // Generate Notes
  useEffect(() => {
    const generateNotes = async () => {
      if (syllabusData.uploadedFile && syllabusData.fileType?.includes('pdf')) {
        try {
          setIsProcessingPDF(true);
          console.log('Starting PDF processing...');
          let generatedNotes = [];

          try {
            generatedNotes = await generatePdfNotesWithDocQA(syllabusData.uploadedFile);
            console.log('PDF notes generated with document QA, modules:', generatedNotes.length);
          } catch (docQaError) {
            console.warn('Document QA PDF notes unavailable, falling back to text extraction:', docQaError);
            const text = await parsePDF(syllabusData.uploadedFile);
            console.log('PDF text extracted, length:', text.length, 'sending to AI notes service...');
            generatedNotes = await generateNotesFromContent(text, syllabusData.uploadedFile.name);
          }

          setNotes(normalizeNotes(generatedNotes));
          setCompletedModules([]);
          setCurrentPage(0);
          console.log('Notes generated successfully');
        } catch (error) {
          console.error('PDF processing error:', error);
          // Provide fallback notes with detailed error
          const errorMessage = error.message || 'Unknown error';
          setNotes(normalizeNotes([{
            id: 0,
            title: 'Document Processing Error',
            content: `We encountered an issue processing your PDF file: ${errorMessage}. 

This might be due to:
- The PDF being password-protected or encrypted
- The PDF containing only images/scanned content (OCR required)
- Corrupted or damaged file
- Unsupported PDF format or version
- File being too large (${syllabusData.uploadedFile?.size ? Math.round(syllabusData.uploadedFile.size / 1024 / 1024) + 'MB' : 'unknown size'})

Please try:
- A different PDF file (preferably text-based, not scanned)
- Converting the PDF to text format first
- Using the syllabus input instead (paste text directly)
- Ensuring the PDF is not password-protected

Technical details: ${errorMessage}`,
            summary: 'Processing failed - please try a different approach',
            eli5: 'The PDF file couldn\'t be read properly by our system',
            videoSearchTerms: ['PDF processing', 'document conversion', 'PDF to text'],
            mcq: { question: 'What should you try next?', options: ['Use a different file', 'Convert to text', 'Use syllabus input', 'Check file size'], correctAnswer: 0 }
          }]));
          setCompletedModules([]);
          setCurrentPage(0);
        } finally {
          setIsProcessingPDF(false);
        }
      } else if (syllabusData.syllabus && !syllabusData.uploadedFile) {
        try {
          setIsProcessingPDF(true);
          let generatedNotes = [];
          generatedNotes = await generateNotesWithAI(
            syllabusData.syllabus,
            'Syllabus Topics',
            'webscrape'
          );
          setNotes(normalizeNotes(generatedNotes));
          setCompletedModules([]);
          setCurrentPage(0);
        } catch (error) {
          const topics = syllabusData.syllabus.split(',').map(t => t.trim()).filter(Boolean);
          const generatedNotes = topics.map((topic, i) => ({
            id: i,
            title: `Module ${i + 1}: ${topic}`,
            content: `Detailed documentation for ${topic}. This module explores the critical pathways and logic systems defined in the syllabus.`,
            summary: `Previously, we analyzed the foundational structures of ${topic}.`,
            eli5: `Imagine ${topic} is like a giant lego set. You have different bricks that fit together to build the bigger idea.`,
            videoSearchTerms: [`${topic} tutorial`, `${topic} explained`],
            mcq: { question: `What is ${topic}?`, options: ['Option A', 'Option B', 'Option C', 'Option D'], correctAnswer: 0 }
          }));
          console.warn('Falling back to local syllabus modules:', error.message);
          setNotes(normalizeNotes(generatedNotes));
          setCompletedModules([]);
          setCurrentPage(0);
        } finally {
          setIsProcessingPDF(false);
        }
      }
    };

    if (syllabusData.syllabus || syllabusData.uploadedFile) {
      generateNotes();
    }
  }, [syllabusData]);

  // Main Timers logic
  useEffect(() => {
    const shouldRunTimer = isSessionActive && !isNotesPaused && !fatigueMode;
    let interval;

    if (shouldRunTimer) {
      sessionStartRef.current = Date.now();
      interval = setInterval(() => {
        const elapsedNow = sessionElapsedRef.current + Math.floor((Date.now() - sessionStartRef.current) / 1000);
        setSessionTimer(elapsedNow);
      }, 250);
    } else if (sessionStartRef.current) {
      sessionElapsedRef.current += Math.floor((Date.now() - sessionStartRef.current) / 1000);
      sessionStartRef.current = null;
      setSessionTimer(sessionElapsedRef.current);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isSessionActive, isNotesPaused, fatigueMode]);

  const resetSessionTimer = () => {
    sessionElapsedRef.current = 0;
    sessionStartRef.current = isSessionActive && !isNotesPaused && !fatigueMode ? Date.now() : null;
    setSessionTimer(0);
  };

  const playAlarmTone = () => {
    if (typeof window === 'undefined') return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    if (!focusAlarmAudioRef.current) {
      focusAlarmAudioRef.current = new AudioContextClass();
    }

    const context = focusAlarmAudioRef.current;
    if (context.state === 'suspended') {
      context.resume().catch(() => {});
    }

    const oscillator = context.createOscillator();
    const gainNode = context.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(880, context.currentTime);
    gainNode.gain.setValueAtTime(0.0001, context.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.06, context.currentTime + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.35);
    oscillator.connect(gainNode);
    gainNode.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.36);
  };

  const startFocusAlarm = () => {
    if (focusAlarmIntervalRef.current) return;
    playAlarmTone();
    focusAlarmIntervalRef.current = setInterval(playAlarmTone, 1200);
  };

  const stopFocusAlarm = () => {
    if (focusAlarmIntervalRef.current) {
      clearInterval(focusAlarmIntervalRef.current);
      focusAlarmIntervalRef.current = null;
    }
  };

  const generateMathProblem = () => {
    const a = Math.floor(Math.random() * 20) + 10;
    const b = Math.floor(Math.random() * 20) + 10;
    setMathProblem({ q: `${a} + ${b} = ?`, a: (a + b).toString() });
  };

  const triggerFocusRecoveryAlarm = () => {
    setIsNotesPaused(true);
    setFatigueMode('rest');
    setRestTimer(0);
    setIsAlarmActive(true);
    generateMathProblem();
    startFocusAlarm();
    focusStruggleStartRef.current = Date.now();
  };

  const dismissRecoveryAlarm = () => {
    stopFocusAlarm();
    setIsAlarmActive(false);
    setRestTimer(600);
    setFatigueMode(null);
    setIsNotesPaused(false);
    focusStruggleStartRef.current = Date.now();
  };

  useEffect(() => {
    let interval;
    if (fatigueMode === 'rest' && restTimer > 0) interval = setInterval(() => setRestTimer(prev => prev - 1), 1000);
    else if (fatigueMode === 'rest' && restTimer === 0 && !isAlarmActive) {
      setIsAlarmActive(true);
      generateMathProblem();
      startFocusAlarm();
    }
    return () => clearInterval(interval);
  }, [fatigueMode, restTimer, isAlarmActive]);

  useEffect(() => {
    const targets = adaptiveActions?.targetVolumes;
    if (!targets) return;
    setAmbientSounds((prev) => prev.map((sound) => (
      targets[sound.id] === undefined ? sound : { ...sound, volume: targets[sound.id] }
    )));
    if (adaptiveActions.musicLabel) {
      setCurrentTrack((prev) => ({
        ...prev,
        title: adaptiveActions.musicLabel,
        artist: 'Aura Adaptive Audio',
        isPlaying: adaptiveActions.music !== 'neutral'
      }));
    }
  }, [adaptiveActions]);

  const requestConfusionHelp = async (note = notes[currentPage]) => {
    if (!note || isFetchingVideo) return null;
    setFatigueMode('confuse');
    setIsFetchingVideo(true);
    try {
      const response = await fetch(apiUrl('/api/confusion-help'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          concept: note.title,
          context: `${note.title}\n${note.content}\n${note.summary || ''}`
        })
      });
      const data = await response.json();
      const primaryVideo = data.videos?.[0]?.videoId || null;
      setConfusionHelp(data);
      setConfusionVideoId(primaryVideo);
      return data;
    } catch (error) {
      console.error('Failed to fetch confusion help:', error);
      setConfusionHelp({
        concept: note.title,
        explanation: note.eli5 || 'Let us go one step simpler and revisit the core idea.',
        videos: [],
        searchTerms: note.videoSearchTerms || []
      });
      setConfusionVideoId(null);
      return null;
    } finally {
      setIsFetchingVideo(false);
    }
  };

  const fetchMoreHelpForModule = async (note = notes[currentPage]) => {
    if (!note || isFetchingVideo) return null;
    setIsFetchingVideo(true);
    try {
      const response = await fetch(apiUrl('/api/ai/module-help'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: note.title,
          context: `${note.title}\n${note.content}\n${note.summary || ''}`
        })
      });
      const data = await response.json();
      if (!response.ok || data.error || !data.note) {
        throw new Error(data.error || 'Module help request failed');
      }

      const normalizedNote = normalizeNote(data.note, currentPage);
      setNotes(prev => prev.map((item, index) => (
        index === currentPage
          ? {
              ...item,
              ...normalizedNote,
              sources: [...(item.sources || []), ...(normalizedNote.sources || [])].filter((source, sourceIndex, list) => (
                source?.url && list.findIndex((entry) => entry?.url === source.url) === sourceIndex
              ))
            }
          : item
      )));
      return normalizedNote;
    } catch (error) {
      console.error('Failed to fetch more help for module:', error);
      return null;
    } finally {
      setIsFetchingVideo(false);
    }
  };

  const applyEmotionResult = (result) => {
    const resolvedEmotion = result?.study_state || result?.emotion || 'Focused';
    const normalizedState = resolvedEmotion.toLowerCase();
    setCurrentEmotion(resolvedEmotion);
    setCurrentState(
      normalizedState === 'focused'
        ? 'concentrating'
        : normalizedState === 'confused'
          ? 'confusing'
          : normalizedState === 'tired'
            ? 'tired'
            : 'distracted'
    );
    setDetectionMeta({
      lowLight: Boolean(result?.low_light),
      multipleFaces: Boolean(result?.multiple_faces),
      faceCount: Number(result?.face_count || 0)
    });
    if (result?.adaptive) {
      setAdaptiveActions(result.adaptive);
    }
    if (resolvedEmotion === 'Distracted') {
      ignoredAlertCountRef.current += 1;
    } else {
      ignoredAlertCountRef.current = 0;
    }
  };

  useEffect(() => {
    const hasStudyMaterial = Boolean(syllabusData.syllabus || syllabusData.uploadedFile) && notes.length > 0;
    const isStruggling = currentState === 'tired' || currentState === 'distracted';

    if (!hasStudyMaterial || fatigueMode === 'confuse') {
      focusStruggleStartRef.current = null;
      return;
    }

    if (isAlarmActive) {
      return;
    }

    if (!isStruggling) {
      focusStruggleStartRef.current = null;
      return;
    }

    if (!focusStruggleStartRef.current) {
      focusStruggleStartRef.current = Date.now();
      return;
    }

    const elapsed = Date.now() - focusStruggleStartRef.current;
    if (elapsed >= 180000) {
      triggerFocusRecoveryAlarm();
    }
  }, [currentState, notes, syllabusData, fatigueMode, isAlarmActive]);

  useEffect(() => {
    if (isAlarmActive) {
      startFocusAlarm();
    } else {
      stopFocusAlarm();
    }

    return () => stopFocusAlarm();
  }, [isAlarmActive]);

  const handleConfusion = async () => {
    await requestConfusionHelp();
  };

  const fetchEmotionVideo = async (emotion) => {
    if (!emotion || emotion === 'Neutral') {
      setEmotionVideoId(null);
      return;
    }
    setIsFetchingVideo(true);
    try {
      const response = await fetch(apiUrl('/api/find-video'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          concept: `study music for ${emotion.toLowerCase()} focus`,
          ytApiKey: import.meta.env.VITE_YOUTUBE_API_KEY,
        })
      });
      const data = await response.json();
      if (data.videoId) {
        setEmotionVideoId(data.videoId);
      } else {
        setEmotionVideoId(null);
      }
    } catch (error) {
      console.error('Failed to fetch emotion music video:', error);
      setEmotionVideoId(null);
    } finally {
      setIsFetchingVideo(false);
    }
  };

  useEffect(() => {
    if (currentEmotion && currentEmotion !== 'Neutral' && !fatigueMode) {
      fetchEmotionVideo(currentEmotion);
    }
  }, [currentEmotion, fatigueMode]);

  useEffect(() => {
    let confusionTimeout;
    if (currentState === 'confusing' && !fatigueMode) {
      // Trigger confusion after 3 seconds of sustained confusion
      confusionTimeout = setTimeout(() => {
        handleConfusion();
      }, 3000);
    }
    return () => clearTimeout(confusionTimeout);
  }, [currentState, fatigueMode, notes, currentPage]);

  const updateVolume = (id, vol) => setAmbientSounds(prev => prev.map(s => s.id === id ? { ...s, volume: vol } : s));

  // Task Management Functions
  const addTask = (title, priority = 'medium', dueDate = 'Today') => {
    const newTask = {
      id: Date.now(),
      title,
      completed: false,
      priority,
      dueDate
    };
    setTasks(prev => [...prev, newTask]);
    return newTask;
  };

  const toggleTask = (taskId) => {
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, completed: !t.completed } : t));
  };

  const deleteTask = (taskId) => {
    setTasks(prev => prev.filter(t => t.id !== taskId));
  };

  // Calendar Event Functions
  const addCalendarEvent = (title, date, time) => {
    const newEvent = {
      id: Date.now(),
      title,
      date,
      time
    };
    setCalendarEvents(prev => [...prev, newEvent]);
    return newEvent;
  };

  const deleteCalendarEvent = (eventId) => {
    setCalendarEvents(prev => prev.filter(e => e.id !== eventId));
  };

  const toggleModuleComplete = (id) => {
    setCompletedModules(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]);
  };

  const value = {
    currentState, setCurrentState,
    sessionTimer, setSessionTimer,
    resetSessionTimer,
    isSessionActive, setIsSessionActive,
    intervention, setIntervention,
    syllabusData, setSyllabusData,
    sessionId, setSessionId,
    ambientSounds, updateVolume,
    notes, currentPage, setCurrentPage,
    isNotesPaused, setIsNotesPaused,
    fatigueMode, setFatigueMode,
    restTimer, setRestTimer,
    isAlarmActive, setIsAlarmActive,
    mathProblem, scratchpad, setScratchpad,
    connectedService, setConnectedService,
    currentTrack, setCurrentTrack,
    chatMessages, setChatMessages,
    calendarEvents, completedModules, toggleModuleComplete,
    addCalendarEvent, deleteCalendarEvent,
    tasks, addTask, toggleTask, deleteTask,
    isProcessingPDF, confusionVideoId, setConfusionVideoId,
    emotionVideoId, setEmotionVideoId,
    currentEmotion, setCurrentEmotion,
    isFetchingVideo, handleConfusion,
    adaptiveActions, setAdaptiveActions,
    confusionHelp, setConfusionHelp,
    detectionMeta, setDetectionMeta,
    applyEmotionResult, requestConfusionHelp, fetchMoreHelpForModule, dismissRecoveryAlarm
  };

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
};



