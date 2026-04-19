import React, { useState } from 'react';
import MainLayout from './components/MainLayout';
import SetupModal from './components/SetupModal';
import Dashboard from './components/Dashboard';

function App() {
  const [isSetupComplete, setIsSetupComplete] = useState(false);
  const [studyPlan, setStudyPlan] = useState(null);
  
  // App state for the UI wrapper
  const [bgIndex, setBgIndex] = useState(0);
  const [activeOverlay, setActiveOverlay] = useState(null);

  const handleSetupComplete = (planData) => {
    setStudyPlan(planData);
    setIsSetupComplete(true);
    // After setup, show timer by default
    setActiveOverlay('timer');
  };

  return (
    <MainLayout 
      bgIndex={bgIndex} setBgIndex={setBgIndex}
      activeOverlay={activeOverlay} setActiveOverlay={setActiveOverlay}
    >
      {!isSetupComplete ? (
        <SetupModal onComplete={handleSetupComplete} />
      ) : (
        <Dashboard 
          studyPlan={studyPlan} 
          activeOverlay={activeOverlay} 
          setActiveOverlay={setActiveOverlay} 
        />
      )}
    </MainLayout>
  );
}

export default App;
