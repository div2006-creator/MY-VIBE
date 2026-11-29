import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Mic2,
  Music,
  Sparkles,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Heart,
  Shuffle,
  Repeat,
  Compass,
} from 'lucide-react';
import { useAudio } from '../context/AudioContext';
import type { LyricLine } from '../types';
import { generateClientAdaptiveLyrics } from '../utils/lyricsEngine';

export const LyricsModal: React.FC = () => {
  const {
    currentSong,
    isLyricsOpen,
    toggleLyrics,
    currentTime,
    duration,
    isPlaying,
    togglePlay,
    nextSong,
    prevSong,
    seek,
    volume,
    setVolume,
    isShuffle,
    toggleShuffle,
    isRepeat,
    toggleRepeat,
    isLiked,
    toggleLike,
  } = useAudio();

  const [lyrics, setLyrics] = useState<LyricLine[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [prevVolume, setPrevVolume] = useState<number>(volume);

  const containerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Fetch or dynamically generate synchronized lyrics
  useEffect(() => {
    if (!currentSong) return;

    let isMounted = true;
    setIsLoading(true);

    // Initial instant fallback
    const instantFallback = generateClientAdaptiveLyrics(
      currentSong.title,
      currentSong.artist,
      currentSong.durationSec || duration || 180,
      currentSong.genre
    );
    setLyrics(instantFallback);

    // Fetch rich synchronized data from backend
    fetch(`/api/songs/${currentSong.id}/lyrics`)
      .then((res) => {
        if (!res.ok) throw new Error('Lyrics fetch failed');
        return res.json();
      })
      .then((data) => {
        if (isMounted && data?.lyrics && Array.isArray(data.lyrics)) {
          setLyrics(data.lyrics);
        }
      })
      .catch(() => {
        // Fallback already assigned
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [currentSong?.id]);

  // Compute active lyric line
  const activeIndex = lyrics.length > 0
    ? Math.max(0, lyrics.findLastIndex((l) => currentTime >= l.time))
    : 0;

  // Auto-scroll keeping active lyric line centered
  useEffect(() => {
    if (!autoScroll || !lineRefs.current[activeIndex]) return;

    lineRefs.current[activeIndex]?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [activeIndex, autoScroll]);

  if (!isLyricsOpen || !currentSong) return null;

  const formatTime = (secs: number) => {
    const s = Math.max(0, Math.floor(secs));
    const mins = Math.floor(s / 60);
    const remainder = s % 60;
    return `${mins}:${remainder.toString().padStart(2, '0')}`;
  };

  const handleLineClick = (time: number) => {
    seek(time);
    setAutoScroll(true);
  };

  const handleToggleMute = () => {
    if (isMuted) {
      setVolume(prevVolume || 0.8);
      setIsMuted(false);
    } else {
      setPrevVolume(volume);
      setVolume(0);
      setIsMuted(true);
    }
  };

  const trackDuration = duration || currentSong.durationSec || 180;
  const progressPercent = Math.min(100, (currentTime / trackDuration) * 100);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center transition-all duration-300 ${
        isFullScreen
          ? 'p-0 bg-black'
          : 'p-3 sm:p-6 bg-black/85 backdrop-blur-2xl'
      }`}
    >
      {/* Dynamic Ambient Glow Backdrop */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-gradient-to-tr from-[#1ed760]/15 via-emerald-600/10 to-teal-900/15 rounded-full blur-[140px] animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-gradient-to-br from-indigo-900/10 via-emerald-950/20 to-black rounded-full blur-[120px]" />
      </div>

      <div
        className={`relative flex flex-col overflow-hidden transition-all duration-300 ${
          isFullScreen
            ? 'w-full h-full bg-[#0a0a0a]'
            : 'w-full max-w-4xl h-[90vh] glass-panel rounded-2xl sm:rounded-3xl border border-white/10 shadow-[0_25px_60px_rgba(0,0,0,0.8)] bg-neutral-950/95'
        }`}
      >
        {/* Header Bar */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.03] shrink-0 z-10 backdrop-blur-md">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src={currentSong.coverUrl}
              alt=""
              aria-label={currentSong.title}
              className={`w-12 h-12 rounded-xl object-cover border border-[#1ed760]/30 shadow-lg shrink-0 ${
                isPlaying ? 'scale-105 transition-transform' : ''
              }`}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Mic2 className="w-3.5 h-3.5 text-[#1ed760]" />
                <span className="text-[11px] uppercase tracking-wider text-[#1ed760] font-extrabold">
                  Synchronized Live Lyrics
                </span>
                {isLoading && (
                  <span className="text-[10px] text-neutral-400 animate-pulse">
                    • syncing...
                  </span>
                )}
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white truncate max-w-xs sm:max-w-md">
                {currentSong.title}
              </h3>
              <p className="text-xs text-[#b3b3b3] truncate">
                {currentSong.artist} • {currentSong.album || 'Single'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Auto-scroll toggle pill */}
            <button
              onClick={() => setAutoScroll((prev) => !prev)}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                autoScroll
                  ? 'bg-[#1ed760]/15 text-[#1ed760] border border-[#1ed760]/30'
                  : 'bg-white/5 text-neutral-400 border border-white/10 hover:text-white'
              }`}
              title={autoScroll ? 'Auto-scroll is on' : 'Click to resume auto-scroll'}
            >
              <Compass className={`w-3.5 h-3.5 ${autoScroll ? 'animate-spin-slow' : ''}`} />
              <span>{autoScroll ? 'Auto-Scroll ON' : 'Sync Scroll'}</span>
            </button>

            {/* Fullscreen Toggle */}
            <button
              onClick={() => setIsFullScreen((prev) => !prev)}
              className="p-2.5 rounded-full text-neutral-400 hover:text-white bg-white/5 hover:bg-white/10 transition-colors"
              title={isFullScreen ? 'Exit Full Screen' : 'Full Screen Stage'}
            >
              {isFullScreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            {/* Close Modal */}
            <button
              onClick={toggleLyrics}
              className="p-2.5 rounded-full text-neutral-400 hover:text-white bg-white/5 hover:bg-white/10 transition-colors"
              title="Close Lyrics"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Synchronized Lyrics Stage */}
        <div
          ref={containerRef}
          onScroll={() => {
            // User can scroll freely
          }}
          className="flex-1 overflow-y-auto px-6 sm:px-12 py-10 space-y-6 sm:space-y-8 text-center scrollbar-thin select-none"
        >
          <div className="py-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold bg-[#1ed760]/10 text-[#1ed760] border border-[#1ed760]/20">
              <Sparkles className="w-3.5 h-3.5" /> Real-time Live Karaoke Sync
            </span>
          </div>

          {lyrics.map((line, idx) => {
            const isActive = idx === activeIndex;
            const isPast = idx < activeIndex;

            return (
              <div
                key={idx}
                ref={(el) => {
                  lineRefs.current[idx] = el;
                }}
                onClick={() => handleLineClick(line.time)}
                className={`group relative py-2.5 px-4 rounded-2xl cursor-pointer transition-all duration-300 ${
                  isActive
                    ? 'bg-white/[0.04] scale-[1.03] sm:scale-105'
                    : 'hover:bg-white/[0.02]'
                }`}
              >
                {/* Timestamp tag on hover */}
                <span className="opacity-0 group-hover:opacity-100 transition-opacity text-[11px] font-mono text-[#1ed760] mr-2 inline-block">
                  [{formatTime(line.time)}]
                </span>

                <p
                  className={`inline leading-relaxed tracking-wide transition-all duration-300 ${
                    isActive
                      ? 'text-2xl sm:text-3xl md:text-4xl font-extrabold text-white drop-shadow-[0_0_25px_rgba(30,215,96,0.5)]'
                      : isPast
                      ? 'text-lg sm:text-xl md:text-2xl font-semibold text-neutral-300 opacity-75'
                      : 'text-base sm:text-lg md:text-xl font-medium text-neutral-500 opacity-40 group-hover:opacity-75'
                  }`}
                >
                  {isActive && (
                    <span className="text-[#1ed760] mr-2">▶</span>
                  )}
                  {line.text}
                </p>
              </div>
            );
          })}

          <div className="pt-10 pb-6 flex items-center justify-center gap-2 text-xs text-neutral-500">
            <Music className="w-4 h-4 text-[#1ed760] animate-pulse" />
            <span>Click any lyric line to jump playback directly to that timestamp</span>
          </div>
        </div>

        {/* Integrated Docked Playback Bar */}
        <div className="px-6 py-4 border-t border-white/10 bg-black/80 backdrop-blur-xl shrink-0 z-10 flex flex-col gap-3">
          {/* Scrubber Slider */}
          <div className="flex items-center gap-3 text-xs text-neutral-400 font-mono">
            <span className="w-10 text-right">{formatTime(currentTime)}</span>
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const clickX = e.clientX - rect.left;
                const ratio = Math.max(0, Math.min(1, clickX / rect.width));
                seek(ratio * trackDuration);
              }}
              className="flex-1 h-2 bg-neutral-800 rounded-full cursor-pointer relative group overflow-hidden"
            >
              <div
                className="h-full bg-[#1ed760] rounded-full transition-all"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="w-10">{formatTime(trackDuration)}</span>
          </div>

          {/* Controls Bottom Row */}
          <div className="flex items-center justify-between gap-4">
            {/* Left: Like & Info */}
            <div className="flex items-center gap-3 min-w-[140px]">
              <button
                onClick={() => toggleLike(currentSong.id)}
                className="p-2 rounded-full hover:bg-white/10 text-neutral-400 hover:text-white transition-all cursor-pointer"
                title={isLiked(currentSong.id) ? 'Unlike' : 'Like'}
              >
                <Heart
                  className={`w-5 h-5 ${
                    isLiked(currentSong.id)
                      ? 'fill-[#1ed760] text-[#1ed760]'
                      : 'text-neutral-400'
                  }`}
                />
              </button>
              <div className="hidden md:block text-xs truncate max-w-[150px]">
                <p className="text-white font-medium truncate">{currentSong.title}</p>
                <p className="text-neutral-400 text-[10px] truncate">{currentSong.artist}</p>
              </div>
            </div>

            {/* Center: Playback Controls */}
            <div className="flex items-center gap-3 sm:gap-4">
              <button
                onClick={toggleShuffle}
                className={`p-2 rounded-full hover:bg-white/10 transition-colors ${
                  isShuffle ? 'text-[#1ed760]' : 'text-neutral-400 hover:text-white'
                }`}
                title="Shuffle"
              >
                <Shuffle className="w-4 h-4" />
              </button>

              <button
                onClick={prevSong}
                className="p-2 rounded-full text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
                title="Previous"
              >
                <SkipBack className="w-5 h-5 fill-current" />
              </button>

              <button
                onClick={togglePlay}
                className="w-11 h-11 rounded-full bg-[#1ed760] text-black flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-lg"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>

              <button
                onClick={nextSong}
                className="p-2 rounded-full text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
                title="Next"
              >
                <SkipForward className="w-5 h-5 fill-current" />
              </button>

              <button
                onClick={toggleRepeat}
                className={`p-2 rounded-full hover:bg-white/10 transition-colors ${
                  isRepeat !== 'off' ? 'text-[#1ed760]' : 'text-neutral-400 hover:text-white'
                }`}
                title={`Repeat: ${isRepeat}`}
              >
                <Repeat className="w-4 h-4" />
              </button>
            </div>

            {/* Right: Volume Slider */}
            <div className="flex items-center gap-2 min-w-[140px] justify-end">
              <button
                onClick={handleToggleMute}
                className="p-1.5 text-neutral-400 hover:text-white transition-colors"
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setVolume(val);
                  if (val > 0 && isMuted) setIsMuted(false);
                }}
                className="w-16 sm:w-20 h-1 accent-[#1ed760] bg-neutral-800 rounded-lg cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
