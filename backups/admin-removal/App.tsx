import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { SymptomAnalysisPage } from './pages/SymptomAnalysisPage';
import { AnalysisResultPage } from './pages/AnalysisResultPage';
import { AIChatbotPage } from './pages/AIChatbotPage';
import { ReportUploadPage } from './pages/ReportUploadPage';
import { HistoryPage } from './pages/HistoryPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AnalysisRecord } from './types';

const MainApp: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [currentPage, setCurrentPage] = useState<string>('dashboard');
  const [activeAnalysis, setActiveAnalysis] = useState<AnalysisRecord | null>(null);

  const handleNavigate = (page: string, data?: any) => {
    if (data?.analysis) {
      setActiveAnalysis(data.analysis);
    }
    setCurrentPage(page);
  };

  const handleAnalysisComplete = (record: AnalysisRecord) => {
    setActiveAnalysis(record);
    setCurrentPage('result');
  };

  // Unauthenticated Flow
  if (!isAuthenticated) {
    if (currentPage === 'login') {
      return (
        <LoginPage
          onSuccess={() => setCurrentPage('dashboard')}
          onGoToRegister={() => setCurrentPage('register')}
        />
      );
    }

    if (currentPage === 'register') {
      return (
        <RegisterPage
          onSuccess={() => setCurrentPage('dashboard')}
          onGoToLogin={() => setCurrentPage('login')}
        />
      );
    }

    return (
      <LandingPage
        onGetStarted={() => setCurrentPage('register')}
        onLogin={() => setCurrentPage('login')}
      />
    );
  }

  // Authenticated Main Layout
  return (
    <div className="flex flex-col h-screen w-screen bg-[#F8FAFC] font-sans text-slate-800 overflow-hidden">
      {/* Top Navbar */}
      <Header onNavigate={handleNavigate} currentPage={currentPage} />

      {/* Body with Sidebar & Dynamic Main View */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Left Navigation Sidebar */}
        <Sidebar currentPage={currentPage} onNavigate={handleNavigate} />

        {/* Dynamic Page Content Area */}
        <main className="flex-1 flex flex-col overflow-y-auto bg-[#F8FAFC] relative">
          {currentPage === 'dashboard' && <DashboardPage onNavigate={handleNavigate} />}
          {currentPage === 'analysis' && (
            <SymptomAnalysisPage onAnalysisComplete={handleAnalysisComplete} />
          )}
          {currentPage === 'result' && activeAnalysis && (
            <AnalysisResultPage
              analysis={activeAnalysis}
              onBack={() => setCurrentPage('dashboard')}
            />
          )}
          {currentPage === 'chatbot' && <AIChatbotPage />}
          {currentPage === 'reports' && <ReportUploadPage />}
          {currentPage === 'history' && (
            <HistoryPage
              onSelectAnalysis={record => {
                setActiveAnalysis(record);
                setCurrentPage('result');
              }}
            />
          )}
          {currentPage === 'profile' && <ProfilePage />}
          {currentPage === 'admin' && <AdminDashboardPage />}
        </main>
      </div>
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <MainApp />
      </LanguageProvider>
    </AuthProvider>
  );
}

export default App;
