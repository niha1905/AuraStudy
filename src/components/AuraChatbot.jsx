import React, { useState, useRef, useEffect } from 'react';
import { useStudy } from '../context/StudyContext';
import { apiUrl } from '../lib/api';
import { Send, User, Sparkles, Wand2, Loader2 } from 'lucide-react';

const AuraChatbot = () => {
  const { chatMessages, setChatMessages, notes, currentPage } = useStudy();
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const chatEndRef = useRef(null);

  const generateAIContent = async ({ question, context = '', mode = 'chat' }) => {
    try {
      const response = await fetch(apiUrl('/api/ai/respond'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, context, mode })
      });
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || 'AI request failed');
      }
      return data.text;
    } catch (error) {
      console.error('AI request failed:', error);
      throw error;
    }
  };

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages]);

  const generateResponse = async (userInput, context = '') => {
    try {
      const responseText = await generateAIContent({ question: userInput, context, mode: 'chat' });
      return responseText;
    } catch (error) {
      console.error('AI service error:', error);
      return "I'm sorry, I encountered an error while processing your request. Please try again.";
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMsg = { role: 'user', content: input };
    setChatMessages(prev => [...prev, userMsg]);
    const currentInput = input;
    setInput('');
    setIsLoading(true);

    // Get context from notes
    const allNotes = Object.values(notes).map(note => `${note.title}: ${note.content}`).join('\n');
    const response = await generateResponse(currentInput, allNotes);

    const auraMsg = { role: 'aura', content: response };
    setChatMessages(prev => [...prev, auraMsg]);
    setIsLoading(false);
  };

  const explainELI5 = async () => {
    const currentNote = notes[currentPage];
    if (!currentNote) return;

    const userMsg = { role: 'user', content: `Explain "${currentNote.title}" like I'm 5!` };
    setChatMessages(prev => [...prev, userMsg]);
    const cachedEli5 = (currentNote.eli5 || '').trim();

    if (cachedEli5) {
      setChatMessages(prev => [...prev, { role: 'aura', content: cachedEli5 }]);
      return;
    }

    setIsLoading(true);

    try {
        const eli5Content = await generateAIContent({
          question: `Explain "${currentNote.title}" like I'm 5.`,
          context: `${currentNote.title}\n${currentNote.summary || ''}\n${currentNote.content || ''}`,
          mode: 'eli5'
        });
        const auraMsg = { role: 'aura', content: eli5Content };
        setChatMessages(prev => [...prev, auraMsg]);
    } catch (error) {
        setChatMessages(prev => [...prev, { role: 'aura', content: "Sorry, I couldn't generate that explanation right now." }]);
    }
    setIsLoading(false);
  };

  return (
    <div className="glass-panel animate-fade-in" style={{ 
      display: 'flex', flexDirection: 'column', height: '100%', 
      background: 'rgba(15, 23, 42, 0.4)', border: '1px solid rgba(139, 92, 246, 0.2)' 
    }}>
      {/* ELI5 Shortcut */}
      <div style={{ padding: '0.8rem', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'center' }}>
        <button onClick={explainELI5} className="glass-button primary" style={{ fontSize: '0.75rem', padding: '6px 12px', borderRadius: '20px' }}>
          <Wand2 size={14} style={{ marginRight: '6px' }} /> ELI5 This Topic
        </button>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {chatMessages.map((msg, i) => (
          <div key={i} style={{ 
            alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
            maxWidth: '85%',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px'
          }}>
            <div style={{ 
              background: msg.role === 'user' ? 'rgba(139, 92, 246, 0.4)' : 'rgba(255,255,255,0.05)',
              padding: '0.8rem 1rem',
              borderRadius: msg.role === 'user' ? '18px 2px 18px 18px' : '2px 18px 18px 18px',
              fontSize: '0.85rem',
              lineHeight: 1.4,
              border: msg.role === 'user' ? '1px solid rgba(139, 92, 246, 0.3)' : '1px solid rgba(255,255,255,0.05)'
            }}>
              {msg.content}
            </div>
            <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textAlign: msg.role === 'user' ? 'right' : 'left', display: 'flex', alignItems: 'center', gap: '4px', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
               {msg.role === 'aura' ? <Sparkles size={10} color="#8b5cf6" /> : <User size={10} />}
               {msg.role === 'aura' ? 'AURA AI' : 'YOU'}
            </div>
          </div>
        ))}
        <div ref={chatEndRef} />
      </div>

      {/* Input Area */}
      <form onSubmit={handleSend} style={{ padding: '1rem', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', gap: '10px' }}>
        <input 
          type="text" 
          className="glass-input" 
          placeholder="Ask Aura anything..." 
          style={{ margin: 0, fontSize: '0.85rem' }}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isLoading}
        />
        <button type="submit" className="glass-button primary" style={{ padding: '0 12px', borderRadius: '8px' }} disabled={isLoading}>
          {isLoading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
        </button>
      </form>
    </div>
  );
};

export default AuraChatbot;
