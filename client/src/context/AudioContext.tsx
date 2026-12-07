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

const getAutoplayStorageKey = (userId?: string | null) =>
  userId ? `vibe_autoplay_${userId}` : 'vibe_autoplay_guest';

const extractGenreWords = (genre?: string | null): string[] => {
  if (!genre) return [];
  return genre
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);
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
      let activeUserId = user?.id;
      if (!activeUserId) {
        const cached = localStorage.getItem('vibe_user');
        if (cached) activeUserId = JSON.parse(cached).id;
      }
      const key = getLikedStorageKey(activeUserId);
      const saved = localStorage.getItem(key);
      return saved ? JSON.parse(saved) : [];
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
  const hasLoggedInitialStandbyRef = useRef<boolean>(false);
  const handleSongEndedRef = useRef<() => void>(() => {});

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
    const excludeSet = new Set(excludeIds);
    if (seedSong) excludeSet.add(seedSong.id);

    const likedSet = new Set(likedSongIdsRef.current);
    const likedArtists = new Set(
      catalog.filter((s) => likedSet.has(s.id)).map((s) => s.artist.toLowerCase())
    );
    const seedTokens = seedSong ? new Set(extractGenreWords(seedSong.genre)) : new Set<string>();

    const scored = catalog
      .filter((s) => !excludeSet.has(s.id))
      .map((s) => {
        let score = Math.random() * 2;
        if (likedSet.has(s.id)) score += 4;
        if (likedArtists.has(s.artist.toLowerCase())) score += 5;
        if (seedSong) {
          if (s.artist.toLowerCase() === seedSong.artist.toLowerCase()) score += 6;
          if (s.genre && seedSong.genre && s.genre.toLowerCase() === seedSong.genre.toLowerCase()) {
            score += 7;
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

  useEffect(() => {
    const audio = new Audio();
    audio.volume = volume;

    audio.addEventListener('timeupdate', () => {
      setCurrentTime(audio.currentTime);
    });

    audio.addEventListener('loadedmetadata', () => {
      setDuration(audio.duration || 0);
    });

    // 🎵 AUTO PLAY NEXT SONG WHEN PREVIOUS SONG FINISHES
    audio.addEventListener('ended', () => {
      handleSongEndedRef.current();
    });

    // Auto-advance if audio fails or stream ends abruptly
    audio.addEventListener('error', (err) => {
      console.warn('Audio playback error, auto-advancing to next song...', err);
      setTimeout(() => {
        handleSongEndedRef.current();
      }, 1200);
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
            return initial;
          });
        }
      })
      .catch(() => {});

    return () => {
      audio.pause();
      audio.src = '';
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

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
      nextSong();
    }
  };
  handleSongEndedRef.current = handleSongEnded;

  const trackSessionPlay = (songId: string) => {
    const updated = [...sessionPlayedIdsRef.current.filter((id) => id !== songId), songId].slice(-30);
    sessionPlayedIdsRef.current = updated;
  };

  const playSong = (song: Song, vibe?: Vibe, playlist?: Song[]) => {
    trackSessionPlay(song.id);
    hasLoggedInitialStandbyRef.current = true;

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
    } else {
      // Build an instant activity-matched queue starting with the selected song
      const localNext = buildLocalActivityQueue(song, sessionPlayedIdsRef.current, 18);
      const immediateQueue = [song, ...localNext];
      setQueue(immediateQueue);
      queueRef.current = immediateQueue;
      setCurrentIndex(0);
      currentIndexRef.current = 0;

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
      }).catch((err) => {
        console.warn('Audio play error:', err);
        setIsPlaying(false);
      });
    }
  };

  const playVibe = (vibe: Vibe, startSongIndex: number = 0) => {
    if (!vibe.songs || vibe.songs.length === 0) return;
    setActiveVibe(vibe);
    activeVibeRef.current = vibe;
    setQueue(vibe.songs);
    queueRef.current = vibe.songs;
    setCurrentIndex(startSongIndex);
    currentIndexRef.current = startSongIndex;
    const targetSong = vibe.songs[startSongIndex];
    trackSessionPlay(targetSong.id);
    hasLoggedInitialStandbyRef.current = true;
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
          trackSessionPlay(currentSong.id);
          logListenHistory(currentSong.id, activeVibeRef.current?.id);
        }
      }).catch(console.warn);
    }
  };

  const playResolvedTrack = (track: Song) => {
    trackSessionPlay(track.id);
    hasLoggedInitialStandbyRef.current = true;
    setCurrentSong(track);
    if (audioRef.current) {
      audioRef.current.src = track.audioUrl;
      audioRef.current.play().then(() => {
        setIsPlaying(true);
        logListenHistory(track.id, activeVibeRef.current?.id);
      }).catch((err) => {
        console.warn('Auto play next song error:', err);
        setIsPlaying(false);
      });
    }
  };

  const triggerSmartAutoplayNext = async () => {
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
    setRecommendedSongs(candidates);
    playResolvedTrack(newQueue[nextIdx]);
  };

  const nextSong = () => {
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
      if (currentQueue.length > 1) {
        do {
          nextIdx = Math.floor(Math.random() * currentQueue.length);
        } while (nextIdx === currentIndexRef.current);
      } else if (isAutoplayRef.current) {
        triggerSmartAutoplayNext();
        return;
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

  const prevSong = () => {
    const currentQueue = queueRef.current;
    if (currentQueue.length === 0) return;
    let prevIdx = currentIndexRef.current - 1;
    if (prevIdx < 0) prevIdx = currentQueue.length - 1;
    currentIndexRef.current = prevIdx;
    setCurrentIndex(prevIdx);
    const prevS = currentQueue[prevIdx];
    if (prevS) {
      playResolvedTrack(prevS);
    }
  };

  const seek = (seconds: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = seconds;
      setCurrentTime(seconds);
    }
  };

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

  useEffect(() => {
    const currentToken = token || localStorage.getItem('vibe_token');

    // If explicitly logged out and no token exists
    if (!currentToken) {
      const guestKey = getLikedStorageKey(null);
      try {
        const s = localStorage.getItem(guestKey);
        setLikedSongIds(s ? JSON.parse(s) : []);
      } catch {
        setLikedSongIds([]);
      }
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

    const storageKey = getLikedStorageKey(activeUserId);
    try {
      const s = localStorage.getItem(storageKey);
      if (s) {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setLikedSongIds(parsed);
        }
      }
    } catch {}

    // Fetch user-specific liked songs
    fetch('/api/songs/liked', {
      headers: { Authorization: `Bearer ${currentToken}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Liked songs fetch returned non-200');
        return res.json();
      })
      .then((data: any) => {
        const songsList: Song[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.likedSongs)
          ? data.likedSongs
          : [];
        const ids: string[] = Array.isArray(data)
          ? data.map((s: Song) => s.id)
          : Array.isArray(data?.likedSongIds)
          ? data.likedSongIds
          : songsList.map((s) => s.id);

        if (ids.length > 0) {
          setLikedSongIds(ids);
          try {
            localStorage.setItem(storageKey, JSON.stringify(ids));
          } catch {}
        } else {
          // If backend returned empty array but local storage has songs, sync them up
          try {
            const localSaved = localStorage.getItem(storageKey);
            const localIds: string[] = localSaved ? JSON.parse(localSaved) : [];
            if (localIds.length > 0) {
              setLikedSongIds(localIds);
              fetch('/api/songs/liked/sync', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${currentToken}`,
                },
                body: JSON.stringify({ songIds: localIds }),
              }).catch(() => {});
            }
          } catch {}
        }
      })
      .catch((err) => {
        console.warn('Liked songs sync fallback:', err);
      });
  }, [user?.id, token]);

  const toggleLike = async (songId: string): Promise<boolean> => {
    let activeUserId = user?.id;
    if (!activeUserId) {
      try {
        const cached = localStorage.getItem('vibe_user');
        if (cached) activeUserId = JSON.parse(cached).id;
      } catch {}
    }

    const isCurrentlyLiked = likedSongIds.includes(songId);
    const updatedIds = isCurrentlyLiked
      ? likedSongIds.filter((id) => id !== songId)
      : [...likedSongIds, songId];

    setLikedSongIds(updatedIds);

    const storageKey = getLikedStorageKey(activeUserId);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updatedIds));
    } catch {}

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
        headers: { Authorization: `Bearer ${currentToken}` },
      });
      const data = await res.json();
      if (Array.isArray(data.likedSongIds)) {
        setLikedSongIds(data.likedSongIds);
        try {
          localStorage.setItem(storageKey, JSON.stringify(data.likedSongIds));
        } catch {}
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
