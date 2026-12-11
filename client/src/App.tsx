import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AudioProvider } from './context/AudioContext';
import { Navbar } from './components/Navbar';
import { Player } from './components/Player';
import { ReliveModal } from './components/ReliveModal';
import { OnlineStatusBanner } from './components/OnlineStatusBanner';
import { InstallPromptBanner } from './components/InstallPromptBanner';
import { VibeWordmark } from './components/VibeWordmark';

import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { VibesTimelinePage } from './pages/VibesTimelinePage';
import { CreateVibePage } from './pages/CreateVibePage';
import { VibeDetailPage } from './pages/VibeDetailPage';
import { LikedSongsPage } from './pages/LikedSongsPage';
import { SearchPage } from './pages/SearchPage';
import { ProfilePage } from './pages/ProfilePage';
import { AuthPage } from './pages/AuthPage';

import { ArtistsPage } from './pages/ArtistsPage';
import { ArtistDetailPage } from './pages/ArtistDetailPage';
import { AlbumDetailPage } from './pages/AlbumDetailPage';
import { GenresRadioPage } from './pages/GenresRadioPage';
import { LiveLoungePage } from './pages/LiveLoungePage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { PlaylistsPage } from './pages/PlaylistsPage';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0E0E0C] text-[#F5F0E6] flex flex-col items-center justify-center space-y-5 px-6">
        <VibeWordmark size="lg" isPlaying showTagline />
        <p className="font-mono-spec text-[11px] uppercase tracking-[0.22em] text-[#8A8478]">
          Tuning your frequency...
        </p>
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

function AppContent() {
  const { user, token, isLoading } = useAuth();
  const location = useLocation();
  const isAuthenticated = !isLoading && !!token && !!user;

  return (
    <div className="min-h-screen bg-[#0E0E0C] text-[#F5F0E6] flex flex-col font-sans selection:bg-[#E85D2A] selection:text-[#0E0E0C] vibe-grain">
      {isAuthenticated && <Navbar />}

      <main
        className={`flex-1 min-w-0 bg-[#0E0E0C] ${
          isAuthenticated ? 'pb-24 md:pb-[88px]' : ''
        }`}
      >
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="min-h-full"
        >
          <Routes>
            <Route
              path="/auth"
              element={isAuthenticated ? <Navigate to="/home" replace /> : <AuthPage />}
            />
            <Route path="/" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
            <Route path="/home" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
            <Route path="/artists" element={<ProtectedRoute><ArtistsPage /></ProtectedRoute>} />
            <Route path="/explore" element={<ProtectedRoute><ExplorePage /></ProtectedRoute>} />
            <Route path="/genres" element={<ProtectedRoute><GenresRadioPage /></ProtectedRoute>} />
            <Route path="/playlists" element={<ProtectedRoute><PlaylistsPage /></ProtectedRoute>} />
            <Route path="/live" element={<ProtectedRoute><LiveLoungePage /></ProtectedRoute>} />
            <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
            <Route path="/artist/:id" element={<ProtectedRoute><ArtistDetailPage /></ProtectedRoute>} />
            <Route path="/album/:id" element={<ProtectedRoute><AlbumDetailPage /></ProtectedRoute>} />
            <Route path="/my-vibes" element={<ProtectedRoute><VibesTimelinePage /></ProtectedRoute>} />
            <Route path="/create-vibe" element={<ProtectedRoute><CreateVibePage /></ProtectedRoute>} />
            <Route path="/vibe/:id" element={<ProtectedRoute><VibeDetailPage /></ProtectedRoute>} />
            <Route path="/liked-songs" element={<ProtectedRoute><LikedSongsPage /></ProtectedRoute>} />
            <Route path="/search" element={<ProtectedRoute><SearchPage /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route
              path="*"
              element={<Navigate to={isAuthenticated ? '/home' : '/auth'} replace />}
            />
          </Routes>
        </motion.div>
      </main>

      {isAuthenticated && <Player />}
      {isAuthenticated && <ReliveModal />}
      <OnlineStatusBanner />
      <InstallPromptBanner />
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <AudioProvider>
          <Router>
            <AppContent />
          </Router>
        </AudioProvider>
      </AuthProvider>
    </MotionConfig>
  );
}

export default App;
