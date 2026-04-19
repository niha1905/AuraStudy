import React from 'react';
import AestheticBackground from './AestheticBackground';
import AmbientSoundPlayer from './AmbientSoundPlayer';
import AuraChatbot from './AuraChatbot';
import { useStudy } from '../context/StudyContext';
import { 
  Sparkles, Globe, Music, Calendar, Clock, CheckSquare, 
  FileText, PlayCircle, CloudRain, Waves, Coffee, Flame,
  Save, Trash2, Heart, Share2, Volume2, Music2, Apple, Play,
  MessageCircle, Wand2
} from 'lucide-react';

const ICON_MAP = {
  CloudRain: CloudRain,
  Waves: Waves,
  Coffee: Coffee,
  Flame: Flame,
};

const BACKGROUNDS = [
  { id: 'jfKfPfyJRdk', title: 'Lofi Girl', img: 'https://img.youtube.com/vi/jfKfPfyJRdk/maxresdefault.jpg' },
  { id: '5qap5aO4i9A', title: 'Lofi Radio', img: 'https://img.youtube.com/vi/5qap5aO4i9A/maxresdefault.jpg' },
  { id: 'kgx4WGK0oNU', title: 'Jazz Cafe', img: 'https://img.youtube.com/vi/kgx4WGK0oNU/maxresdefault.jpg' },
  { id: 'CHFif_y2TyM', title: 'Cozy Room', img: 'https://img.youtube.com/vi/CHFif_y2TyM/maxresdefault.jpg' },
  { id: '7mS91bVf-8M', title: 'Nature Stream', img: 'https://img.youtube.com/vi/7mS91bVf-8M/maxresdefault.jpg' },
  { id: 'glD6S-gZAn0', title: 'Anime Rain', img: 'https://img.youtube.com/vi/glD6S-gZAn0/maxresdefault.jpg' },
  { id: 'XWq8Wp6j-S4', title: 'Studio Ghibli', img: 'https://img.youtube.com/vi/XWq8Wp6j-S4/maxresdefault.jpg' },
  { id: 'p60rN9JEapg', title: 'Mountain Coffee', img: 'https://img.youtube.com/vi/p60rN9JEapg/maxresdefault.jpg' },
];

const MainLayout = ({ children, bgIndex, setBgIndex, activeOverlay, setActiveOverlay }) => {
  const { 
    currentState, ambientSounds, updateVolume, calendarEvents, scratchpad, setScratchpad, 
    connectedService, setConnectedService, currentTrack, setCurrentTrack, tasks, 
    addTask, toggleTask, deleteTask, addCalendarEvent, deleteCalendarEvent, adaptiveActions
  } = useStudy();

  const [newTaskInput, setNewTaskInput] = React.useState('');
  const [newEventInput, setNewEventInput] = React.useState('');
  const [newEventDate, setNewEventDate] = React.useState('Today');
  const [newEventTime, setNewEventTime] = React.useState('10:00 AM');

  // Adaptive Environment Logic
  React.useEffect(() => {
    if (adaptiveActions?.targetVolumes) {
      Object.entries(adaptiveActions.targetVolumes).forEach(([id, volume]) => {
        updateVolume(id, volume);
      });
      return;
    }

    if (currentState === 'concentrating') {
      // Focused -> play lofi/rain
      updateVolume('rain', 50);
      updateVolume('waves', 0);
      updateVolume('cafe', 20);
      setBgIndex(0); // Lofi Girl
    } else if (currentState === 'tired') {
      // Tired -> calm ambience
      updateVolume('rain', 10);
      updateVolume('waves', 60);
      updateVolume('cafe', 0);
      setBgIndex(4); // Nature Stream
    } else if (currentState === 'distracted' || currentState === 'confusing') {
      // Distracted -> reduce noise
      updateVolume('rain', 0);
      updateVolume('waves', 0);
      updateVolume('cafe', 0);
      updateVolume('fire', 0);
      // We keep background same to avoid jarring, but maybe alert user mentally
    }
  }, [adaptiveActions, currentState]);

  const toggleOverlay = (name) => {
    setActiveOverlay(prev => prev === name ? null : name);
  };

  const handleConnect = (service) => {
    setConnectedService(service);
    setCurrentTrack(prev => ({ ...prev, isPlaying: true }));
  };

  return (
    <div className="app-container">
      <AmbientSoundPlayer />
      <AestheticBackground videoId={BACKGROUNDS[bgIndex]?.id || 'jfKfPfyJRdk'} />
      
      {/* Left Sidebar */}
      <div className="sidebar">
        <div style={{ paddingBottom: '2.5rem' }}>
          <Sparkles color="#8b5cf6" size={32} />
        </div>
        <div className={`sidebar-icon ${activeOverlay === 'spaces' ? 'active' : ''}`} onClick={() => toggleOverlay('spaces')}>
          <Globe className="icon-svg" size={24} />
          <span>Spaces</span>
        </div>
        <div className={`sidebar-icon ${activeOverlay === 'sounds' ? 'active' : ''}`} onClick={() => toggleOverlay('sounds')}>
          <Music className="icon-svg" size={24} />
          <span>Sounds</span>
        </div>
        <div className={`sidebar-icon ${activeOverlay === 'calendar' ? 'active' : ''}`} onClick={() => toggleOverlay('calendar')}>
          <Calendar className="icon-svg" size={24} />
          <span>Cal</span>
        </div>
        <div className={`sidebar-icon ${activeOverlay === 'timer' ? 'active' : ''}`} onClick={() => toggleOverlay('timer')}>
          <Clock className="icon-svg" size={24} />
          <span>Timer</span>
        </div>
        <div className={`sidebar-icon ${activeOverlay === 'tasks' ? 'active' : ''}`} onClick={() => toggleOverlay('tasks')}>
          <CheckSquare className="icon-svg" size={24} />
          <span>Tasks</span>
        </div>
        <div className={`sidebar-icon ${activeOverlay === 'notes' ? 'active' : ''}`} onClick={() => toggleOverlay('notes')}>
          <FileText className="icon-svg" size={24} />
          <span>Notes</span>
        </div>
        <div className={`sidebar-icon ${activeOverlay === 'media' ? 'active' : ''}`} onClick={() => toggleOverlay('media')}>
          <PlayCircle className="icon-svg" size={24} />
          <span>Media</span>
        </div>
        <div className={`sidebar-icon ${activeOverlay === 'chat' ? 'active' : ''}`} onClick={() => toggleOverlay('chat')}>
          <MessageCircle className="icon-svg" size={24} />
          <span>ELI5</span>
        </div>
      </div>
      
      {/* Floating Spaces Menu */}
      {activeOverlay === 'spaces' && (
        <div className="floating-widget animate-fade-in" style={{ left: '95px', top: '20px', width: '360px' }}>
          <div className="widget-header">
            <span>Spaces</span>
            <button className="close-btn" onClick={() => setActiveOverlay(null)}>✕</button>
          </div>
          <div className="widget-content">
            <input type="text" className="glass-input" style={{ marginTop: 0 }} placeholder="Search space..." />
            <div className="spaces-grid">
              {BACKGROUNDS.map((bg, i) => (
                <div key={bg.id} className={`space-card ${bgIndex === i ? 'active' : ''}`} onClick={() => setBgIndex(i)}>
                  <img src={bg.img} alt={bg.title} />
                  <div className="space-card-label">{bg.title}</div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: '1.5rem', padding: '1rem', background: 'rgba(0,0,0,0.3)', borderRadius: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{BACKGROUNDS[bgIndex].title}</div>
                  <div style={{ display: 'flex', gap: '8px' }}><Share2 size={16} color="var(--text-muted)" /><Heart size={16} color="var(--text-muted)" /></div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><Volume2 size={16} /><input type="range" className="vol-slider" style={{ flex: 1, accentColor: '#fff' }} /></div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Calendar Menu */}
      {activeOverlay === 'calendar' && (
        <div className="floating-widget animate-fade-in" style={{ left: '95px', top: '200px', width: '320px' }}>
          <div className="widget-header">
            <span>Calendar</span>
            <button className="close-btn" onClick={() => setActiveOverlay(null)}>✕</button>
          </div>
          <div className="widget-content">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1rem' }}>
              {calendarEvents.map(event => (
                <div key={event.id} style={{ padding: '0.8rem', background: 'rgba(255,255,255,0.05)', borderRadius: '8px', borderLeft: '3px solid var(--accent-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{event.title}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{event.date} • {event.time}</div>
                  </div>
                  <button 
                    onClick={() => deleteCalendarEvent(event.id)}
                    style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '1rem', padding: 0 }}>✕</button>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <input 
                type="text" 
                className="glass-input" 
                placeholder="Event title..." 
                value={newEventInput}
                onChange={(e) => setNewEventInput(e.target.value)}
                style={{ margin: 0, padding: '0.6rem', fontSize: '0.85rem' }}
              />
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input 
                  type="text" 
                  className="glass-input" 
                  placeholder="Date (e.g. Today, Tomorrow)..." 
                  value={newEventDate}
                  onChange={(e) => setNewEventDate(e.target.value)}
                  style={{ margin: 0, padding: '0.6rem', fontSize: '0.85rem', flex: 1 }}
                />
                <input 
                  type="text" 
                  className="glass-input" 
                  placeholder="Time..." 
                  value={newEventTime}
                  onChange={(e) => setNewEventTime(e.target.value)}
                  style={{ margin: 0, padding: '0.6rem', fontSize: '0.85rem', flex: 1 }}
                />
              </div>
              <button 
                className="glass-button"
                onClick={() => {
                  if (newEventInput.trim()) {
                    addCalendarEvent(newEventInput.trim(), newEventDate, newEventTime);
                    setNewEventInput('');
                    setNewEventDate('Today');
                    setNewEventTime('10:00 AM');
                  }
                }}
                style={{ fontSize: '0.8rem', marginTop: '0.5rem' }}>+ Add Event</button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Tasks Menu */}
      {activeOverlay === 'tasks' && (
        <div className="floating-widget animate-fade-in" style={{ left: '95px', top: '400px', width: '320px' }}>
          <div className="widget-header">
            <span>Tasks</span>
            <button className="close-btn" onClick={() => setActiveOverlay(null)}>✕</button>
          </div>
          <div className="widget-content">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', marginBottom: '1rem', maxHeight: '300px', overflowY: 'auto' }}>
              {tasks.map(task => (
                <div key={task.id} style={{ padding: '0.8rem', background: 'rgba(255,255,255,0.05)', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.5rem', borderLeft: `3px solid ${task.priority === 'high' ? '#ef4444' : task.priority === 'medium' ? '#f59e0b' : '#10b981'}` }}>
                  <input 
                    type="checkbox" 
                    checked={task.completed} 
                    onChange={() => toggleTask(task.id)}
                    style={{ cursor: 'pointer', width: '18px', height: '18px', accentColor: '#8b5cf6' }} 
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', textDecoration: task.completed ? 'line-through' : 'none', color: task.completed ? 'var(--text-muted)' : 'white' }}>{task.title}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{task.dueDate} • {task.priority}</div>
                  </div>
                  <button 
                    onClick={() => deleteTask(task.id)}
                    style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '1.2rem', padding: '2px' }}>✕</button>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input 
                type="text" 
                className="glass-input" 
                placeholder="New task..." 
                value={newTaskInput}
                onChange={(e) => setNewTaskInput(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && newTaskInput.trim()) {
                    addTask(newTaskInput.trim(), 'medium', 'Today');
                    setNewTaskInput('');
                  }
                }}
                style={{ margin: 0, padding: '0.6rem', fontSize: '0.85rem', flex: 1 }}
              />
              <button 
                className="glass-button" 
                onClick={() => {
                  if (newTaskInput.trim()) {
                   addTask(newTaskInput.trim(), 'medium', 'Today');
                    setNewTaskInput('');
                  }
                }}
                style={{ padding: '0.6rem 1rem', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>Add</button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Notes (Scratchpad) Menu */}
      {activeOverlay === 'notes' && (
        <div className="floating-widget animate-fade-in" style={{ left: '95px', top: '300px', width: '350px' }}>
          <div className="widget-header">
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><FileText size={16}/> Scratchpad</span>
            <div style={{ display: 'flex', gap: '10px' }}>
              <Save size={16} className="icon-svg" style={{ cursor: 'pointer' }} />
              <button className="close-btn" onClick={() => setActiveOverlay(null)}>✕</button>
            </div>
          </div>
          <div className="widget-content" style={{ padding: 0 }}>
            <textarea 
              className="glass-input" 
              placeholder="Jot down quick thoughts..." 
              style={{ border: 'none', height: '250px', resize: 'none', background: 'transparent', margin: 0, padding: '1rem' }}
              value={scratchpad}
              onChange={(e) => setScratchpad(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Floating Chat Overlay */}
      {activeOverlay === 'chat' && (
        <div className="floating-widget animate-fade-in" style={{ left: '95px', top: '50px', width: '380px', height: '80vh', display: 'flex', flexDirection: 'column' }}>
          <div className="widget-header">
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
               <Wand2 size={18} color="var(--accent-color)" /> Aura ELI5 Chat
            </span>
            <button className="close-btn" onClick={() => setActiveOverlay(null)}>✕</button>
          </div>
          <div className="widget-content" style={{ flex: 1, padding: 0 }}>
             <AuraChatbot />
          </div>
        </div>
      )}

      {/* Floating Music Hub */}
      {activeOverlay === 'media' && (
        <div className="floating-widget animate-fade-in" style={{ left: '95px', bottom: '30px', width: '340px' }}>
          <div className="widget-header"><span>Media Hub</span><button className="close-btn" onClick={() => setActiveOverlay(null)}>✕</button></div>
          <div className="widget-content">
            {!connectedService ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <button className="glass-button" style={{ background: '#1DB954', border: 'none', justifyContent: 'flex-start' }} onClick={() => handleConnect('spotify')}><div style={{ background: 'white', borderRadius: '50%', padding: '4px', marginRight: '8px' }}><Play size={14} color="#1DB954" fill="#1DB954" /></div>Connect Spotify</button>
                <button className="glass-button" style={{ background: '#fa243c', border: 'none', justifyContent: 'flex-start' }} onClick={() => handleConnect('apple')}><Apple size={20} style={{ marginRight: '8px' }} />Apple Music</button>
                <button className="glass-button" style={{ background: '#00A8E1', border: 'none', justifyContent: 'flex-start' }} onClick={() => handleConnect('amazon')}><Music2 size={20} style={{ marginRight: '8px' }} />Amazon Music</button>
              </div>
            ) : (
              <div className="animate-fade-in">
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1.5rem' }}>
                  <img src={currentTrack.albumArt} alt="Album Art" style={{ width: '80px', height: '80px', borderRadius: '12px', boxShadow: '0 8px 16px rgba(0,0,0,0.3)' }} />
                  <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: '1rem' }}>{currentTrack.title}</div><div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{currentTrack.artist}</div><div style={{ marginTop: '8px', padding: '2px 8px', background: 'rgba(255,255,255,0.1)', borderRadius: '20px', fontSize: '0.7rem', display: 'inline-block' }}>Linked to {connectedService}</div></div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div style={{ display: 'flex', gap: '1rem' }}><RotateCcw size={18} /><PlayCircle size={32} fill="white" /><RotateCcw size={18} style={{ transform: 'scaleX(-1)' }} /></div><div style={{ display: 'flex', gap: '8px' }}><Heart size={18} /><Volume2 size={18} /></div></div>
                <button className="glass-button" style={{ width: '100%', marginTop: '1.5rem', fontSize: '0.75rem', opacity: 0.5 }} onClick={() => setConnectedService(null)}>Disconnect Service</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Sounds Menu */}
      {activeOverlay === 'sounds' && (
        <div className="floating-widget animate-fade-in" style={{ left: '95px', top: '100px', width: '320px' }}>
          <div className="widget-header"><span>Sounds</span><button className="close-btn" onClick={() => setActiveOverlay(null)}>✕</button></div>
          <div className="widget-content" style={{ display: 'flex', flexDirection: 'column', gap: '1.3rem' }}>
            {ambientSounds.map((sound) => {
              const Icon = ICON_MAP[sound.icon];
              return (
                <div key={sound.id} style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ width: 40, height: 40, borderRadius: '8px', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon size={18} color={sound.volume > 0 ? '#8b5cf6' : 'white'} /></div>
                  <div style={{ flex: 1 }}><div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '0.8rem' }}><span>{sound.label}</span></div><input type="range" min="0" max="100" value={sound.volume} onChange={(e) => updateVolume(sound.id, parseInt(e.target.value))} style={{ width: '100%', accentColor: '#8b5cf6' }} /></div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main style={{ flex: 1, position: 'relative', overflow: 'hidden', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>{children}</main>

      <style>{`
        .close-btn { background:none; border:none; color:white; cursor:pointer; font-weight: 600; font-size: 1.1rem; }
        .sidebar-icon.active .icon-svg { color: var(--accent-color); stroke: var(--accent-color); }
        .vol-slider { height: 4px; -webkit-appearance: none; background: rgba(255,255,255,0.2); border-radius: 2px; }
        .vol-slider::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 12px; background: #fff; border-radius: 50%; cursor: pointer; }
      `}</style>
    </div>
  );
};

export default MainLayout;
