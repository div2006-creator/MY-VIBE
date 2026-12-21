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
  Mic,
} from 'lucide-react';
import { useAudio } from '../context/AudioContext';
import { useVoiceAssistant } from '../voice/VoiceAssistantManager';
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
  const [isMobilePreviewOpen, setIsMobilePreviewOpen] = useState(false);
  const [previewLyrics, setPreviewLyrics] = useState<LyricLine[]>([]);
  const {
    settings: voiceSettings,
    status: voiceStatus,
    isWakeMonitorRunning,
    isClapMonitorRunning,
    triggerAssistant,
  } = useVoiceAssistant();

  const isMicActive =
    voiceStatus === 'listening' || isWakeMonitorRunning || isClapMonitorRunning;

  // Load synchronized live lyrics preview when mobile preview sheet is open
  useEffect(() => {
    if (!currentSong || !isMobilePreviewOpen) return;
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
  }, [currentSong?.id, isMobilePreviewOpen]);

  useEffect(() => {
    const handleHardwareBack = (e: Event) => {
      if (isMobilePreviewOpen) {
        setIsMobilePreviewOpen(false);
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
  }, [isMobilePreviewOpen, isQueueOpen, isSleepOpen]);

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
      {/* 📱 MOBILE EXPANDED NOW PLAYING PREVIEW + LIVE LYRICS CARD      */}
      {/* ============================================================== */}
      {isMobilePreviewOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-gradient-to-b from-[#1a2e22] via-[#121212] to-black text-white flex flex-col justify-between p-5 pb-7 overflow-y-auto select-none animate-fade-in">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-3 shrink-0">
            <button
              onClick={() => setIsMobilePreviewOpen(false)}
              className="p-2 -ml-2 rounded-full text-white/80 hover:text-white active:scale-95"
              title="Minimize player"
            >
              <ChevronDown className="w-6 h-6" />
            </button>
            <div className="text-center min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#b3b3b3] font-bold">
                Now Playing
              </p>
              <p className="text-xs font-semibold text-white truncate">
                {activeVibe ? activeVibe.title : currentSong.album || 'Auralis Audio'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={openLyrics}
                className="p-2 rounded-full text-[#1ed760] hover:bg-white/10 active:scale-95"
                title="Live Lyrics"
              >
                <Mic2 className="w-5 h-5" />
              </button>
              <button
                onClick={() => setIsQueueOpen(true)}
                className="p-2 rounded-full text-white/80 hover:text-white active:scale-95"
                title="Queue"
              >
                <ListMusic className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Center Artwork (Tap again to open Live Lyrics) */}
          <div className="my-5 flex flex-col items-center">
            <div
              onClick={openLyrics}
              className="relative w-64 h-64 sm:w-72 sm:h-72 rounded-2xl overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.85)] border border-white/10 cursor-pointer active:scale-[0.98] transition-transform"
              title="Tap artwork for full-screen Live Lyrics"
            >
              <img
                src={currentSong.coverUrl}
                alt={currentSong.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md text-[10px] font-bold text-[#1ed760] flex items-center gap-1 border border-white/10">
                <Mic2 className="w-3 h-3" />
                <span>Tap for Lyrics</span>
              </div>
            </div>
          </div>

          {/* Track Metadata + Like + Progress + Controls */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-extrabold text-white truncate leading-tight">
                  {currentSong.title}
                </h2>
                <p className="text-sm text-[#b3b3b3] truncate mt-0.5">
                  {currentSong.artist}
                </p>
              </div>
              <button
                onClick={() => toggleLike(currentSong.id)}
                className="p-2 rounded-full active:scale-90 transition-transform shrink-0"
                title={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
              >
                <Heart
                  className={`w-6 h-6 ${
                    liked ? 'text-[#1ed760] fill-[#1ed760]' : 'text-[#b3b3b3]'
                  }`}
                />
              </button>
            </div>

            {/* Scrubber */}
            <div className="space-y-1.5">
              <div className="relative h-1.5 bg-white/20 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#1ed760] rounded-full"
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
              <div className="flex justify-between text-[11px] text-[#b3b3b3] tabular-nums">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            {/* Main Controls */}
            <div className="flex items-center justify-between px-1">
              <button
                onClick={toggleShuffle}
                className={`p-2 ${isShuffle ? 'text-[#1ed760]' : 'text-[#b3b3b3]'}`}
                title="Shuffle"
              >
                <Shuffle className="w-5 h-5" />
              </button>
              <button
                onClick={prevSong}
                className="p-2 text-white active:scale-95"
                title="Previous"
              >
                <SkipBack className="w-7 h-7 fill-current" />
              </button>
              <button
                onClick={togglePlay}
                className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center shadow-2xl active:scale-95 transition-transform"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <Pause className="w-7 h-7 fill-current" />
                ) : (
                  <Play className="w-7 h-7 fill-current ml-1" />
                )}
              </button>
              <button
                onClick={nextSong}
                className="p-2 text-white active:scale-95"
                title="Next"
              >
                <SkipForward className="w-7 h-7 fill-current" />
              </button>
              <button
                onClick={toggleRepeat}
                className={`relative p-2 ${isRepeat !== 'off' ? 'text-[#1ed760]' : 'text-[#b3b3b3]'}`}
                title={`Repeat (${isRepeat})`}
              >
                <Repeat className="w-5 h-5" />
                {isRepeat === 'one' && (
                  <span className="absolute top-1 right-1 text-[9px] font-bold text-[#1ed760]">1</span>
                )}
              </button>
            </div>

            {/* Utility Row */}
            <div className="flex items-center justify-between pt-1 text-xs text-[#b3b3b3]">
              <button
                onClick={toggleAutoplay}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full ${
                  isAutoplay ? 'bg-[#1ed760]/15 text-[#1ed760]' : 'bg-white/5 text-[#b3b3b3]'
                }`}
              >
                <InfinityIcon className="w-3.5 h-3.5" />
                <span>Autoplay {isAutoplay ? 'ON' : 'OFF'}</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => triggerAssistant('mic')}
                  className={`p-2 rounded-full ${
                    voiceStatus === 'listening'
                      ? 'bg-[#1ed760] text-black animate-pulse'
                      : voiceSettings.enabled
                        ? 'bg-[#1ed760]/15 text-[#1ed760]'
                        : 'bg-white/5 text-[#b3b3b3]'
                  }`}
                  title="VIBE Voice Assistant"
                >
                  <Mic className="w-4 h-4" />
                </button>
                <button
                  onClick={toggleEqualizer}
                  className="p-2 rounded-full bg-white/5 text-[#b3b3b3] hover:text-white"
                  title="Equalizer"
                >
                  <Sliders className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsSleepOpen(true)}
                  className={`p-2 rounded-full bg-white/5 ${
                    remainingSleepSeconds !== null ? 'text-[#1ed760]' : 'text-[#b3b3b3]'
                  }`}
                  title="Sleep Timer"
                >
                  <Moon className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Live Lyrics Preview Card (Tap to Expand Full Live Lyrics) */}
            <div
              onClick={openLyrics}
              className="mt-2 rounded-2xl bg-gradient-to-br from-[#1db954]/25 via-[#181818] to-[#121212] border border-[#1ed760]/25 p-4 cursor-pointer active:scale-[0.99] transition-all space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mic2 className="w-4 h-4 text-[#1ed760]" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                    Live Lyrics
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1ed760] bg-black/40 px-2.5 py-1 rounded-full">
                  <Maximize2 className="w-3 h-3" />
                  <span>Expand</span>
                </span>
              </div>

              {previewLyrics.length > 0 ? (
                <div className="space-y-1.5 min-h-[56px]">
                  <p className="text-base font-extrabold text-white leading-snug line-clamp-2">
                    {activePreviewIdx >= 0
                      ? previewLyrics[activePreviewIdx]?.text
                      : previewLyrics[0]?.text}
                  </p>
                  {previewLyrics[activePreviewIdx >= 0 ? activePreviewIdx + 1 : 1] && (
                    <p className="text-xs font-medium text-white/60 line-clamp-1">
                      {previewLyrics[activePreviewIdx >= 0 ? activePreviewIdx + 1 : 1]?.text}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#b3b3b3]">
                  Tap here to view full-length synchronized live lyrics for this track
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 📱 MOBILE VIEW: SLEEK FLOATING MINI-PLAYER                     */}
      {/* ============================================================== */}
      <div className="md:hidden fixed bottom-2.5 left-2.5 right-2.5 z-50 bg-[#181818]/95 backdrop-blur-xl border border-white/10 rounded-xl p-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.85)] select-none">
        <div className="flex items-center justify-between gap-2">
          <div
            onClick={() => setIsMobilePreviewOpen(true)}
            className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer active:opacity-80"
            title="Tap to open player preview & live lyrics"
          >
            <img
              src={currentSong.coverUrl}
              alt={currentSong.title}
              className="w-11 h-11 rounded-md object-cover shrink-0 shadow-md"
            />
            <div className="min-w-0 flex-1">
              <h4 className="font-bold text-xs text-white truncate leading-tight">
                {currentSong.title}
              </h4>
              <p className="text-[11px] text-[#b3b3b3] truncate mt-0.5">
                {currentSong.artist}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => triggerAssistant('mic')}
              className={`p-2 rounded-full active:scale-90 transition-transform ${
                voiceStatus === 'listening'
                  ? 'bg-[#1ed760] text-black animate-pulse'
                  : isMicActive
                    ? 'text-[#1ed760]'
                    : 'text-[#b3b3b3] hover:text-white'
              }`}
              title="VIBE Voice Assistant"
            >
              <Mic className="w-4 h-4" />
            </button>
            <button
              onClick={openLyrics}
              className={`p-2 rounded-full active:scale-90 transition-transform ${
                isLyricsOpen ? 'text-[#1ed760]' : 'text-[#b3b3b3] hover:text-white'
              }`}
              title="Live Lyrics"
            >
              <Mic2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => toggleLike(currentSong.id)}
              className="p-2 active:scale-90 transition-transform"
              title={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
            >
              <Heart
                className={`w-4 h-4 transition-all ${
                  liked ? 'text-[#1ed760] fill-[#1ed760]' : 'text-[#b3b3b3]'
                }`}
              />
            </button>
            <button
              onClick={prevSong}
              className="p-1.5 text-[#b3b3b3] hover:text-white active:scale-95"
              title="Previous"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>
            <button
              onClick={togglePlay}
              className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center active:scale-95 transition-transform shadow-md"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              onClick={nextSong}
              className="p-1.5 text-[#b3b3b3] hover:text-white active:scale-95"
              title="Next"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
          </div>
        </div>

        {/* Thin Mobile Progress Bar */}
        <div className="mt-2 flex items-center gap-2 text-[10px] text-[#a7a7a7] tabular-nums">
          <span className="w-8 text-right">{formatTime(currentTime)}</span>
          <div className="relative flex-1 h-1 bg-white/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1ed760] rounded-full"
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
          <span className="w-8">{formatTime(duration)}</span>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 💻 DESKTOP VIEW: STREAMING PLAYBACK BAR                        */}
      {/* ============================================================== */}
      <footer className="hidden md:flex fixed bottom-0 left-0 right-0 z-50 h-[84px] bg-black border-t border-white/[0.06] px-4 items-center justify-between gap-4 select-none">
        {/* Left: Track Artwork, Metadata & Like Button */}
        <div className="flex items-center gap-3.5 w-[30%] min-w-0">
          <div className="relative group shrink-0 cursor-pointer" onClick={togglePlay}>
            <img
              src={currentSong.coverUrl}
              alt={currentSong.title}
              className="w-14 h-14 rounded-md object-cover shadow-lg bg-[#282828]"
            />
          </div>

          <div className="min-w-0 flex-1">
            <h4 className="font-semibold text-sm text-white truncate hover:underline leading-snug">
              {currentSong.title}
            </h4>
            <p className="text-xs text-[#b3b3b3] truncate mt-0.5">
              {currentSong.artist}
              {activeVibe ? ` • 📍 ${activeVibe.title}` : ''}
            </p>
          </div>

          <button
            onClick={() => toggleLike(currentSong.id)}
            className="p-2 rounded-full hover:scale-110 active:scale-90 transition-all shrink-0 cursor-pointer"
            title={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
          >
            <Heart
              className={`w-4 h-4 transition-colors ${
                liked
                  ? 'text-[#1ed760] fill-[#1ed760]'
                  : 'text-[#b3b3b3] hover:text-white'
              }`}
            />
          </button>
        </div>

        {/* Center: Playback Controls & Progress Bar */}
        <div className="flex flex-col items-center justify-center gap-1.5 w-[40%] max-w-[620px]">
          <div className="flex items-center gap-5">
            <button
              onClick={toggleShuffle}
              className={`relative p-1 transition-colors cursor-pointer ${
                isShuffle ? 'text-[#1ed760]' : 'text-[#b3b3b3] hover:text-white'
              }`}
              title="Enable shuffle"
            >
              <Shuffle className="w-4 h-4" />
              {isShuffle && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1ed760]" />
              )}
            </button>

            <button
              onClick={prevSong}
              className="text-[#b3b3b3] hover:text-white transition-colors cursor-pointer"
              title="Previous"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>

            <button
              onClick={togglePlay}
              className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition-transform shadow-md cursor-pointer"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              onClick={nextSong}
              className="text-[#b3b3b3] hover:text-white transition-colors cursor-pointer"
              title="Next"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>

            <button
              onClick={toggleRepeat}
              className={`relative p-1 transition-colors cursor-pointer ${
                isRepeat !== 'off' ? 'text-[#1ed760]' : 'text-[#b3b3b3] hover:text-white'
              }`}
              title={`Repeat (${isRepeat})`}
            >
              <Repeat className="w-4 h-4" />
              {isRepeat !== 'off' && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1ed760]" />
              )}
              {isRepeat === 'one' && (
                <span className="absolute -top-1 -right-1 text-[9px] font-bold text-[#1ed760]">
                  1
                </span>
              )}
            </button>

            <button
              onClick={toggleAutoplay}
              className={`relative p-1 transition-colors cursor-pointer ${
                isAutoplay ? 'text-[#1ed760]' : 'text-[#b3b3b3] hover:text-white'
              }`}
              title={
                isAutoplay
                  ? `Smart Autoplay ON${autoplayReason ? ` (${autoplayReason})` : ''}`
                  : 'Smart Autoplay OFF (click to auto-play tracks matching your listening activity)'
              }
            >
              <InfinityIcon className="w-4 h-4" />
              {isAutoplay && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1ed760]" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2.5 w-full text-[11px] text-[#a7a7a7] tabular-nums">
            <span className="w-9 text-right">{formatTime(currentTime)}</span>
            <div className="relative flex-1 h-1 bg-white/20 rounded-full group cursor-pointer flex items-center">
              <div
                className="h-full bg-white group-hover:bg-[#1ed760] rounded-full transition-colors relative"
                style={{ width: `${progressPct}%` }}
              >
                <span className="w-3 h-3 rounded-full bg-white shadow-md absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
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

        {/* Right: Mic, Lyrics, EQ, Sleep, Queue, Relive & Volume */}
        <div className="flex items-center justify-end gap-2.5 w-[30%]">
          <button
            type="button"
            onClick={() => triggerAssistant('mic')}
            className={`relative p-1.5 rounded-full transition-colors cursor-pointer ${
              voiceStatus === 'listening'
                ? 'bg-[#1ed760] text-black animate-pulse'
                : isMicActive
                  ? 'text-[#1ed760]'
                  : 'text-[#b3b3b3] hover:text-white'
            }`}
            title={
              voiceSettings.enabled
                ? 'Speak to VIBE Assistant'
                : 'VIBE Voice Assistant (OFF — tap to enable)'
            }
          >
            <Mic className="w-4 h-4" />
            {isMicActive && voiceStatus !== 'listening' && (
              <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1ed760]" />
            )}
          </button>

          <button
            onClick={() => openReliveModal(activeVibe || undefined)}
            className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1f1f1f] hover:bg-[#2a2a2a] text-[#1ed760] text-[11px] font-semibold transition-all cursor-pointer"
            title="Relive Memory"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Relive</span>
          </button>

          <button
            onClick={toggleLyrics}
            className={`relative p-1.5 transition-colors cursor-pointer ${
              isLyricsOpen ? 'text-[#1ed760]' : 'text-[#b3b3b3] hover:text-white'
            }`}
            title="Live Lyrics"
          >
            <Mic2 className="w-4 h-4" />
            {isLyricsOpen && (
              <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1ed760]" />
            )}
          </button>

          <button
            onClick={toggleEqualizer}
            className="p-1.5 text-[#b3b3b3] hover:text-white transition-colors cursor-pointer"
            title="Audio Equalizer"
          >
            <Sliders className="w-4 h-4" />
          </button>

          <button
            onClick={() => setIsSleepOpen(true)}
            className={`relative p-1.5 transition-colors cursor-pointer ${
              remainingSleepSeconds !== null
                ? 'text-[#1ed760]'
                : 'text-[#b3b3b3] hover:text-white'
            }`}
            title="Sleep Timer"
          >
            <Moon className="w-4 h-4" />
            {remainingSleepSeconds !== null && (
              <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-[#1ed760]" />
            )}
          </button>

          <button
            onClick={() => setIsQueueOpen(!isQueueOpen)}
            className={`p-1.5 transition-colors cursor-pointer ${
              isQueueOpen ? 'text-[#1ed760]' : 'text-[#b3b3b3] hover:text-white'
            }`}
            title="Queue"
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 pl-1">
            <button
              onClick={handleMute}
              className="text-[#b3b3b3] hover:text-white transition-colors cursor-pointer"
              title={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-[#b3b3b3]" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <div className="relative w-24 h-1 bg-white/20 rounded-full group cursor-pointer flex items-center">
              <div
                className="h-full bg-white group-hover:bg-[#1ed760] rounded-full transition-colors relative"
                style={{ width: `${volPct}%` }}
              >
                <span className="w-3 h-3 rounded-full bg-white shadow-md absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
              </div>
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
