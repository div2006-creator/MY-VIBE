import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  LogIn,
  LogOut,
  Menu,
  X,
  Heart,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAudio } from '../context/AudioContext';
import { VibeWordmark } from './VibeWordmark';

export const Navbar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { currentSong, isPlaying, togglePlay, likedSongIds } = useAudio();
  const [mobileOpen, setMobileOpen] = useState(false);

  const primaryLinks = [
    { path: '/home', label: 'Discover' },
    { path: '/explore', label: 'Explore' },
    { path: '/playlists', label: 'Collections' },
    { path: '/artists', label: 'Artists' },
    { path: '/search', label: 'Search' },
  ];

  const mobileExtendedLinks = [
    { path: '/home', label: '01 / Discover' },
    { path: '/explore', label: '02 / Explore' },
    { path: '/playlists', label: '03 / Collections' },
    { path: '/search', label: '04 / Search' },
    { path: '/artists', label: '05 / Artists' },
    { path: '/liked-songs', label: '06 / Liked Archive' },
    { path: '/my-vibes', label: '07 / My Vibes Journal' },
    { path: '/genres', label: '08 / Genres & Radio' },
    { path: '/live', label: '09 / Live Lounge' },
    { path: '/analytics', label: '10 / Listening Pulse' },
  ];

  const isActive = (path: string) => {
    if (path === '/home' && location.pathname === '/') return true;
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  const avatarSrc =
    user?.avatarUrl && !user.avatarUrl.includes('1534528741775')
      ? user.avatarUrl
      : '/minecraft-avatar.jpg';

  return (
    <header className="sticky top-0 z-40 bg-[#0E0E0C]/92 backdrop-blur-md border-b border-[#F5F0E6]/10 select-none shrink-0">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4">
        {/* Left: VIBE Wordmark */}
        <Link
          to="/home"
          className="inline-flex items-center gap-3 group shrink-0"
          title="VIBE — Music for every version of you."
        >
          <VibeWordmark size="md" isPlaying={isPlaying} />
        </Link>

        {/* Center: Clean Editorial Navigation */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-8"
        >
          {primaryLinks.map((item) => {
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`relative py-1 text-xs font-semibold uppercase tracking-[0.16em] transition-colors ${
                  active
                    ? 'text-[#F5F0E6]'
                    : 'text-[#8A8478] hover:text-[#F5F0E6]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-[#E85D2A]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right: Minimal Player Indicator + Saved + Profile */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          {currentSong && (
            <button
              type="button"
              onClick={togglePlay}
              className="flex items-center gap-2.5 px-3 py-1.5 border border-[#F5F0E6]/12 hover:border-[#E85D2A]/60 bg-[#151411] transition-colors max-w-[230px] cursor-pointer"
              title={isPlaying ? 'Pause current track' : 'Resume current track'}
            >
              <span className="flex items-end gap-[2px] h-3 shrink-0">
                <span className={`w-[2px] bg-[#E85D2A] ${isPlaying ? 'animate-eq-1' : 'h-1.5'}`} />
                <span className={`w-[2px] bg-[#F5F0E6] ${isPlaying ? 'animate-eq-2' : 'h-2.5'}`} />
                <span className={`w-[2px] bg-[#E85D2A] ${isPlaying ? 'animate-eq-3' : 'h-1'}`} />
              </span>
              <span className="font-mono-spec text-[10px] uppercase tracking-[0.08em] text-[#C8C0B2] truncate">
                {currentSong.title}
              </span>
            </button>
          )}

          <Link
            to="/liked-songs"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-[11px] font-mono-spec uppercase tracking-[0.1em] transition-colors ${
              isActive('/liked-songs')
                ? 'border-[#E85D2A] text-[#F5F0E6] bg-[#1D1B17]'
                : 'border-[#F5F0E6]/12 text-[#A8A195] hover:text-[#F5F0E6] hover:border-[#F5F0E6]/30'
            }`}
            title="Liked Songs"
          >
            <Heart className="w-3.5 h-3.5 text-[#E85D2A]" />
            <span>{likedSongIds.length}</span>
          </Link>

          <Link
            to="/my-vibes"
            className={`px-3 py-1.5 border text-[11px] font-mono-spec uppercase tracking-[0.12em] transition-colors ${
              isActive('/my-vibes') || isActive('/create-vibe')
                ? 'border-[#E85D2A] text-[#F5F0E6]'
                : 'border-[#F5F0E6]/12 text-[#A8A195] hover:text-[#F5F0E6]'
            }`}
          >
            Journal
          </Link>

          {user ? (
            <div className="flex items-center gap-2 pl-2 border-l border-[#F5F0E6]/12">
              <Link
                to="/profile"
                className="flex items-center gap-2 pr-1 group"
                title={user.name || 'Profile'}
              >
                <img
                  src={avatarSrc}
                  alt={user.name}
                  className="w-7 h-7 object-cover border border-[#F5F0E6]/25 group-hover:border-[#E85D2A] transition-colors"
                />
                <span className="text-xs font-medium text-[#C8C0B2] group-hover:text-[#F5F0E6] max-w-[100px] truncate">
                  {user.name}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/auth');
                }}
                className="p-2 text-[#8A8478] hover:text-[#E85D2A] transition-colors cursor-pointer"
                title="Log Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#F5F0E6] text-[#0E0E0C] text-xs font-bold uppercase tracking-wider hover:bg-[#E85D2A] hover:text-[#0E0E0C] transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </Link>
          )}
        </div>

        {/* Mobile Right Actions */}
        <div className="flex lg:hidden items-center gap-2">
          {currentSong && (
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause playback' : 'Play playback'}
              className="px-2.5 py-1.5 border border-[#F5F0E6]/15 bg-[#151411] flex items-center gap-1.5 max-w-[130px]"
            >
              <span className="flex items-end gap-[2px] h-3 shrink-0">
                <span className={`w-[2px] bg-[#E85D2A] ${isPlaying ? 'animate-eq-1' : 'h-1.5'}`} />
                <span className={`w-[2px] bg-[#F5F0E6] ${isPlaying ? 'animate-eq-2' : 'h-2.5'}`} />
              </span>
              <span className="font-mono-spec text-[9px] uppercase truncate text-[#C8C0B2]">
                {currentSong.title}
              </span>
            </button>
          )}
          <Link
            to="/search"
            className="w-9 h-9 border border-[#F5F0E6]/15 flex items-center justify-center text-[#F5F0E6]"
            aria-label="Search"
          >
            <Search className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="w-9 h-9 border border-[#F5F0E6]/15 flex items-center justify-center text-[#F5F0E6]"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Full Editorial Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#F5F0E6]/12 bg-[#0E0E0C] px-4 py-5 space-y-4">
          <div className="grid grid-cols-1 divide-y divide-[#F5F0E6]/10 border-y border-[#F5F0E6]/10">
            {mobileExtendedLinks.map((link) => {
              const active = isActive(link.path);
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setMobileOpen(false)}
                  className={`py-3 flex items-center justify-between font-mono-spec text-xs uppercase tracking-[0.16em] ${
                    active ? 'text-[#E85D2A] font-bold' : 'text-[#C8C0B2]'
                  }`}
                >
                  <span>{link.label}</span>
                  <span>→</span>
                </Link>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <Link
              to="/create-vibe"
              onClick={() => setMobileOpen(false)}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 bg-[#E85D2A] text-[#0E0E0C] font-bold text-xs uppercase tracking-wider"
            >
              <Plus className="w-4 h-4" />
              <span>New Vibe Memory</span>
            </Link>

            {user && (
              <Link
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2 border border-[#F5F0E6]/20 flex items-center gap-2"
              >
                <img src={avatarSrc} alt="Profile" className="w-5 h-5 object-cover" />
                <span className="text-xs font-mono-spec text-[#F5F0E6]">Profile</span>
              </Link>
            )}

            {user && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  logout();
                  navigate('/auth');
                }}
                className="p-2.5 border border-[#F5F0E6]/15 text-[#A8A195]"
                aria-label="Log Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
