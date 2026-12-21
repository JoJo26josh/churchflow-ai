import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { LiveDashboard } from './components/LiveDashboard';
import { ProjectorOutput } from './components/ProjectorOutput';

// Single-operator, login-free architecture using HashRouter so both
// web/PWA hosting and Electron file:// bundles route /#/output cleanly.
export const App: React.FC = () => {
  return (
    <HashRouter>
      <ToastProvider>
        <Routes>
          <Route path="/" element={<LiveDashboard />} />
          <Route path="/output" element={<ProjectorOutput />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ToastProvider>
    </HashRouter>
  );
};

export default App;
