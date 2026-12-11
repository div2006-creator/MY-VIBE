import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Disc3,
  Heart,
  MapPin,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Artist, Song, Vibe } from '../types';
import { useAudio } from '../context/AudioContext';
import { useAuth } from '../context/AuthContext';
import {
  FEATURED_COLLECTIONS,
  MOOD_DEFINITIONS,
  formatEditorialDuration,
  getSongsForCollection,
  getSongsForMood,
} from '../utils/editorialCatalog';
import { getArtistAvatar, handleArtistImgError, handleTrackImgError } from '../utils/mediaFallback';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const {
    playSong,
    playVibe,
    togglePlay,
    currentSong,
    isPlaying,
    toggleLike,
    isLiked,
    recommendedSongs,
    autoplayReason,
    playPersonalizedMix,
    refreshRecommendations,
  } = useAudio();

  const [artists, setArtists] = useState<Artist[]>([]);
  const [allSongs, setAllSongs] = useState<Song[]>([]);
  const [userVibes, setUserVibes] = useState<Vibe[]>([]);
  const [recentPlayed, setRecentPlayed] = useState<Song[]>([]);
  const [selectedMoodId, setSelectedMoodId] = useState<string>('late-night');
  const [expandedCollectionId, setExpandedCollectionId] = useState<string | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(true);

  useEffect(() => {
    const activeToken = token || localStorage.getItem('vibe_token');

    Promise.all([
      fetch('/api/artists').then((r) => r.json()).catch(() => []),
      fetch('/api/songs').then((r) => r.json()).catch(() => []),
      activeToken
        ? fetch('/api/vibes', { headers: { Authorization: `Bearer ${activeToken}` } })
            .then((r) => r.json())
            .catch(() => [])
        : Promise.resolve([]),
    ])
      .then(([artistsData, songsData, vibesData]) => {
        setArtists(Array.isArray(artistsData) ? artistsData : []);
        setAllSongs(Array.isArray(songsData) ? songsData : []);
        setUserVibes(Array.isArray(vibesData) ? vibesData : []);
      })
      .finally(() => setLoadingCatalog(false));
  }, [token]);

  const recentStorageKey = user?.id
    ? `vibe_recent_played_${user.id}`
    : 'vibe_recent_played_guest';

  useEffect(() => {
    if (allSongs.length === 0) return;

    const loadRecent = async () => {
      const activeToken = token || localStorage.getItem('vibe_token');
      if (activeToken) {
        try {
          const res = await fetch('/api/songs/recently-played', {
            headers: { Authorization: `Bearer ${activeToken}` },
          });
          if (res.ok) {
            const data: Song[] = await res.json();
            if (Array.isArray(data) && data.length > 0) {
              setRecentPlayed(data.slice(0, 8));
              return;
            }
          }
        } catch {}
      }

      try {
        const saved = localStorage.getItem(recentStorageKey);
        if (saved) {
          const ids: string[] = JSON.parse(saved);
          const found = ids
            .map((id) => allSongs.find((s) => s.id === id))
            .filter(Boolean) as Song[];
          if (found.length > 0) {
            setRecentPlayed(found.slice(0, 8));
            return;
          }
        }
      } catch {}

      const fallbackSource = recommendedSongs.length > 0 ? recommendedSongs : allSongs;
      setRecentPlayed(fallbackSource.slice(0, 8));
    };

    loadRecent();
  }, [allSongs, user?.id, token, recentStorageKey, recommendedSongs]);

  useEffect(() => {
    if (currentSong && isPlaying && allSongs.length > 0) {
      setRecentPlayed((prev) => {
        const filtered = prev.filter((s) => s.id !== currentSong.id);
        const updated = [currentSong, ...filtered].slice(0, 8);
        try {
          localStorage.setItem(
            recentStorageKey,
            JSON.stringify(updated.map((s) => s.id))
          );
        } catch {}
        return updated;
      });
    }
  }, [currentSong?.id, isPlaying, allSongs, recentStorageKey]);

  useEffect(() => {
    const handleActivityChange = () => {
      refreshRecommendations();
    };
    window.addEventListener('vibe_song_played', handleActivityChange);
    window.addEventListener('vibe_liked_updated', handleActivityChange);
    return () => {
      window.removeEventListener('vibe_song_played', handleActivityChange);
      window.removeEventListener('vibe_liked_updated', handleActivityChange);
    };
  }, [refreshRecommendations]);

  const activeMood = useMemo(
    () => MOOD_DEFINITIONS.find((m) => m.id === selectedMoodId) || MOOD_DEFINITIONS[0],
    [selectedMoodId]
  );

  const activeMoodSongs = useMemo(
    () => getSongsForMood(allSongs, selectedMoodId, 10),
    [allSongs, selectedMoodId]
  );

  const collectionTracksMap = useMemo(() => {
    const map = new Map<string, Song[]>();
    for (const col of FEATURED_COLLECTIONS) {
      map.set(col.id, getSongsForCollection(allSongs, col, 10));
    }
    return map;
  }, [allSongs]);

  const trendingIndieTracks = useMemo(
    () => getSongsForMood(allSongs, 'indie-discovery', 8),
    [allSongs]
  );

  const recentlyAddedTracks = useMemo(() => {
    if (recentPlayed.length > 0) return recentPlayed.slice(0, 6);
    return allSongs.slice(0, 6);
  }, [recentPlayed, allSongs]);

  const heroTrack = currentSong || recommendedSongs[0] || allSongs[0] || null;

  const scrollToMoods = () => {
    document.getElementById('mood-discovery')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePlayMoodCollection = (shuffle = false) => {
    if (activeMoodSongs.length === 0) return;
    const list = shuffle
      ? [...activeMoodSongs].sort(() => Math.random() - 0.5)
      : activeMoodSongs;
    playSong(list[0], undefined, list);
  };

  return (
    <div className="min-h-full bg-[#0E0E0C] text-[#F5F0E6] select-none">
      {/* ============================================================== */}
      {/* 01 // IMMERSIVE EDITORIAL HERO                                 */}
      {/* ============================================================== */}
      <section className="relative border-b border-[#F5F0E6]/12 overflow-hidden">
        {/* Subtle kinetic concentric frequency line art */}
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 600 600"
          className="pointer-events-none absolute -right-24 -top-24 w-[460px] h-[460px] md:w-[640px] md:h-[640px] opacity-[0.07] text-[#F5F0E6]"
          animate={{ rotate: isPlaying ? 360 : 0 }}
          transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
        >
          <circle cx="300" cy="300" r="120" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="300" cy="300" r="190" fill="none" stroke="currentColor" strokeWidth="0.75" strokeDasharray="4 8" />
          <circle cx="300" cy="300" r="260" fill="none" stroke="#E85D2A" strokeWidth="1" />
        </motion.svg>

        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12 sm:py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
          {/* Left Typographic Composition */}
          <div className="lg:col-span-8 space-y-6 sm:space-y-8 relative z-10">
            <div className="flex flex-wrap items-center gap-3 font-mono-spec text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#8A8478]">
              <span className="text-[#E85D2A] font-semibold">VIBE // EDITION 04</span>
              <span>•</span>
              <span>Music for every version of you.</span>
              {allSongs.length > 0 && (
                <>
                  <span className="hidden sm:inline">•</span>
                  <span className="hidden sm:inline text-[#C8C0B2]">{allSongs.length} Real Catalog Tracks</span>
                </>
              )}
            </div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="font-display text-4xl sm:text-6xl md:text-7xl xl:text-[5.5rem] font-extrabold leading-[0.92] tracking-[-0.045em] text-[#F5F0E6]"
            >
              FIND YOUR <br />
              <span className="font-serif italic font-normal text-[#E85D2A] tracking-[-0.01em]">
                OWN FREQUENCY.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="text-base sm:text-xl text-[#C8C0B2] max-w-xl font-light leading-relaxed"
            >
              Not everything needs a genre. Sometimes, you just need a feeling.
            </motion.p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => navigate('/explore')}
                className="inline-flex items-center gap-2.5 px-6 sm:px-7 py-3.5 bg-[#E85D2A] hover:bg-[#F5F0E6] text-[#0E0E0C] font-display font-bold text-xs sm:text-sm uppercase tracking-[0.14em] transition-colors cursor-pointer"
              >
                <span>EXPLORE VIBE</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={scrollToMoods}
                className="inline-flex items-center gap-2 px-6 py-3.5 border border-[#F5F0E6]/25 hover:border-[#E85D2A] text-[#F5F0E6] hover:text-[#E85D2A] font-mono-spec text-xs uppercase tracking-[0.16em] transition-colors cursor-pointer"
              >
                <span>DISCOVER MUSIC</span>
              </button>
            </div>
          </div>

          {/* Right Live Catalog Turntable Frame */}
          <div className="lg:col-span-4 relative z-10">
            <div className="border border-[#F5F0E6]/18 bg-[#151411] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between font-mono-spec text-[10px] uppercase tracking-[0.18em] text-[#8A8478]">
                <span className="flex items-center gap-1.5 text-[#E85D2A]">
                  <Disc3 className={`w-3.5 h-3.5 ${isPlaying ? 'animate-vinyl-spin' : ''}`} />
                  {currentSong ? (isPlaying ? 'NOW ON AIR' : 'STANDBY CUT') : 'FEATURED CUT'}
                </span>
                <span>{heroTrack ? formatEditorialDuration(heroTrack.durationSec) : '--:--'}</span>
              </div>

              {heroTrack ? (
                <div
                  onClick={() => {
                    if (currentSong?.id === heroTrack.id) {
                      togglePlay();
                    } else {
                      playSong(heroTrack);
                    }
                  }}
                  className="group cursor-pointer space-y-3"
                >
                  <div className="aspect-[4/3] overflow-hidden border border-[#F5F0E6]/12 bg-[#0E0E0C] relative">
                    <img
                      src={heroTrack.coverUrl}
                      alt={heroTrack.title}
                      onError={handleTrackImgError}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0E0E0C]/80 via-transparent to-transparent" />
                    <button
                      type="button"
                      aria-label="Play featured track"
                      className="absolute bottom-3 right-3 w-11 h-11 rounded-full bg-[#F5F0E6] group-hover:bg-[#E85D2A] text-[#0E0E0C] flex items-center justify-center transition-colors"
                    >
                      {currentSong?.id === heroTrack.id && isPlaying ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      )}
                    </button>
                  </div>

                  <div>
                    <h3 className="font-display text-lg font-bold text-[#F5F0E6] truncate group-hover:text-[#E85D2A] transition-colors">
                      {heroTrack.title}
                    </h3>
                    <p className="font-serif italic text-base text-[#C8C0B2] truncate">
                      {heroTrack.artist}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="aspect-[4/3] bg-[#0E0E0C] border border-[#F5F0E6]/10 flex items-center justify-center font-mono-spec text-xs text-[#8A8478]">
                  Loading catalog frequency...
                </div>
              )}

              <div className="pt-3 border-t border-[#F5F0E6]/10 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => playPersonalizedMix(0)}
                  className="text-[11px] font-mono-spec uppercase tracking-[0.14em] text-[#C8C0B2] hover:text-[#E85D2A] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#E85D2A]" />
                  <span>{autoplayReason || 'Play Listening Mix'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => refreshRecommendations()}
                  className="p-1 text-[#8A8478] hover:text-[#F5F0E6] transition-colors cursor-pointer"
                  title="Refresh listening activity mix"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* 02 // INTERACTIVE MOOD DISCOVERY (TYPOGRAPHIC MATRIX)          */}
      {/* ============================================================== */}
      <section id="mood-discovery" className="border-b border-[#F5F0E6]/12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#F5F0E6]/12 pb-6">
            <div>
              <p className="font-mono-spec text-[10px] uppercase tracking-[0.22em] text-[#E85D2A]">
                01 // INTERACTIVE MOOD INDEX
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-[#F5F0E6] mt-2 tracking-tight">
                Select a state of mind.
              </h2>
            </div>
            <p className="text-sm text-[#8A8478] max-w-md">
              Each mood filters real recordings from the VIBE catalog—click any typographic entry to reveal its session.
            </p>
          </div>

          {/* Experimental Typographic Mood Canvas (No Uniform Boxes) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 border-t border-[#F5F0E6]/10">
            {MOOD_DEFINITIONS.map((mood) => {
              const isSelected = mood.id === selectedMoodId;
              return (
                <motion.button
                  key={mood.id}
                  type="button"
                  whileHover={{ x: 6 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => setSelectedMoodId(mood.id)}
                  className={`group text-left py-6 border-b border-[#F5F0E6]/12 flex items-baseline justify-between gap-4 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#151411]/70 px-3 -mx-3' : ''
                  }`}
                >
                  <div className="flex items-baseline gap-4 min-w-0">
                    <span
                      className={`font-mono-spec text-xs shrink-0 transition-colors ${
                        isSelected
                          ? 'text-[#E85D2A] font-bold'
                          : 'text-[#5C5850] group-hover:text-[#E85D2A]'
                      }`}
                    >
                      {mood.index}
                    </span>

                    <div className="min-w-0">
                      <span
                        className={`block transition-colors ${
                          mood.typeTreatment === 'serif-italic'
                            ? 'font-serif italic text-3xl sm:text-4xl'
                            : mood.typeTreatment === 'mono-raw'
                              ? 'font-mono-spec uppercase text-xl sm:text-2xl tracking-[0.14em]'
                              : mood.typeTreatment === 'editorial-offset'
                                ? 'font-display text-2xl sm:text-3xl font-bold tracking-tight sm:pl-4'
                                : 'font-display uppercase text-2xl sm:text-3xl font-extrabold tracking-tight'
                        } ${
                          isSelected
                            ? 'text-[#E85D2A]'
                            : 'text-[#F5F0E6] group-hover:text-[#E85D2A]'
                        }`}
                      >
                        {mood.label}
                      </span>
                      <span className="block text-xs text-[#8A8478] mt-1">
                        {mood.tagline}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2 font-mono-spec text-[10px] uppercase tracking-[0.16em]">
                    <span className="hidden sm:inline text-[#5C5850] group-hover:text-[#C8C0B2]">
                      {mood.descriptor}
                    </span>
                    <ArrowRight
                      className={`w-4 h-4 transition-transform ${
                        isSelected
                          ? 'text-[#E85D2A] translate-x-1'
                          : 'text-[#5C5850] group-hover:text-[#F5F0E6] group-hover:translate-x-1'
                      }`}
                    />
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Active Mood Real Catalog Session Drawer */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeMood.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="border border-[#F5F0E6]/18 bg-[#151411] p-5 sm:p-7 space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F5F0E6]/10 pb-5">
                <div>
                  <span className="font-mono-spec text-[10px] uppercase tracking-[0.2em] text-[#E85D2A]">
                    ACTIVE MOOD // {activeMood.index} • {activeMood.descriptor}
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F5F0E6] mt-1">
                    {activeMood.label} Session
                  </h3>
                  <p className="text-xs text-[#A8A195] mt-1">
                    {activeMood.tagline}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handlePlayMoodCollection(false)}
                    disabled={activeMoodSongs.length === 0}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#E85D2A] hover:bg-[#F5F0E6] text-[#0E0E0C] font-display font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play Mood</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePlayMoodCollection(true)}
                    disabled={activeMoodSongs.length === 0}
                    className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#F5F0E6]/20 hover:border-[#F5F0E6] text-[#F5F0E6] font-mono-spec text-[11px] uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Shuffle</span>
                  </button>

                  <Link
                    to={`/explore?mood=${encodeURIComponent(activeMood.id)}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-[#C8C0B2] hover:text-[#E85D2A] font-mono-spec text-[11px] uppercase tracking-wider transition-colors"
                  >
                    <span>Explore Full</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {loadingCatalog ? (
                <p className="font-mono-spec text-xs text-[#8A8478]">Loading real catalog tracks...</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 divide-y divide-[#F5F0E6]/8">
                  {activeMoodSongs.slice(0, 8).map((song, idx) => {
                    const isCurrent = currentSong?.id === song.id;
                    const liked = isLiked(song.id);
                    return (
                      <div
                        key={song.id}
                        onClick={() => playSong(song, undefined, activeMoodSongs)}
                        className="py-3 flex items-center justify-between gap-3 group cursor-pointer hover:bg-[#1D1B17]/70 px-2 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono-spec text-[11px] text-[#5C5850] w-5 shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <img
                            src={song.coverUrl}
                            alt=""
                            loading="lazy"
                            onError={handleTrackImgError}
                            className="w-10 h-10 object-cover border border-[#F5F0E6]/12 shrink-0"
                          />
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-semibold truncate ${
                                isCurrent ? 'text-[#E85D2A]' : 'text-[#F5F0E6] group-hover:text-[#E85D2A]'
                              }`}
                            >
                              {song.title}
                            </p>
                            <p className="text-xs text-[#8A8478] truncate">{song.artist}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleLike(song.id);
                            }}
                            className="p-1.5 text-[#8A8478] hover:text-[#E85D2A] cursor-pointer"
                            title={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                          >
                            <Heart
                              className={`w-3.5 h-3.5 ${
                                liked ? 'text-[#E85D2A] fill-[#E85D2A]' : ''
                              }`}
                            />
                          </button>
                          <span className="font-mono-spec text-[11px] text-[#8A8478] tabular-nums w-10 text-right">
                            {formatEditorialDuration(song.durationSec)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* ============================================================== */}
      {/* 03 // FEATURED EDITORIAL COLLECTIONS                           */}
      {/* ============================================================== */}
      <section className="border-b border-[#F5F0E6]/12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#F5F0E6]/12 pb-6">
            <div>
              <p className="font-mono-spec text-[10px] uppercase tracking-[0.22em] text-[#E85D2A]">
                02 // FEATURED COLLECTIONS
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-[#F5F0E6] mt-2 tracking-tight">
                Editorial Editions
              </h2>
            </div>
            <Link
              to="/playlists"
              className="font-mono-spec text-xs uppercase tracking-[0.16em] text-[#C8C0B2] hover:text-[#E85D2A] inline-flex items-center gap-1.5"
            >
              <span>All Collections</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {FEATURED_COLLECTIONS.map((collection) => {
              const tracks = collectionTracksMap.get(collection.id) || [];
              const leadCover = tracks[0]?.coverUrl;
              const isExpanded = expandedCollectionId === collection.id;
              const totalSecs = tracks.reduce((sum, s) => sum + (s.durationSec || 0), 0);
              const totalMins = Math.max(1, Math.round(totalSecs / 60));

              return (
                <article
                  key={collection.id}
                  className="border border-[#F5F0E6]/14 bg-[#151411] hover:border-[#F5F0E6]/30 transition-colors p-5 sm:p-6 flex flex-col justify-between gap-5"
                >
                  <div className="flex flex-col sm:flex-row gap-5 items-start">
                    <div
                      onClick={() => tracks.length > 0 && playSong(tracks[0], undefined, tracks)}
                      className="w-full sm:w-36 aspect-square shrink-0 bg-[#0E0E0C] border border-[#F5F0E6]/15 overflow-hidden relative group cursor-pointer"
                    >
                      {leadCover ? (
                        <img
                          src={leadCover}
                          alt={collection.title}
                          loading="lazy"
                          onError={handleTrackImgError}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-mono-spec text-xs text-[#5C5850]">
                          {collection.index}
                        </div>
                      )}
                      <button
                        type="button"
                        aria-label={`Play ${collection.title}`}
                        className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-[#F5F0E6] group-hover:bg-[#E85D2A] text-[#0E0E0C] flex items-center justify-center transition-colors"
                      >
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </button>
                    </div>

                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 font-mono-spec text-[10px] uppercase tracking-[0.18em] text-[#8A8478]">
                        <span className="text-[#E85D2A]">EDITION {collection.index}</span>
                        <span>{collection.moodLabel}</span>
                      </div>

                      <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#F5F0E6] leading-tight">
                        {collection.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-[#A8A195] leading-relaxed">
                        {collection.subtitle}
                      </p>

                      <div className="pt-2 flex flex-wrap items-center justify-between gap-3 font-mono-spec text-[10px] uppercase tracking-wider text-[#8A8478]">
                        <span>
                          {tracks.length} Tracks • ~{totalMins} min
                        </span>

                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCollectionId(isExpanded ? null : collection.id)
                            }
                            className="text-[#C8C0B2] hover:text-[#F5F0E6] underline underline-offset-4 cursor-pointer"
                          >
                            {isExpanded ? 'Hide Tracklist' : 'View Tracklist'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              tracks.length > 0 && playSong(tracks[0], undefined, tracks)
                            }
                            className="text-[#E85D2A] hover:text-[#F5F0E6] font-bold cursor-pointer"
                          >
                            Play →
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {isExpanded && tracks.length > 0 && (
                    <div className="pt-4 border-t border-[#F5F0E6]/10 space-y-1.5">
                      {tracks.slice(0, 6).map((t, i) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => playSong(t, undefined, tracks)}
                          className="w-full py-1.5 px-2 flex items-center justify-between gap-3 text-left hover:bg-[#1D1B17] transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <span className="font-mono-spec text-[10px] text-[#5C5850]">
                              {String(i + 1).padStart(2, '0')}
                            </span>
                            <span className="text-xs font-medium text-[#F5F0E6] truncate">
                              {t.title}
                            </span>
                            <span className="text-[11px] text-[#8A8478] truncate">
                              — {t.artist}
                            </span>
                          </span>
                          <span className="font-mono-spec text-[10px] text-[#8A8478] shrink-0">
                            {formatEditorialDuration(t.durationSec)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* 04 // DISCOVERY SECTION (INDIE, RECENT, VIBES & ARTISTS)       */}
      {/* ============================================================== */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 space-y-16">
        {/* Trending Indie & Recent Rotation Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          {/* Trending Indie Tracks */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-end justify-between border-b border-[#F5F0E6]/12 pb-4">
              <div>
                <p className="font-mono-spec text-[10px] uppercase tracking-[0.2em] text-[#E85D2A]">
                  03 // TRENDING INDIE CUTS
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F5F0E6] mt-1">
                  Independent Voices
                </h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  trendingIndieTracks.length > 0 &&
                  playSong(trendingIndieTracks[0], undefined, trendingIndieTracks)
                }
                className="font-mono-spec text-[11px] uppercase tracking-wider text-[#C8C0B2] hover:text-[#E85D2A] cursor-pointer"
              >
                Queue All →
              </button>
            </div>

            <div className="divide-y divide-[#F5F0E6]/10">
              {trendingIndieTracks.map((song, idx) => {
                const isCurrent = currentSong?.id === song.id;
                const liked = isLiked(song.id);
                return (
                  <div
                    key={song.id}
                    onClick={() => playSong(song, undefined, trendingIndieTracks)}
                    className="py-3 flex items-center justify-between gap-3 group cursor-pointer hover:bg-[#151411] px-2 -mx-2 transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="font-mono-spec text-xs text-[#5C5850] w-5 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <img
                        src={song.coverUrl}
                        alt=""
                        loading="lazy"
                        onError={handleTrackImgError}
                        className="w-11 h-11 object-cover border border-[#F5F0E6]/12 shrink-0"
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold truncate ${
                            isCurrent ? 'text-[#E85D2A]' : 'text-[#F5F0E6] group-hover:text-[#E85D2A]'
                          }`}
                        >
                          {song.title}
                        </p>
                        <p className="text-xs text-[#8A8478] truncate">
                          {song.artist}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleLike(song.id);
                        }}
                        className="p-1.5 text-[#8A8478] hover:text-[#E85D2A] cursor-pointer"
                        title="Like"
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            liked ? 'text-[#E85D2A] fill-[#E85D2A]' : ''
                          }`}
                        />
                      </button>
                      <span className="font-mono-spec text-[11px] text-[#8A8478] tabular-nums">
                        {formatEditorialDuration(song.durationSec)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recently Played / Fresh Cuts + Recommended Vibes */}
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-4">
              <div className="flex items-end justify-between border-b border-[#F5F0E6]/12 pb-4">
                <div>
                  <p className="font-mono-spec text-[10px] uppercase tracking-[0.2em] text-[#D69E4E]">
                    04 // IN ROTATION
                  </p>
                  <h2 className="font-display text-2xl font-extrabold text-[#F5F0E6] mt-1">
                    Recently Played
                  </h2>
                </div>
                <Link
                  to="/analytics"
                  className="font-mono-spec text-[10px] uppercase tracking-wider text-[#8A8478] hover:text-[#F5F0E6]"
                >
                  Stats →
                </Link>
              </div>

              <div className="space-y-2">
                {recentlyAddedTracks.map((song) => (
                  <button
                    key={song.id}
                    type="button"
                    onClick={() => playSong(song, undefined, recentlyAddedTracks)}
                    className="w-full p-2.5 border border-[#F5F0E6]/10 hover:border-[#E85D2A]/50 bg-[#151411] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={song.coverUrl}
                        alt=""
                        loading="lazy"
                        onError={handleTrackImgError}
                        className="w-10 h-10 object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F5F0E6] group-hover:text-[#E85D2A] truncate">
                          {song.title}
                        </p>
                        <p className="text-[11px] text-[#8A8478] truncate">{song.artist}</p>
                      </div>
                    </div>
                    <Play className="w-3.5 h-3.5 text-[#8A8478] group-hover:text-[#E85D2A] shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            {/* Personal Vibes / Recommended Collections */}
            <div className="space-y-4">
              <div className="flex items-end justify-between border-b border-[#F5F0E6]/12 pb-3">
                <div>
                  <p className="font-mono-spec text-[10px] uppercase tracking-[0.2em] text-[#8A8478]">
                    YOUR ARCHIVE
                  </p>
                  <h3 className="font-display text-xl font-extrabold text-[#F5F0E6] mt-0.5">
                    Personal Vibes
                  </h3>
                </div>
                <Link
                  to="/create-vibe"
                  className="inline-flex items-center gap-1 font-mono-spec text-[10px] uppercase tracking-wider text-[#E85D2A] hover:text-[#F5F0E6]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Vibe</span>
                </Link>
              </div>

              {userVibes.length === 0 ? (
                <div className="border border-dashed border-[#F5F0E6]/15 p-5 text-xs text-[#8A8478] flex items-center justify-between gap-4">
                  <span>Pair real songs with your places and memories.</span>
                  <Link
                    to="/create-vibe"
                    className="shrink-0 px-3 py-1.5 bg-[#F5F0E6] text-[#0E0E0C] font-bold uppercase tracking-wider text-[10px]"
                  >
                    Create
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  {userVibes.slice(0, 3).map((vibe) => (
                    <div
                      key={vibe.id}
                      onClick={() => navigate(`/vibe/${vibe.id}`)}
                      className="p-3 border border-[#F5F0E6]/12 hover:border-[#E85D2A]/60 bg-[#151411] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={vibe.coverUrl}
                          alt={vibe.title}
                          loading="lazy"
                          className="w-11 h-11 object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#F5F0E6] group-hover:text-[#E85D2A] truncate">
                            {vibe.title}
                          </p>
                          <p className="text-[11px] text-[#8A8478] flex items-center gap-1 truncate mt-0.5">
                            <MapPin className="w-3 h-3 text-[#E85D2A] shrink-0" />
                            <span>{vibe.location}</span>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (vibe.songs && vibe.songs.length > 0) {
                            playVibe(vibe);
                          } else {
                            navigate(`/vibe/${vibe.id}`);
                          }
                        }}
                        className="p-2 border border-[#F5F0E6]/15 text-[#F5F0E6] hover:bg-[#E85D2A] hover:text-[#0E0E0C] transition-colors shrink-0 cursor-pointer"
                        title="Play vibe"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Discover New Artists */}
        <div className="space-y-6 pt-4 border-t border-[#F5F0E6]/12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono-spec text-[10px] uppercase tracking-[0.22em] text-[#E85D2A]">
                05 // ARTISTS DIRECTORY
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#F5F0E6] mt-1">
                Discover New Artists
              </h2>
            </div>
            <Link
              to="/artists"
              className="font-mono-spec text-xs uppercase tracking-[0.16em] text-[#C8C0B2] hover:text-[#E85D2A] inline-flex items-center gap-1.5"
            >
              <span>Browse All Artists</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {artists.slice(0, 12).map((artist) => (
              <Link
                key={artist.id}
                to={`/artist/${artist.id}`}
                className="group block border border-[#F5F0E6]/12 bg-[#151411] hover:border-[#E85D2A]/60 transition-colors p-3 space-y-3"
              >
                <div className="aspect-square overflow-hidden bg-[#0E0E0C]">
                  <img
                    src={getArtistAvatar(artist.name, artist.avatarUrl, artist.songs?.[0]?.coverUrl)}
                    alt={artist.name}
                    loading="lazy"
                    onError={(e) => handleArtistImgError(e, artist.songs?.[0]?.coverUrl)}
                    className="w-full h-full object-cover grayscale contrast-110 group-hover:grayscale-0 group-hover:scale-105 transition-all duration-500"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#F5F0E6] group-hover:text-[#E85D2A] truncate">
                    {artist.name}
                  </p>
                  <p className="font-mono-spec text-[10px] text-[#8A8478] uppercase tracking-wider truncate mt-0.5">
                    {artist.songCount || artist.songs?.length || 0} Tracks
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
