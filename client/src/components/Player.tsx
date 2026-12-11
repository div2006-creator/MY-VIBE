import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Shuffle,
  Repeat,
  ListMusic,
  Sparkles,
  Mic2,
  Sliders,
  Moon,
  Heart,
  Infinity as InfinityIcon,
  ChevronDown,
  Maximize2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAudio } from '../context/AudioContext';
import type { LyricLine } from '../types';
import { fetchVerifiedLyricsForSong } from '../utils/lyricsEngine';
import { QueueDrawer } from './QueueDrawer';
import { LyricsModal } from './LyricsModal';
import { EqualizerModal } from './EqualizerModal';
import { SleepTimerModal } from './SleepTimerModal';

export const Player: React.FC = () => {
  const {
    currentSong,
    isPlaying,
    currentTime,
    duration,
    volume,
    isShuffle,
    isRepeat,
    isAutoplay,
    autoplayReason,
    activeVibe,
    remainingSleepSeconds,
    togglePlay,
    nextSong,
    prevSong,
    seek,
    setVolume,
    toggleShuffle,
    toggleRepeat,
    toggleAutoplay,
    openReliveModal,
    isLyricsOpen,
    toggleLyrics,
    openLyrics,
    toggleEqualizer,
    toggleLike,
    isLiked,
  } = useAudio();

  const [isMuted, setIsMuted] = useState(false);
  const [prevVol, setPrevVol] = useState(0.8);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isSleepOpen, setIsSleepOpen] = useState(false);
  const [isExpandedPlayerOpen, setIsExpandedPlayerOpen] = useState(false);
  const [previewLyrics, setPreviewLyrics] = useState<LyricLine[]>([]);

  // Load synchronized live lyrics preview when expanded player is open
  useEffect(() => {
    if (!currentSong || !isExpandedPlayerOpen) return;
    let active = true;

    const cacheKey = `auralis_lyrics_v3_${currentSong.id}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed.lines) && parsed.lines.length >= 6) {
          setPreviewLyrics(parsed.lines);
          return;
        }
      }
    } catch {}

    setPreviewLyrics([]);
    fetchVerifiedLyricsForSong({
      id: currentSong.id,
      title: currentSong.title,
      artist: currentSong.artist,
      durationSec: currentSong.durationSec || 180,
      album: currentSong.album,
    })
      .then((res) => {
        if (!active) return;
        if (res.lines.length > 0 && !res.unavailable) {
          setPreviewLyrics(res.lines);
          try {
            localStorage.setItem(cacheKey, JSON.stringify({ lines: res.lines, source: res.source }));
          } catch {}
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [currentSong?.id, isExpandedPlayerOpen]);

  useEffect(() => {
    const handleHardwareBack = (e: Event) => {
      if (isExpandedPlayerOpen) {
        setIsExpandedPlayerOpen(false);
        e.preventDefault();
        return;
      }
      if (isQueueOpen) {
        setIsQueueOpen(false);
        e.preventDefault();
        return;
      }
      if (isSleepOpen) {
        setIsSleepOpen(false);
        e.preventDefault();
      }
    };
    window.addEventListener('vibe_hardware_back', handleHardwareBack);
    return () => window.removeEventListener('vibe_hardware_back', handleHardwareBack);
  }, [isExpandedPlayerOpen, isQueueOpen, isSleepOpen]);

  if (!currentSong) return null;

  const formatTime = (secs: number) => {
    if (isNaN(secs) || !isFinite(secs)) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleMute = () => {
    if (isMuted) {
      setVolume(prevVol || 0.8);
      setIsMuted(false);
    } else {
      setPrevVol(volume);
      setVolume(0);
      setIsMuted(true);
    }
  };

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const volPct = Math.min(100, Math.max(0, volume * 100));
  const liked = isLiked(currentSong.id);
  const activePreviewIdx =
    previewLyrics.length > 0
      ? previewLyrics.findLastIndex((l) => currentTime + 0.3 >= l.time)
      : -1;

  return (
    <>
      <QueueDrawer isOpen={isQueueOpen} onClose={() => setIsQueueOpen(false)} />
      <LyricsModal />
      <EqualizerModal />
      <SleepTimerModal isOpen={isSleepOpen} onClose={() => setIsSleepOpen(false)} />

      {/* ============================================================== */}
      {/* EXPANDABLE FULL-SCREEN VIBE PLAYER (MOBILE + DESKTOP)          */}
      {/* ============================================================== */}
      <AnimatePresence>
        {isExpandedPlayerOpen && (
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[70] bg-[#0E0E0C] text-[#F5F0E6] flex flex-col justify-between p-5 sm:p-8 lg:px-14 overflow-y-auto select-none"
          >
            {/* Top Bar */}
            <div className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4 shrink-0 border-b border-[#F5F0E6]/10 pb-4">
              <button
                type="button"
                onClick={() => setIsExpandedPlayerOpen(false)}
                className="inline-flex items-center gap-2 text-xs font-mono-spec uppercase tracking-[0.16em] text-[#A8A195] hover:text-[#F5F0E6] transition-colors cursor-pointer"
                title="Minimize player"
              >
                <ChevronDown className="w-5 h-5" />
                <span>Minimize</span>
              </button>

              <div className="text-center min-w-0 flex-1">
                <p className="font-mono-spec text-[10px] uppercase tracking-[0.22em] text-[#E85D2A]">
                  NOW PLAYING // VIBE
                </p>
                <p className="text-xs font-medium text-[#C8C0B2] truncate mt-0.5">
                  {activeVibe ? activeVibe.title : currentSong.album || 'Online Stream'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openLyrics}
                  className="px-2.5 py-1.5 border border-[#F5F0E6]/15 hover:border-[#E85D2A] text-xs font-mono-spec uppercase tracking-wider text-[#F5F0E6] flex items-center gap-1.5 cursor-pointer"
                  title="Full Screen Live Lyrics"
                >
                  <Mic2 className="w-3.5 h-3.5 text-[#E85D2A]" />
                  <span className="hidden sm:inline">Lyrics</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsQueueOpen(true)}
                  className="p-2 border border-[#F5F0E6]/15 hover:border-[#F5F0E6]/40 text-[#C8C0B2] hover:text-[#F5F0E6] cursor-pointer"
                  title="Queue"
                >
                  <ListMusic className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Center Editorial Stage */}
            <div className="max-w-5xl w-full mx-auto my-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Left: Artwork Frame */}
              <div className="lg:col-span-6 flex flex-col items-center">
                <div
                  onClick={openLyrics}
                  className="relative w-64 h-64 sm:w-80 sm:h-80 lg:w-96 lg:h-96 border border-[#F5F0E6]/20 bg-[#151411] p-2.5 cursor-pointer group"
                  title="Tap artwork to open full synchronized lyrics"
                >
                  <motion.img
                    key={currentSong.id}
                    initial={{ opacity: 0.4, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.35 }}
                    src={currentSong.coverUrl}
                    alt={currentSong.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-4 right-4 px-3 py-1.5 bg-[#0E0E0C]/90 border border-[#F5F0E6]/20 font-mono-spec text-[10px] uppercase tracking-wider text-[#E85D2A] flex items-center gap-1.5">
                    <Mic2 className="w-3 h-3" />
                    <span>Tap for Lyrics</span>
                  </div>
                </div>
              </div>

              {/* Right: Metadata, Controls & Live Lyrics Excerpt */}
              <div className="lg:col-span-6 space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    {currentSong.genre && (
                      <p className="font-mono-spec text-[10px] uppercase tracking-[0.2em] text-[#8A8478] mb-2">
                        {currentSong.genre}
                      </p>
                    )}
                    <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#F5F0E6] leading-[1.08] tracking-tight">
                      {currentSong.title}
                    </h2>
                    <p className="font-serif italic text-xl sm:text-2xl text-[#C8C0B2] mt-1">
                      {currentSong.artist}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleLike(currentSong.id)}
                    className="p-2.5 border border-[#F5F0E6]/15 hover:border-[#E85D2A] transition-colors shrink-0 cursor-pointer"
                    title={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                  >
                    <Heart
                      className={`w-5 h-5 ${
                        liked ? 'text-[#E85D2A] fill-[#E85D2A]' : 'text-[#A8A195]'
                      }`}
                    />
                  </button>
                </div>

                {/* Scrubber */}
                <div className="space-y-2">
                  <div className="relative h-1.5 bg-[#F5F0E6]/15 cursor-pointer">
                    <div
                      className="h-full bg-[#E85D2A] transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      value={currentTime}
                      onChange={(e) => seek(Number(e.target.value))}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                  <div className="flex justify-between font-mono-spec text-[11px] text-[#8A8478] tabular-nums">
                    <span>{formatTime(currentTime)}</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                </div>

                {/* Primary Controls */}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={toggleShuffle}
                    className={`p-2 transition-colors cursor-pointer ${
                      isShuffle ? 'text-[#E85D2A]' : 'text-[#8A8478] hover:text-[#F5F0E6]'
                    }`}
                    title="Shuffle"
                  >
                    <Shuffle className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={prevSong}
                    className="p-2 text-[#F5F0E6] hover:text-[#E85D2A] transition-colors cursor-pointer"
                    title="Previous"
                  >
                    <SkipBack className="w-7 h-7 fill-current" />
                  </button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={togglePlay}
                    className="w-16 h-16 rounded-full bg-[#F5F0E6] hover:bg-[#E85D2A] text-[#0E0E0C] flex items-center justify-center transition-colors cursor-pointer"
                    title={isPlaying ? 'Pause' : 'Play'}
                  >
                    {isPlaying ? (
                      <Pause className="w-7 h-7 fill-current" />
                    ) : (
                      <Play className="w-7 h-7 fill-current ml-0.5" />
                    )}
                  </motion.button>

                  <button
                    type="button"
                    onClick={nextSong}
                    className="p-2 text-[#F5F0E6] hover:text-[#E85D2A] transition-colors cursor-pointer"
                    title="Next"
                  >
                    <SkipForward className="w-7 h-7 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={toggleRepeat}
                    className={`relative p-2 transition-colors cursor-pointer ${
                      isRepeat !== 'off' ? 'text-[#E85D2A]' : 'text-[#8A8478] hover:text-[#F5F0E6]'
                    }`}
                    title={`Repeat (${isRepeat})`}
                  >
                    <Repeat className="w-5 h-5" />
                    {isRepeat === 'one' && (
                      <span className="absolute top-1 right-1 text-[9px] font-bold text-[#E85D2A]">1</span>
                    )}
                  </button>
                </div>

                {/* Utility Bar */}
                <div className="flex items-center justify-between pt-2 border-t border-[#F5F0E6]/10 text-xs">
                  <button
                    type="button"
                    onClick={toggleAutoplay}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 border font-mono-spec text-[10px] uppercase tracking-wider cursor-pointer ${
                      isAutoplay
                        ? 'border-[#E85D2A] text-[#E85D2A] bg-[#1D1B17]'
                        : 'border-[#F5F0E6]/15 text-[#8A8478]'
                    }`}
                  >
                    <InfinityIcon className="w-3.5 h-3.5" />
                    <span>Autoplay {isAutoplay ? 'ON' : 'OFF'}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openReliveModal(activeVibe || undefined)}
                      className="p-2 border border-[#F5F0E6]/12 text-[#A8A195] hover:text-[#E85D2A] cursor-pointer"
                      title="Relive Memory"
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={toggleEqualizer}
                      className="p-2 border border-[#F5F0E6]/12 text-[#A8A195] hover:text-[#F5F0E6] cursor-pointer"
                      title="Equalizer"
                    >
                      <Sliders className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsSleepOpen(true)}
                      className={`p-2 border border-[#F5F0E6]/12 cursor-pointer ${
                        remainingSleepSeconds !== null ? 'text-[#E85D2A]' : 'text-[#A8A195] hover:text-[#F5F0E6]'
                      }`}
                      title="Sleep Timer"
                    >
                      <Moon className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Synchronized Live Lyrics Preview */}
                <div
                  onClick={openLyrics}
                  className="border border-[#F5F0E6]/15 bg-[#151411] hover:border-[#E85D2A]/60 p-4 cursor-pointer transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-spec text-[10px] uppercase tracking-[0.18em] text-[#E85D2A] flex items-center gap-1.5">
                      <Mic2 className="w-3.5 h-3.5" />
                      Live Lyrics Preview
                    </span>
                    <span className="font-mono-spec text-[10px] uppercase tracking-wider text-[#A8A195] flex items-center gap-1">
                      <Maximize2 className="w-3 h-3" />
                      Expand
                    </span>
                  </div>

                  {previewLyrics.length > 0 ? (
                    <div className="space-y-1 min-h-[48px]">
                      <p className="font-serif italic text-xl text-[#F5F0E6] leading-snug line-clamp-2">
                        {activePreviewIdx >= 0
                          ? previewLyrics[activePreviewIdx]?.text
                          : previewLyrics[0]?.text}
                      </p>
                      {previewLyrics[activePreviewIdx >= 0 ? activePreviewIdx + 1 : 1] && (
                        <p className="text-xs text-[#8A8478] line-clamp-1">
                          {previewLyrics[activePreviewIdx >= 0 ? activePreviewIdx + 1 : 1]?.text}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-[#8A8478]">
                      Tap to open full-screen synchronized lyrics for this track.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="max-w-5xl w-full mx-auto text-center font-mono-spec text-[10px] uppercase tracking-[0.2em] text-[#5C5850]">
              VIBE • Music for every version of you.
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================================================== */}
      {/* MOBILE COMPACT FLOATING MINI-PLAYER                            */}
      {/* ============================================================== */}
      <div className="md:hidden fixed bottom-2.5 left-2.5 right-2.5 z-50 bg-[#151411]/96 backdrop-blur-md border border-[#F5F0E6]/18 shadow-[0_14px_38px_rgba(0,0,0,0.85)] select-none overflow-hidden">
        {/* Top razor progress indicator */}
        <div className="h-[2px] w-full bg-[#F5F0E6]/12">
          <div
            className="h-full bg-[#E85D2A] transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-2.5 flex items-center justify-between gap-2">
          <div
            onClick={() => setIsExpandedPlayerOpen(true)}
            className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer active:opacity-80"
            title="Expand player"
          >
            <img
              src={currentSong.coverUrl}
              alt={currentSong.title}
              className="w-10 h-10 object-cover border border-[#F5F0E6]/15 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <h4 className="font-semibold text-xs text-[#F5F0E6] truncate leading-tight">
                {currentSong.title}
              </h4>
              <p className="text-[11px] text-[#8A8478] truncate mt-0.5">
                {currentSong.artist}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={openLyrics}
              className={`p-2 transition-colors ${
                isLyricsOpen ? 'text-[#E85D2A]' : 'text-[#8A8478]'
              }`}
              title="Live Lyrics"
            >
              <Mic2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => toggleLike(currentSong.id)}
              className="p-2"
              title={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
            >
              <Heart
                className={`w-4 h-4 ${
                  liked ? 'text-[#E85D2A] fill-[#E85D2A]' : 'text-[#8A8478]'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              className="w-9 h-9 rounded-full bg-[#F5F0E6] text-[#0E0E0C] flex items-center justify-center active:scale-95 transition-transform"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={nextSong}
              className="p-1.5 text-[#A8A195] active:scale-95"
              title="Next"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* DESKTOP DISCREET PERSISTENT BOTTOM PLAYER                      */}
      {/* ============================================================== */}
      <footer className="hidden md:flex fixed bottom-0 left-0 right-0 z-50 h-[82px] bg-[#0E0E0C]/96 backdrop-blur-md border-t border-[#F5F0E6]/12 px-6 lg:px-10 items-center justify-between gap-4 select-none">
        {/* Left: Artwork & Metadata */}
        <div className="flex items-center gap-3.5 w-[30%] min-w-0">
          <button
            type="button"
            onClick={() => setIsExpandedPlayerOpen(true)}
            className="relative group shrink-0 cursor-pointer border border-[#F5F0E6]/15 overflow-hidden"
            title="Expand full-screen VIBE player"
          >
            <img
              src={currentSong.coverUrl}
              alt={currentSong.title}
              className="w-13 h-13 object-cover group-hover:scale-105 transition-transform duration-300"
            />
          </button>

          <div
            className="min-w-0 flex-1 cursor-pointer"
            onClick={() => setIsExpandedPlayerOpen(true)}
          >
            <h4 className="font-semibold text-sm text-[#F5F0E6] truncate hover:text-[#E85D2A] transition-colors leading-snug">
              {currentSong.title}
            </h4>
            <p className="text-xs text-[#8A8478] truncate mt-0.5">
              {currentSong.artist}
              {activeVibe ? ` • ${activeVibe.title}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => toggleLike(currentSong.id)}
            className="p-2 hover:scale-110 active:scale-90 transition-transform shrink-0 cursor-pointer"
            title={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
          >
            <Heart
              className={`w-4 h-4 transition-colors ${
                liked
                  ? 'text-[#E85D2A] fill-[#E85D2A]'
                  : 'text-[#8A8478] hover:text-[#F5F0E6]'
              }`}
            />
          </button>
        </div>

        {/* Center: Playback Controls & Editorial Progress Bar */}
        <div className="flex flex-col items-center justify-center gap-1.5 w-[40%] max-w-[600px]">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={toggleShuffle}
              className={`relative p-1 transition-colors cursor-pointer ${
                isShuffle ? 'text-[#E85D2A]' : 'text-[#8A8478] hover:text-[#F5F0E6]'
              }`}
              title="Enable shuffle"
            >
              <Shuffle className="w-3.5 h-3.5" />
              {isShuffle && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#E85D2A]" />
              )}
            </button>

            <button
              type="button"
              onClick={prevSong}
              className="text-[#A8A195] hover:text-[#F5F0E6] transition-colors cursor-pointer"
              title="Previous"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.94 }}
              onClick={togglePlay}
              className="w-9 h-9 rounded-full bg-[#F5F0E6] hover:bg-[#E85D2A] text-[#0E0E0C] flex items-center justify-center transition-colors cursor-pointer"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </motion.button>

            <button
              type="button"
              onClick={nextSong}
              className="text-[#A8A195] hover:text-[#F5F0E6] transition-colors cursor-pointer"
              title="Next"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={toggleRepeat}
              className={`relative p-1 transition-colors cursor-pointer ${
                isRepeat !== 'off' ? 'text-[#E85D2A]' : 'text-[#8A8478] hover:text-[#F5F0E6]'
              }`}
              title={`Repeat (${isRepeat})`}
            >
              <Repeat className="w-3.5 h-3.5" />
              {isRepeat !== 'off' && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#E85D2A]" />
              )}
              {isRepeat === 'one' && (
                <span className="absolute -top-1 -right-1 text-[9px] font-bold text-[#E85D2A]">1</span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleAutoplay}
              className={`relative p-1 transition-colors cursor-pointer ${
                isAutoplay ? 'text-[#E85D2A]' : 'text-[#8A8478] hover:text-[#F5F0E6]'
              }`}
              title={
                isAutoplay
                  ? `Smart Autoplay ON${autoplayReason ? ` (${autoplayReason})` : ''}`
                  : 'Smart Autoplay OFF'
              }
            >
              <InfinityIcon className="w-3.5 h-3.5" />
              {isAutoplay && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#E85D2A]" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2.5 w-full font-mono-spec text-[10px] text-[#8A8478] tabular-nums">
            <span className="w-9 text-right">{formatTime(currentTime)}</span>
            <div className="relative flex-1 h-[3px] bg-[#F5F0E6]/15 group cursor-pointer flex items-center">
              <div
                className="h-full bg-[#F5F0E6] group-hover:bg-[#E85D2A] transition-colors relative"
                style={{ width: `${progressPct}%` }}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-[#E85D2A] absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
              </div>
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={currentTime}
                onChange={(e) => seek(Number(e.target.value))}
                className="absolute inset-0 w-full h-3 -top-1 opacity-0 cursor-pointer"
              />
            </div>
            <span className="w-9">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Right: Expand, Lyrics, Relive, EQ, Sleep, Queue & Volume */}
        <div className="flex items-center justify-end gap-2 w-[30%]">
          <button
            type="button"
            onClick={() => openReliveModal(activeVibe || undefined)}
            className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#F5F0E6]/15 hover:border-[#E85D2A] text-[#C8C0B2] hover:text-[#E85D2A] font-mono-spec text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
            title="Relive Memory"
          >
            <Sparkles className="w-3 h-3" />
            <span>Relive</span>
          </button>

          <button
            type="button"
            onClick={toggleLyrics}
            className={`p-1.5 transition-colors cursor-pointer ${
              isLyricsOpen ? 'text-[#E85D2A]' : 'text-[#8A8478] hover:text-[#F5F0E6]'
            }`}
            title="Live Lyrics"
          >
            <Mic2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleEqualizer}
            className="p-1.5 text-[#8A8478] hover:text-[#F5F0E6] transition-colors cursor-pointer"
            title="Audio Equalizer"
          >
            <Sliders className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsSleepOpen(true)}
            className={`relative p-1.5 transition-colors cursor-pointer ${
              remainingSleepSeconds !== null
                ? 'text-[#E85D2A]'
                : 'text-[#8A8478] hover:text-[#F5F0E6]'
            }`}
            title="Sleep Timer"
          >
            <Moon className="w-4 h-4" />
            {remainingSleepSeconds !== null && (
              <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#E85D2A]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsQueueOpen(!isQueueOpen)}
            className={`p-1.5 transition-colors cursor-pointer ${
              isQueueOpen ? 'text-[#E85D2A]' : 'text-[#8A8478] hover:text-[#F5F0E6]'
            }`}
            title="Queue"
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsExpandedPlayerOpen(true)}
            className="p-1.5 text-[#8A8478] hover:text-[#E85D2A] transition-colors cursor-pointer"
            title="Full-Screen Player"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-[#F5F0E6]/10">
            <button
              type="button"
              onClick={handleMute}
              className="text-[#8A8478] hover:text-[#F5F0E6] transition-colors cursor-pointer"
              title={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <div className="relative w-20 h-[3px] bg-[#F5F0E6]/15 group cursor-pointer flex items-center">
              <div
                className="h-full bg-[#F5F0E6] group-hover:bg-[#E85D2A] transition-colors"
                style={{ width: `${volPct}%` }}
              />
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setVolume(val);
                  if (val > 0 && isMuted) setIsMuted(false);
                }}
                className="absolute inset-0 w-full h-3 -top-1 opacity-0 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};
