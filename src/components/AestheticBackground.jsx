import React from 'react';
import YouTube from 'react-youtube';

const AestheticBackground = ({ videoId = 'jfKfPfyJRdk' }) => {
  const opts = {
    height: '100%',
    width: '100%',
    playerVars: {
      autoplay: 1,
      controls: 0,
      disablekb: 1,
      loop: 1,
      modestbranding: 1,
      playlist: videoId, // Required for looping
      playsinline: 1,
      mute: 1, // Fix for autoplay blocking in most browsers
    },
  };

  const onReady = (event) => {
    // Make sure it plays immediately
    event.target.playVideo();
  };

  return (
    <div className="background-wrapper" style={{ position: 'absolute', inset: 0, zIndex: -1 }}>
      <YouTube
        videoId={videoId}
        opts={opts}
        onReady={onReady}
        className="background-iframe"
        iframeClassName="background-iframe"
      />
      <div className="background-overlay" style={{ position: 'absolute', inset: 0, zIndex: 1, background: 'linear-gradient(to right, rgba(0,0,0,0.4) 0%, rgba(0,0,0,0) 100%)', pointerEvents: 'none' }}></div>
    </div>
  );
};

export default AestheticBackground;
