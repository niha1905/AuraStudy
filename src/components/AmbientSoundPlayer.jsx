import React, { useEffect, useRef } from 'react';
import { useStudy } from '../context/StudyContext';

const AmbientSoundPlayer = () => {
  const { ambientSounds } = useStudy();
  
  // Create refs for each audio element
  const audioRefs = {
    rain: useRef(new Audio('https://www.soundjay.com/nature/rain-01.mp3')),
    waves: useRef(new Audio('https://www.soundjay.com/nature/ocean-waves-1.mp3')),
    cafe: useRef(new Audio('https://www.soundjay.com/misc/sounds/coffee-shop-1.mp3')),
    fire: useRef(new Audio('https://www.soundjay.com/nature/fire-1.mp3')),
  };

  useEffect(() => {
    // Initialize loops and play
    Object.keys(audioRefs).forEach(key => {
      const audio = audioRefs[key].current;
      audio.loop = true;
      audio.volume = 0;
      
      // We need a user interaction to play, but usually the first interaction (Setup) triggers this.
      // If it fails, it's fine, it will play once the user adjusts the slider.
      audio.play().catch(() => {}); 
    });

    return () => {
      // Cleanup
      Object.values(audioRefs).forEach(ref => {
        ref.current.pause();
        ref.current.src = '';
      });
    };
  }, []);

  useEffect(() => {
    // Sync volumes
    ambientSounds.forEach(sound => {
      if (audioRefs[sound.id]) {
        audioRefs[sound.id].current.volume = sound.volume / 100;
        
        // If volume > 0 and paused, try to play
        if (sound.volume > 0 && audioRefs[sound.id].current.paused) {
          audioRefs[sound.id].current.play().catch(() => {});
        }
      }
    });
  }, [ambientSounds]);

  return null; // Side-effect only component
};

export default AmbientSoundPlayer;
