import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import type { Song, Vibe } from '../types';
import { useAuth } from './AuthContext';

interface AudioContextType {
  currentSong: Song | null;
  isPlaying: boolean;
  queue: Song[];
  currentIndex: number;
  currentTime: number;
  duration: number;
  volume: number;
  isShuffle: boolean;
  isRepeat: 'off' | 'all' | 'one';
  isAutoplay: boolean;
  autoplayReason: string | null;
  recommendedSongs: Song[];
  activeVibe: Vibe | null;
  isReliveModalOpen: boolean;
  isLyricsOpen: boolean;
  isEqualizerOpen: boolean;
  eqPreset: string;
  sleepTimerMinutes: number | null;
  remainingSleepSeconds: number | null;
  playSong: (song: Song, vibe?: Vibe, playlist?: Song[]) => void;
  playVibe: (vibe: Vibe, startSongIndex?: number) => void;
  playPersonalizedMix: (startIndex?: number) => Promise<void>;
  refreshRecommendations: (seedSongId?: string) => Promise<void>;
  togglePlay: () => void;
  pausePlayback: () => void;
  resumePlayback: () => void;
  nextSong: () => void;
  prevSong: () => void;
  seek: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  toggleAutoplay: () => void;
  openReliveModal: (vibe?: Vibe) => void;
  closeReliveModal: () => void;
  toggleLyrics: () => void;
  openLyrics: () => void;
  closeLyrics: () => void;
  toggleEqualizer: () => void;
  setEqPreset: (preset: string) => void;
  startSleepTimer: (minutes: number) => void;
  cancelSleepTimer: () => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  likedSongIds: string[];
  toggleLike: (songId: string) => Promise<boolean>;
  isLiked: (songId: string) => boolean;
}

const AudioContext = createContext<AudioContextType | undefined>(undefined);

const getLikedStorageKey = (userId?: string | null) =>
  userId ? `vibe_liked_song_ids_${userId}` : 'vibe_liked_song_ids_guest';

const getAccountKey = (userObj?: { id?: string; email?: string; name?: string } | null): string => {
  if (userObj) {
    const raw = userObj.email || userObj.name || userObj.id;
    if (raw) return raw.trim().toLowerCase();
  }
  try {
    const cached = localStorage.getItem('vibe_user');
    if (cached) {
      const parsed = JSON.parse(cached);
      const raw = parsed.email || parsed.name || parsed.id;
      if (raw) return String(raw).trim().toLowerCase();
    }
  } catch {}
  return 'guest';
};

interface LikedSongRef {
  id: string;
  title: string;
  artist: string;
}

const getLikedSnapshotKey = (accountKey: string) => `vibe_liked_snapshot_${accountKey}`;
const getUnlikedKey = (accountKey: string) => `vibe_unliked_songs_${accountKey}`;

const getAutoplayStorageKey = (userId?: string | null) =>
  userId ? `vibe_autoplay_${userId}` : 'vibe_autoplay_guest';

const extractGenreWords = (genre?: string | null): string[] => {
  if (!genre) return [];
  return genre
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);
};

const getClientGenreCluster = (genre?: string | null): string => {
  const g = (genre || '').toLowerCase();
  if (g.includes('devotional') || g.includes('bhajan') || g.includes('vedic')) return 'devotional';
  if (g.includes('haryanvi') || g.includes('drill')) return 'haryanvi_drill';
  if (g.includes('punjabi')) return 'punjabi';
  if (g.includes('bollywood') || g.includes('sufi') || g.includes('romantic') || g.includes('acoustic') || g.includes('melodic')) return 'bollywood_soul';
  if (g.includes('pop') || g.includes('synth') || g.includes('r&b') || g.includes('indie') || g.includes('disco')) return 'global_pop';
  return 'general';
};

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token } = useAuth();
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [queue, setQueue] = useState<Song[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [isShuffle, setIsShuffle] = useState(false);
  const [isRepeat, setIsRepeat] = useState<'off' | 'all' | 'one'>('off');
  const [isAutoplay, setIsAutoplay] = useState<boolean>(() => {
    try {
      let activeUserId = user?.id;
      if (!activeUserId) {
        const cached = localStorage.getItem('vibe_user');
        if (cached) activeUserId = JSON.parse(cached).id;
      }
      const saved = localStorage.getItem(getAutoplayStorageKey(activeUserId));
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [autoplayReason, setAutoplayReason] = useState<string | null>(null);
  const [recommendedSongs, setRecommendedSongs] = useState<Song[]>([]);
  const [activeVibe, setActiveVibe] = useState<Vibe | null>(null);
  const [isReliveModalOpen, setIsReliveModalOpen] = useState(false);
  const [isLyricsOpen, setIsLyricsOpen] = useState(false);
  const [isEqualizerOpen, setIsEqualizerOpen] = useState(false);
  const [eqPreset, setEqPresetState] = useState('Balanced Ambient');

  // User-Scoped Liked Songs Management
  const [likedSongIds, setLikedSongIds] = useState<string[]>(() => {
    try {
      const accountKey = getAccountKey(user);
      let activeUserId = user?.id;
      if (!activeUserId) {
        const cached = localStorage.getItem('vibe_user');
        if (cached) activeUserId = JSON.parse(cached).id;
      }
      const idKey = getLikedStorageKey(activeUserId);
      const acctKey = getLikedStorageKey(accountKey);
      const fromAcct = localStorage.getItem(acctKey);
      const fromId = localStorage.getItem(idKey);
      const parsedAcct: string[] = fromAcct ? JSON.parse(fromAcct) : [];
      const parsedId: string[] = fromId ? JSON.parse(fromId) : [];
      const combined = Array.from(new Set([...parsedAcct, ...parsedId]));
      return combined;
    } catch {
      return [];
    }
  });

  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);
  const [remainingSleepSeconds, setRemainingSleepSeconds] = useState<number | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Synchronized state references to prevent stale closure bugs in HTML5 audio listeners
  const queueRef = useRef<Song[]>([]);
  const currentIndexRef = useRef<number>(0);
  const currentSongRef = useRef<Song | null>(null);
  const isPlayingRef = useRef<boolean>(false);
  const isShuffleRef = useRef<boolean>(false);
  const isRepeatRef = useRef<'off' | 'all' | 'one'>('off');
  const isAutoplayRef = useRef<boolean>(isAutoplay);
  const activeVibeRef = useRef<Vibe | null>(null);
  const allSongsRef = useRef<Song[]>([]);
  const likedSongIdsRef = useRef<string[]>(likedSongIds);
  const sessionPlayedIdsRef = useRef<string[]>([]);
  const sessionSkippedIdsRef = useRef<string[]>([]);
  const playHistoryStackRef = useRef<Song[]>([]);
  const shuffledVisitedIndicesRef = useRef<Set<number>>(new Set());
  const activePlaySessionRef = useRef<{ songId: string; vibeId?: string; logged: boolean }>({
    songId: '',
    logged: false,
  });
  const isAutoLoadingNextRef = useRef<boolean>(false);
  const isPrefetchingBufferRef = useRef<boolean>(false);
  const consecutiveErrorsRef = useRef<number>(0);
  const isUnmountingRef = useRef<boolean>(false);
  const hasLoggedInitialStandbyRef = useRef<boolean>(false);
  const handleSongEndedRef = useRef<() => void>(() => {});
  const nextSongRef = useRef<(isManual?: boolean) => void>(() => {});
  const prevSongRef = useRef<() => void>(() => {});
  const togglePlayRef = useRef<() => void>(() => {});
  const seekRef = useRef<(secs: number) => void>(() => {});

  useEffect(() => { queueRef.current = queue; }, [queue]);
  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);
  useEffect(() => { currentSongRef.current = currentSong; }, [currentSong]);
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { isShuffleRef.current = isShuffle; }, [isShuffle]);
  useEffect(() => { isRepeatRef.current = isRepeat; }, [isRepeat]);
  useEffect(() => { isAutoplayRef.current = isAutoplay; }, [isAutoplay]);
  useEffect(() => { activeVibeRef.current = activeVibe; }, [activeVibe]);
  useEffect(() => { likedSongIdsRef.current = likedSongIds; }, [likedSongIds]);

  const buildLocalActivityQueue = (seedSong: Song | null, excludeIds: string[] = [], limit = 20): Song[] => {
    const catalog = allSongsRef.current;
    if (catalog.length === 0) return [];
    const excludeSet = new Set([...excludeIds, ...sessionSkippedIdsRef.current]);
    if (seedSong) excludeSet.add(seedSong.id);

    const likedSet = new Set(likedSongIdsRef.current);
    const likedArtists = new Set(
      catalog.filter((s) => likedSet.has(s.id)).map((s) => s.artist.toLowerCase())
    );
    const seedTokens = seedSong ? new Set(extractGenreWords(seedSong.genre)) : new Set<string>();
    const seedCluster = seedSong ? getClientGenreCluster(seedSong.genre) : '';

    const scored = catalog
      .filter((s) => !excludeSet.has(s.id))
      .map((s) => {
        let score = Math.random() * 2;
        if (likedSet.has(s.id)) score += 3;
        if (likedArtists.has(s.artist.toLowerCase())) score += 4.5;
        if (seedSong) {
          const candCluster = getClientGenreCluster(s.genre);
          if (s.artist.toLowerCase() === seedSong.artist.toLowerCase()) score += 7.5;
          if (s.genre && seedSong.genre && s.genre.toLowerCase() === seedSong.genre.toLowerCase()) {
            score += 11;
          } else if (candCluster === seedCluster && seedCluster !== 'general') {
            score += 8;
          } else {
            for (const w of extractGenreWords(s.genre)) {
              if (seedTokens.has(w)) score += 3.5;
            }
          }
        }
        return { song: s, score };
      })
      .sort((a, b) => b.score - a.score);

    return scored.slice(0, limit).map((item) => item.song);
  };

  const fetchRecommendationsFromApi = async (
    seedSongId?: string,
    excludeIds: string[] = [],
    limit = 25
  ): Promise<{ tracks: Song[]; reason: string | null }> => {
    const activeToken = token || localStorage.getItem('vibe_token');
    const params = new URLSearchParams();
    if (seedSongId) params.set('seedSongId', seedSongId);
    if (excludeIds.length > 0) params.set('excludeIds', excludeIds.slice(-30).join(','));
    if (sessionSkippedIdsRef.current.length > 0) {
      params.set('skippedIds', sessionSkippedIdsRef.current.slice(-20).join(','));
    }
    params.set('limit', String(limit));

    try {
      const res = await fetch(`/api/songs/recommendations?${params.toString()}`, {
        headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
      });
      if (!res.ok) throw new Error('Failed to fetch recommendations');
      const data = await res.json();
      if (Array.isArray(data?.tracks)) {
        return { tracks: data.tracks, reason: data.reason || null };
      }
    } catch (err) {
      console.warn('Smart recommendations API fallback:', err);
    }
    return { tracks: [], reason: null };
  };

  const refreshRecommendations = async (seedSongId?: string) => {
    const { tracks, reason } = await fetchRecommendationsFromApi(seedSongId, [], 24);
    if (tracks.length > 0) {
      setRecommendedSongs(tracks);
      if (reason) setAutoplayReason(reason);
    } else if (allSongsRef.current.length > 0) {
      setRecommendedSongs(buildLocalActivityQueue(currentSongRef.current, [], 20));
    }
  };

  const ensureUpcomingBuffer = async () => {
    if (!isAutoplayRef.current || isRepeatRef.current === 'one' || isPrefetchingBufferRef.current) return;
    const remainingAhead = queueRef.current.length - 1 - currentIndexRef.current;
    if (remainingAhead > 2) return;

    const seedSong = queueRef.current[queueRef.current.length - 1] || currentSongRef.current;
    if (!seedSong) return;

    isPrefetchingBufferRef.current = true;
    try {
      const excludeIds = Array.from(
        new Set([...sessionPlayedIdsRef.current, ...queueRef.current.map((s) => s.id)])
      );
      const { tracks, reason } = await fetchRecommendationsFromApi(seedSong.id, excludeIds, 15);
      if (reason) setAutoplayReason(reason);

      const candidates =
        tracks.length > 0 ? tracks : buildLocalActivityQueue(seedSong, excludeIds, 15);
      if (candidates.length === 0) return;

      const existingIds = new Set(queueRef.current.map((s) => s.id));
      const additions = candidates.filter((t) => !existingIds.has(t.id));
      if (additions.length > 0) {
        setQueue((prev) => {
          const prevIds = new Set(prev.map((s) => s.id));
          const unique = additions.filter((a) => !prevIds.has(a.id));
          const updated = [...prev, ...unique];
          queueRef.current = updated;
          return updated;
        });
      }
    } finally {
      isPrefetchingBufferRef.current = false;
    }
  };

  useEffect(() => {
    isUnmountingRef.current = false;
    const audio = new Audio();
    audio.volume = volume;

    audio.addEventListener('playing', () => {
      consecutiveErrorsRef.current = 0;
      if (!isUnmountingRef.current) setIsPlaying(true);
    });

    // Keep React playback state synced when OS interruptions (calls, headset unplug, media keys) pause audio
    audio.addEventListener('pause', () => {
      if (isUnmountingRef.current || audio.ended) return;
      if (audio.readyState === 0 && audio.currentTime === 0) return;
      setIsPlaying(false);
    });

    audio.addEventListener('timeupdate', () => {
      const curr = audio.currentTime;
      setCurrentTime(curr);

      // Only count a play toward positive listening activity after >= 10s or >= 35% of track
      const session = activePlaySessionRef.current;
      const trackDur = audio.duration || currentSongRef.current?.durationSec || 180;
      const threshold = Math.min(10, Math.max(4, trackDur * 0.35));
      if (session.songId && !session.logged && curr >= threshold) {
        session.logged = true;
        hasLoggedInitialStandbyRef.current = true;
        logListenHistory(session.songId, session.vibeId);
        // Ensure upcoming autoplay buffer is stocked before song finishes
        ensureUpcomingBuffer();
      }
    });

    audio.addEventListener('loadedmetadata', () => {
      setDuration(audio.duration || 0);
    });

    // 🎵 AUTO PLAY NEXT SONG WHEN PREVIOUS SONG FINISHES
    audio.addEventListener('ended', () => {
      const session = activePlaySessionRef.current;
      if (session.songId && !session.logged) {
        session.logged = true;
        logListenHistory(session.songId, session.vibeId);
      }
      handleSongEndedRef.current();
    });

    // Safe auto-advance only if the active stream truly failed while trying to play
    audio.addEventListener('error', () => {
      if (isUnmountingRef.current || !audio.error || !isPlayingRef.current) return;
      const failedSrc = audio.src;
      if (!failedSrc || consecutiveErrorsRef.current >= 3) {
        setIsPlaying(false);
        return;
      }
      consecutiveErrorsRef.current += 1;
      console.warn('Stream error detected, advancing to next track...');
      setTimeout(() => {
        if (!isUnmountingRef.current && audio.src === failedSrc && isPlayingRef.current) {
          nextSongRef.current(false);
        }
      }, 900);
    });

    audioRef.current = audio;

    // Pre-seed catalog & personalized standby track
    Promise.all([
      fetch('/api/songs').then((r) => r.json()).catch(() => []),
      fetchRecommendationsFromApi(undefined, [], 25),
    ])
      .then(([songs, rec]) => {
        if (Array.isArray(songs) && songs.length > 0) {
          allSongsRef.current = songs;
        }
        const preferredList = rec.tracks.length > 0 ? rec.tracks : songs;
        if (rec.tracks.length > 0) {
          setRecommendedSongs(rec.tracks);
          if (rec.reason) setAutoplayReason(rec.reason);
        }

        if (Array.isArray(preferredList) && preferredList.length > 0) {
          setQueue((prevQ) => (prevQ.length > 0 ? prevQ : preferredList));
          setCurrentSong((prev) => {
            if (prev) return prev;
            const initial = preferredList[0];
            audio.src = initial.audioUrl;
            activePlaySessionRef.current = { songId: initial.id, logged: false };
            return initial;
          });
        }
      })
      .catch(() => {});

    const handleFocusLost = () => {
      if (!audio.paused) {
        audio.pause();
        setIsPlaying(false);
      }
    };
    window.addEventListener('vibe_audio_focus_lost', handleFocusLost);

    return () => {
      isUnmountingRef.current = true;
      window.removeEventListener('vibe_audio_focus_lost', handleFocusLost);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Close open audio overlays first on Android hardware Back button press
  useEffect(() => {
    const handleHardwareBack = (e: Event) => {
      if (isLyricsOpen) {
        setIsLyricsOpen(false);
        e.preventDefault();
        return;
      }
      if (isEqualizerOpen) {
        setIsEqualizerOpen(false);
        e.preventDefault();
        return;
      }
      if (isReliveModalOpen) {
        setIsReliveModalOpen(false);
        e.preventDefault();
      }
    };
    window.addEventListener('vibe_hardware_back', handleHardwareBack);
    return () => window.removeEventListener('vibe_hardware_back', handleHardwareBack);
  }, [isLyricsOpen, isEqualizerOpen, isReliveModalOpen]);

  // Sync OS / Lock-Screen / Headphone MediaSession Controls
  useEffect(() => {
    if (!currentSong || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentSong.title,
        artist: currentSong.artist,
        album: currentSong.album || 'Auralis',
        artwork: currentSong.coverUrl
          ? [{ src: currentSong.coverUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      });
      navigator.mediaSession.setActionHandler('play', () => togglePlayRef.current());
      navigator.mediaSession.setActionHandler('pause', () => togglePlayRef.current());
      navigator.mediaSession.setActionHandler('nexttrack', () => nextSongRef.current(true));
      navigator.mediaSession.setActionHandler('previoustrack', () => prevSongRef.current());
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          seekRef.current(details.seekTime);
        }
      });
    } catch {
      // Ignore unsupported mediaSession actions
    }
  }, [currentSong?.id]);

  // Re-sync personalized recommendations & autoplay preference when user/account changes
  useEffect(() => {
    let activeUserId = user?.id;
    if (!activeUserId) {
      try {
        const cached = localStorage.getItem('vibe_user');
        if (cached) activeUserId = JSON.parse(cached).id;
      } catch {}
    }

    try {
      const savedAuto = localStorage.getItem(getAutoplayStorageKey(activeUserId));
      setIsAutoplay(savedAuto === null ? true : savedAuto === 'true');
    } catch {
      setIsAutoplay(true);
    }

    fetchRecommendationsFromApi(undefined, [], 25).then(({ tracks, reason }) => {
      if (tracks.length > 0) {
        setRecommendedSongs(tracks);
        if (reason) setAutoplayReason(reason);

        if (!isPlayingRef.current && audioRef.current) {
          setQueue(tracks);
          queueRef.current = tracks;
          setCurrentIndex(0);
          currentIndexRef.current = 0;
          setCurrentSong(tracks[0]);
          audioRef.current.src = tracks[0].audioUrl;
          hasLoggedInitialStandbyRef.current = false;
        }
      }
    });
  }, [user?.id, token]);

  const handleSongEnded = () => {
    const repeatMode = isRepeatRef.current;
    if (repeatMode === 'one') {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().then(() => {
          setIsPlaying(true);
        }).catch(console.warn);
      }
    } else {
      nextSongRef.current(false);
    }
  };
  handleSongEndedRef.current = handleSongEnded;

  const trackSessionPlay = (songId: string) => {
    const updated = [...sessionPlayedIdsRef.current.filter((id) => id !== songId), songId].slice(-30);
    sessionPlayedIdsRef.current = updated;
  };

  const pushToPlayHistory = (song: Song | null) => {
    if (!song) return;
    const stack = playHistoryStackRef.current;
    if (stack[stack.length - 1]?.id !== song.id) {
      playHistoryStackRef.current = [...stack, song].slice(-40);
    }
  };

  const playSong = (song: Song, vibe?: Vibe, playlist?: Song[]) => {
    // Tapping the exact same currently playing song brings up Live Lyrics without restarting audio
    if (currentSongRef.current?.id === song.id && isPlayingRef.current) {
      setIsLyricsOpen(true);
      return;
    }

    if (currentSongRef.current && currentSongRef.current.id !== song.id) {
      pushToPlayHistory(currentSongRef.current);
    }

    trackSessionPlay(song.id);
    // Remove from skipped list if user explicitly picks this track
    sessionSkippedIdsRef.current = sessionSkippedIdsRef.current.filter((id) => id !== song.id);
    shuffledVisitedIndicesRef.current = new Set();
    hasLoggedInitialStandbyRef.current = true;
    activePlaySessionRef.current = { songId: song.id, vibeId: vibe?.id, logged: true };

    if (vibe) {
      setActiveVibe(vibe);
      activeVibeRef.current = vibe;
    } else if (!playlist) {
      setActiveVibe(null);
      activeVibeRef.current = null;
    }

    if (playlist && playlist.length > 0) {
      setQueue(playlist);
      queueRef.current = playlist;
      const idx = playlist.findIndex((s) => s.id === song.id);
      const chosenIdx = idx !== -1 ? idx : 0;
      setCurrentIndex(chosenIdx);
      currentIndexRef.current = chosenIdx;
      shuffledVisitedIndicesRef.current.add(chosenIdx);
    } else {
      // Build an instant activity-matched queue starting with the selected song
      const localNext = buildLocalActivityQueue(song, sessionPlayedIdsRef.current, 18);
      const immediateQueue = [song, ...localNext];
      setQueue(immediateQueue);
      queueRef.current = immediateQueue;
      setCurrentIndex(0);
      currentIndexRef.current = 0;
      shuffledVisitedIndicesRef.current.add(0);

      // Asynchronously upgrade trailing queue with backend listening-activity recommendations
      if (isAutoplayRef.current) {
        fetchRecommendationsFromApi(song.id, [song.id, ...sessionPlayedIdsRef.current], 20).then(
          ({ tracks, reason }) => {
            if (tracks.length > 0 && currentSongRef.current?.id === song.id) {
              const filtered = tracks.filter((t) => t.id !== song.id);
              const smartQueue = [song, ...filtered];
              setQueue(smartQueue);
              queueRef.current = smartQueue;
              setCurrentIndex(0);
              currentIndexRef.current = 0;
              shuffledVisitedIndicesRef.current = new Set([0]);
              if (reason) setAutoplayReason(reason);
            }
          }
        );
      }
    }

    setCurrentSong(song);
    if (audioRef.current) {
      audioRef.current.src = song.audioUrl;
      audioRef.current.play().then(() => {
        setIsPlaying(true);
        logListenHistory(song.id, vibe?.id);
        ensureUpcomingBuffer();
      }).catch((err) => {
        console.warn('Audio play error:', err);
        setIsPlaying(false);
      });
    }
  };

  const playVibe = (vibe: Vibe, startSongIndex: number = 0) => {
    if (!vibe.songs || vibe.songs.length === 0) return;
    if (currentSongRef.current) pushToPlayHistory(currentSongRef.current);

    setActiveVibe(vibe);
    activeVibeRef.current = vibe;
    setQueue(vibe.songs);
    queueRef.current = vibe.songs;
    setCurrentIndex(startSongIndex);
    currentIndexRef.current = startSongIndex;
    shuffledVisitedIndicesRef.current = new Set([startSongIndex]);
    const targetSong = vibe.songs[startSongIndex];
    trackSessionPlay(targetSong.id);
    hasLoggedInitialStandbyRef.current = true;
    activePlaySessionRef.current = { songId: targetSong.id, vibeId: vibe.id, logged: true };
    setCurrentSong(targetSong);

    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.7 },
      colors: ['#f59e0b', '#f43f5e', '#a855f7', '#fbbf24']
    });

    setIsReliveModalOpen(true);

    if (audioRef.current) {
      audioRef.current.src = targetSong.audioUrl;
      audioRef.current.play().then(() => {
        setIsPlaying(true);
        logListenHistory(targetSong.id, vibe.id);
      }).catch(err => console.warn('Audio play failed:', err));
    }
  };

  const playPersonalizedMix = async (startIndex = 0) => {
    const { tracks, reason } = await fetchRecommendationsFromApi(undefined, [], 25);
    const list = tracks.length > 0 ? tracks : recommendedSongs.length > 0 ? recommendedSongs : allSongsRef.current;
    if (list.length === 0) return;
    if (reason) setAutoplayReason(reason);
    setActiveVibe(null);
    activeVibeRef.current = null;
    const safeIdx = startIndex >= 0 && startIndex < list.length ? startIndex : 0;
    playSong(list[safeIdx], undefined, list);
  };

  const togglePlay = () => {
    if (!audioRef.current || !currentSong) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => {
        setIsPlaying(true);
        if (!hasLoggedInitialStandbyRef.current) {
          hasLoggedInitialStandbyRef.current = true;
          activePlaySessionRef.current = {
            songId: currentSong.id,
            vibeId: activeVibeRef.current?.id,
            logged: true,
          };
          trackSessionPlay(currentSong.id);
          logListenHistory(currentSong.id, activeVibeRef.current?.id);
          ensureUpcomingBuffer();
        }
      }).catch(console.warn);
    }
  };
  togglePlayRef.current = togglePlay;

  const pausePlayback = () => {
    if (!audioRef.current) return;
    if (!audioRef.current.paused) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
  };

  const resumePlayback = () => {
    if (!audioRef.current || !currentSongRef.current) return;
    if (audioRef.current.paused) {
      audioRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch(console.warn);
    }
  };

  const playResolvedTrack = (track: Song, pushHistory = true) => {
    if (pushHistory && currentSongRef.current && currentSongRef.current.id !== track.id) {
      pushToPlayHistory(currentSongRef.current);
    }
    trackSessionPlay(track.id);
    hasLoggedInitialStandbyRef.current = true;
    // Defer logging to listen history until >= 10s (or >= 35% of track) to avoid polluting taste on skips
    activePlaySessionRef.current = {
      songId: track.id,
      vibeId: activeVibeRef.current?.id,
      logged: false,
    };
    setCurrentSong(track);
    if (audioRef.current) {
      audioRef.current.src = track.audioUrl;
      audioRef.current.play().then(() => {
        setIsPlaying(true);
        ensureUpcomingBuffer();
      }).catch((err) => {
        console.warn('Auto play next song error:', err);
        setIsPlaying(false);
      });
    }
  };

  const triggerSmartAutoplayNext = async () => {
    if (isAutoLoadingNextRef.current) return;
    isAutoLoadingNextRef.current = true;

    try {
      const seedId = currentSongRef.current?.id;
      const excludeIds = sessionPlayedIdsRef.current;
      const { tracks, reason } = await fetchRecommendationsFromApi(seedId, excludeIds, 18);
      if (reason) setAutoplayReason(reason);

      const fallback = buildLocalActivityQueue(currentSongRef.current, excludeIds, 18);
      const candidates = tracks.length > 0 ? tracks : fallback.length > 0 ? fallback : allSongsRef.current;
      if (candidates.length === 0) return;

      const existingIds = new Set(queueRef.current.map((s) => s.id));
      const freshTracks = candidates.filter((t) => !existingIds.has(t.id));
      const additions = freshTracks.length > 0 ? freshTracks : candidates;

      const newQueue = [...queueRef.current, ...additions];
      const nextIdx = queueRef.current.length;
      setQueue(newQueue);
      queueRef.current = newQueue;
      setCurrentIndex(nextIdx);
      currentIndexRef.current = nextIdx;
      shuffledVisitedIndicesRef.current.add(nextIdx);
      setRecommendedSongs(candidates);
      playResolvedTrack(newQueue[nextIdx]);
    } finally {
      isAutoLoadingNextRef.current = false;
    }
  };

  const advanceSong = (isManual = true) => {
    // Detect early manual skip (< 10 seconds played) to sharpen future recommendations
    if (isManual && currentSongRef.current && audioRef.current) {
      const playedSecs = audioRef.current.currentTime || 0;
      if (playedSecs < 10 && isPlayingRef.current) {
        const skippedId = currentSongRef.current.id;
        sessionSkippedIdsRef.current = [
          ...sessionSkippedIdsRef.current.filter((id) => id !== skippedId),
          skippedId,
        ].slice(-20);
      }
    }

    const currentQueue = queueRef.current;
    if (currentQueue.length === 0) {
      if (isAutoplayRef.current) {
        triggerSmartAutoplayNext();
      } else if (allSongsRef.current.length > 0) {
        const nextS = allSongsRef.current[Math.floor(Math.random() * allSongsRef.current.length)];
        playSong(nextS, undefined, allSongsRef.current);
      }
      return;
    }

    let nextIdx = currentIndexRef.current + 1;
    if (isShuffleRef.current) {
      const visited = shuffledVisitedIndicesRef.current;
      visited.add(currentIndexRef.current);
      const unvisited = currentQueue
        .map((_, idx) => idx)
        .filter((idx) => idx !== currentIndexRef.current && !visited.has(idx));

      if (unvisited.length > 0) {
        nextIdx = unvisited[Math.floor(Math.random() * unvisited.length)];
        visited.add(nextIdx);
      } else if (isAutoplayRef.current && isRepeatRef.current !== 'all') {
        triggerSmartAutoplayNext();
        return;
      } else if (currentQueue.length > 1) {
        shuffledVisitedIndicesRef.current = new Set([currentIndexRef.current]);
        const candidates = currentQueue.map((_, i) => i).filter((i) => i !== currentIndexRef.current);
        nextIdx = candidates[Math.floor(Math.random() * candidates.length)];
        shuffledVisitedIndicesRef.current.add(nextIdx);
      } else {
        nextIdx = 0;
      }
    } else if (nextIdx >= currentQueue.length) {
      if (isRepeatRef.current === 'all' || !isAutoplayRef.current) {
        nextIdx = 0;
      } else {
        // Smart Autoplay: seamlessly extend playback based on user's listening activity
        triggerSmartAutoplayNext();
        return;
      }
    }

    currentIndexRef.current = nextIdx;
    setCurrentIndex(nextIdx);

    const nextS = currentQueue[nextIdx];
    if (nextS) {
      playResolvedTrack(nextS);
    }
  };
  nextSongRef.current = advanceSong;

  const nextSong = () => advanceSong(true);

  const prevSong = () => {
    // Standard player behavior: restart track if more than 3 seconds have elapsed
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    // Pop from actual playback history stack if available
    const historyStack = playHistoryStackRef.current;
    if (historyStack.length > 0) {
      const prevTrack = historyStack[historyStack.length - 1];
      playHistoryStackRef.current = historyStack.slice(0, -1);
      const qIdx = queueRef.current.findIndex((s) => s.id === prevTrack.id);
      if (qIdx !== -1) {
        currentIndexRef.current = qIdx;
        setCurrentIndex(qIdx);
      }
      playResolvedTrack(prevTrack, false);
      return;
    }

    const currentQueue = queueRef.current;
    if (currentQueue.length === 0) return;
    let prevIdx = currentIndexRef.current - 1;
    if (prevIdx < 0) prevIdx = currentQueue.length - 1;
    currentIndexRef.current = prevIdx;
    setCurrentIndex(prevIdx);
    const prevS = currentQueue[prevIdx];
    if (prevS) {
      playResolvedTrack(prevS, false);
    }
  };
  prevSongRef.current = prevSong;

  const seek = (seconds: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = seconds;
      setCurrentTime(seconds);
    }
  };
  seekRef.current = seek;

  const setVolume = (vol: number) => {
    setVolumeState(vol);
    if (audioRef.current) {
      audioRef.current.volume = vol;
    }
  };

  const toggleShuffle = () => setIsShuffle((prev) => !prev);
  
  const toggleRepeat = () => {
    setIsRepeat((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  };

  const toggleAutoplay = () => {
    setIsAutoplay((prev) => {
      const next = !prev;
      let activeUserId = user?.id;
      if (!activeUserId) {
        try {
          const cached = localStorage.getItem('vibe_user');
          if (cached) activeUserId = JSON.parse(cached).id;
        } catch {}
      }
      try {
        localStorage.setItem(getAutoplayStorageKey(activeUserId), String(next));
      } catch {}
      return next;
    });
  };

  const openReliveModal = (vibe?: Vibe) => {
    if (vibe) setActiveVibe(vibe);
    setIsReliveModalOpen(true);
  };

  const closeReliveModal = () => setIsReliveModalOpen(false);
  const toggleLyrics = () => setIsLyricsOpen((prev) => !prev);
  const openLyrics = () => setIsLyricsOpen(true);
  const closeLyrics = () => setIsLyricsOpen(false);
  const toggleEqualizer = () => setIsEqualizerOpen((prev) => !prev);
  const setEqPreset = (preset: string) => setEqPresetState(preset);

  const startSleepTimer = (minutes: number) => {
    if (timerRef.current) clearInterval(timerRef.current);
    setSleepTimerMinutes(minutes);
    let totalSecs = minutes * 60;
    setRemainingSleepSeconds(totalSecs);

    timerRef.current = setInterval(() => {
      totalSecs -= 1;
      setRemainingSleepSeconds(totalSecs);

      if (totalSecs <= 0) {
        if (timerRef.current) clearInterval(timerRef.current);
        if (audioRef.current) audioRef.current.pause();
        setIsPlaying(false);
        setSleepTimerMinutes(null);
        setRemainingSleepSeconds(null);
      }
    }, 1000);
  };

  const cancelSleepTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setSleepTimerMinutes(null);
    setRemainingSleepSeconds(null);
  };

  const removeFromQueue = (index: number) => {
    setQueue((prev) => prev.filter((_, i) => i !== index));
  };

  const clearQueue = () => {
    setQueue([]);
    setCurrentIndex(0);
  };

  const logListenHistory = (songId: string, vibeId?: string) => {
    const token = localStorage.getItem('vibe_token');
    fetch('/api/songs/listen', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ songId, vibeId }),
    })
      .then(() => {
        window.dispatchEvent(new CustomEvent('vibe_song_played', { detail: { songId } }));
      })
      .catch(() => {});
  };

  const readJsonArray = <T,>(key: string): T[] => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const findSongMetadata = (songId: string): LikedSongRef | null => {
    const pools = [
      currentSongRef.current ? [currentSongRef.current] : [],
      queueRef.current,
      recommendedSongs,
      allSongsRef.current,
    ];
    for (const pool of pools) {
      const match = pool.find((s) => s.id === songId);
      if (match) {
        return { id: match.id, title: match.title, artist: match.artist };
      }
    }
    return null;
  };

  const persistLikedState = (
    ids: string[],
    refs: LikedSongRef[],
    unliked: LikedSongRef[],
    userId?: string | null,
    accountKey: string = 'guest'
  ) => {
    const dedupIds = Array.from(new Set(ids));
    try {
      if (userId) {
        localStorage.setItem(getLikedStorageKey(userId), JSON.stringify(dedupIds));
      }
      localStorage.setItem(getLikedStorageKey(accountKey), JSON.stringify(dedupIds));
      localStorage.setItem(getLikedSnapshotKey(accountKey), JSON.stringify(refs));
      localStorage.setItem(getUnlikedKey(accountKey), JSON.stringify(unliked));
    } catch {}
  };

  useEffect(() => {
    const currentToken = token || localStorage.getItem('vibe_token');
    const accountKey = getAccountKey(user);

    // If explicitly logged out and no token exists
    if (!currentToken) {
      const guestIds = readJsonArray<string>(getLikedStorageKey(null));
      setLikedSongIds(guestIds);
      return;
    }

    // Determine active user ID from user context or stored cache
    let activeUserId = user?.id;
    if (!activeUserId) {
      try {
        const cached = localStorage.getItem('vibe_user');
        if (cached) activeUserId = JSON.parse(cached).id;
      } catch {}
    }

    const idStorageKey = getLikedStorageKey(activeUserId);
    const acctStorageKey = getLikedStorageKey(accountKey);
    const snapshotKey = getLikedSnapshotKey(accountKey);
    const unlikedKey = getUnlikedKey(accountKey);

    const localIds = Array.from(
      new Set([
        ...readJsonArray<string>(acctStorageKey),
        ...readJsonArray<string>(idStorageKey),
      ])
    );
    const localSnapshot = readJsonArray<LikedSongRef>(snapshotKey);
    const localUnliked = readJsonArray<LikedSongRef>(unlikedKey);

    if (localIds.length > 0) {
      setLikedSongIds(localIds);
    }

    // Fetch user-specific liked songs & perform zero-loss bi-directional reconciliation
    fetch('/api/songs/liked', {
      headers: { Authorization: `Bearer ${currentToken}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Liked songs fetch returned non-200');
        return res.json();
      })
      .then(async (data: any) => {
        const serverSongs: Song[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.likedSongs)
          ? data.likedSongs
          : [];
        const serverIds: string[] = Array.isArray(data)
          ? data.map((s: Song) => s.id)
          : Array.isArray(data?.likedSongIds)
          ? data.likedSongIds
          : serverSongs.map((s) => s.id);

        const isUnlikedMatch = (songId: string, title?: string, artist?: string) => {
          return localUnliked.some(
            (u) =>
              u.id === songId ||
              (title &&
                u.title &&
                u.title.trim().toLowerCase() === title.trim().toLowerCase() &&
                (!artist || !u.artist || u.artist.trim().toLowerCase() === artist.trim().toLowerCase()))
          );
        };

        // 1. Keep server songs that the user did NOT explicitly unlike locally
        const filteredServerSongs = serverSongs.filter(
          (s) => !isUnlikedMatch(s.id, s.title, s.artist)
        );
        const toRemoveFromServer = serverSongs.filter((s) =>
          isUnlikedMatch(s.id, s.title, s.artist)
        );

        // 2. Build merged liked IDs: preserve all local additions + remaining server songs
        const mergedIdSet = new Set<string>(localIds);
        for (const s of filteredServerSongs) {
          mergedIdSet.add(s.id);
        }

        // Also resolve any localSnapshot refs against current catalog if IDs shifted
        if (localSnapshot.length > 0 && allSongsRef.current.length > 0) {
          for (const snap of localSnapshot) {
            if (!mergedIdSet.has(snap.id)) {
              const catalogMatch = allSongsRef.current.find(
                (cs) =>
                  cs.title.trim().toLowerCase() === snap.title.trim().toLowerCase() &&
                  cs.artist.trim().toLowerCase() === snap.artist.trim().toLowerCase()
              );
              if (catalogMatch && !isUnlikedMatch(catalogMatch.id, catalogMatch.title, catalogMatch.artist)) {
                mergedIdSet.add(catalogMatch.id);
              }
            }
          }
        }

        const mergedIds = Array.from(mergedIdSet);
        const serverIdSet = new Set(serverIds);
        const missingOnServer = mergedIds.filter((id) => !serverIdSet.has(id));

        // 3. Build rich snapshot refs for future resilience
        const refMap = new Map<string, LikedSongRef>();
        for (const snap of localSnapshot) {
          if (mergedIdSet.has(snap.id)) refMap.set(snap.id, snap);
        }
        for (const s of filteredServerSongs) {
          refMap.set(s.id, { id: s.id, title: s.title, artist: s.artist });
        }
        for (const id of mergedIds) {
          if (!refMap.has(id)) {
            const meta = findSongMetadata(id);
            if (meta) refMap.set(id, meta);
          }
        }
        const mergedRefs = Array.from(refMap.values());

        setLikedSongIds(mergedIds);
        persistLikedState(mergedIds, mergedRefs, localUnliked, activeUserId, accountKey);

        // 4. Restore missing local likes or propagate explicit unlikes to server DB
        if (missingOnServer.length > 0 || toRemoveFromServer.length > 0) {
          try {
            const syncRes = await fetch('/api/songs/liked/sync', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${currentToken}`,
              },
              body: JSON.stringify({
                songIds: missingOnServer,
                songRefs: mergedRefs,
                removeIds: toRemoveFromServer.map((s) => s.id),
                removeRefs: toRemoveFromServer.map((s) => ({
                  id: s.id,
                  title: s.title,
                  artist: s.artist,
                })),
              }),
            });
            if (syncRes.ok) {
              const syncData = await syncRes.json();
              if (Array.isArray(syncData?.likedSongIds)) {
                const finalIds = Array.from(
                  new Set([...syncData.likedSongIds, ...missingOnServer])
                );
                setLikedSongIds(finalIds);
                const finalRefs = Array.isArray(syncData?.likedSongs)
                  ? syncData.likedSongs.map((s: Song) => ({
                      id: s.id,
                      title: s.title,
                      artist: s.artist,
                    }))
                  : mergedRefs;
                persistLikedState(finalIds, finalRefs, localUnliked, activeUserId, accountKey);
              }
            }
          } catch {}
        }
      })
      .catch((err) => {
        console.warn('Liked songs sync fallback:', err);
      });
  }, [user?.id, user?.email, token]);

  const toggleLike = async (songId: string): Promise<boolean> => {
    const accountKey = getAccountKey(user);
    let activeUserId = user?.id;
    if (!activeUserId) {
      try {
        const cached = localStorage.getItem('vibe_user');
        if (cached) activeUserId = JSON.parse(cached).id;
      } catch {}
    }

    const isCurrentlyLiked = likedSongIds.includes(songId);
    const meta = findSongMetadata(songId);
    const currentSnapshot = readJsonArray<LikedSongRef>(getLikedSnapshotKey(accountKey));
    const currentUnliked = readJsonArray<LikedSongRef>(getUnlikedKey(accountKey));

    let updatedIds: string[];
    let updatedSnapshot: LikedSongRef[];
    let updatedUnliked: LikedSongRef[];

    if (isCurrentlyLiked) {
      updatedIds = likedSongIds.filter((id) => id !== songId);
      updatedSnapshot = currentSnapshot.filter((r) => r.id !== songId);
      const unlikeEntry: LikedSongRef = meta || { id: songId, title: '', artist: '' };
      updatedUnliked = [
        ...currentUnliked.filter((u) => u.id !== songId),
        unlikeEntry,
      ];
    } else {
      updatedIds = Array.from(new Set([songId, ...likedSongIds]));
      updatedUnliked = currentUnliked.filter(
        (u) =>
          u.id !== songId &&
          !(
            meta &&
            u.title &&
            u.title.trim().toLowerCase() === meta.title.trim().toLowerCase() &&
            u.artist.trim().toLowerCase() === meta.artist.trim().toLowerCase()
          )
      );
      updatedSnapshot = meta
        ? [meta, ...currentSnapshot.filter((r) => r.id !== songId)]
        : currentSnapshot;
    }

    setLikedSongIds(updatedIds);
    persistLikedState(updatedIds, updatedSnapshot, updatedUnliked, activeUserId, accountKey);

    window.dispatchEvent(
      new CustomEvent('vibe_liked_updated', {
        detail: { songId, liked: !isCurrentlyLiked, likedSongIds: updatedIds, userId: activeUserId },
      })
    );

    const currentToken = token || localStorage.getItem('vibe_token');
    if (!currentToken) return !isCurrentlyLiked;

    try {
      const res = await fetch(`/api/songs/${songId}/like`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentToken}`,
        },
        body: JSON.stringify({ action: isCurrentlyLiked ? 'unlike' : 'like' }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.likedSongIds)) {
          // Ensure the action just taken is honored alongside server state
          const serverSet = new Set<string>(data.likedSongIds);
          if (isCurrentlyLiked) {
            serverSet.delete(songId);
          } else {
            serverSet.add(songId);
          }
          const reconciled = Array.from(new Set([...updatedIds.filter((id) => serverSet.has(id) || id === songId), ...Array.from(serverSet)]));
          setLikedSongIds(reconciled);
          persistLikedState(reconciled, updatedSnapshot, updatedUnliked, activeUserId, accountKey);
        }
      }
    } catch (err) {
      console.error('Failed to sync like with server:', err);
    }

    return !isCurrentlyLiked;
  };

  const isLiked = (songId: string): boolean => {
    return likedSongIds.includes(songId);
  };

  return (
    <AudioContext.Provider
      value={{
        currentSong,
        isPlaying,
        queue,
        currentIndex,
        currentTime,
        duration,
        volume,
        isShuffle,
        isRepeat,
        isAutoplay,
        autoplayReason,
        recommendedSongs,
        activeVibe,
        isReliveModalOpen,
        isLyricsOpen,
        isEqualizerOpen,
        eqPreset,
        sleepTimerMinutes,
        remainingSleepSeconds,
        playSong,
        playVibe,
        playPersonalizedMix,
        refreshRecommendations,
        togglePlay,
        pausePlayback,
        resumePlayback,
        nextSong,
        prevSong,
        seek,
        setVolume,
        toggleShuffle,
        toggleRepeat,
        toggleAutoplay,
        openReliveModal,
        closeReliveModal,
        toggleLyrics,
        openLyrics,
        closeLyrics,
        toggleEqualizer,
        setEqPreset,
        startSleepTimer,
        cancelSleepTimer,
        removeFromQueue,
        clearQueue,
        likedSongIds,
        toggleLike,
        isLiked,
      }}
    >
      {children}
    </AudioContext.Provider>
  );
};

export const useAudio = () => {
  const context = useContext(AudioContext);
  if (!context) {
    throw new Error('useAudio must be used within an AudioProvider');
  }
  return context;
};
