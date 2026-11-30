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
  activeVibe: Vibe | null;
  isReliveModalOpen: boolean;
  isLyricsOpen: boolean;
  isEqualizerOpen: boolean;
  eqPreset: string;
  sleepTimerMinutes: number | null;
  remainingSleepSeconds: number | null;
  playSong: (song: Song, vibe?: Vibe, playlist?: Song[]) => void;
  playVibe: (vibe: Vibe, startSongIndex?: number) => void;
  togglePlay: () => void;
  nextSong: () => void;
  prevSong: () => void;
  seek: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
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
  const isShuffleRef = useRef<boolean>(false);
  const isRepeatRef = useRef<'off' | 'all' | 'one'>('off');
  const activeVibeRef = useRef<Vibe | null>(null);
  const allSongsRef = useRef<Song[]>([]);
  const handleSongEndedRef = useRef<() => void>(() => {});

  useEffect(() => { queueRef.current = queue; }, [queue]);
  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);
  useEffect(() => { isShuffleRef.current = isShuffle; }, [isShuffle]);
  useEffect(() => { isRepeatRef.current = isRepeat; }, [isRepeat]);
  useEffect(() => { activeVibeRef.current = activeVibe; }, [activeVibe]);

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

    // Pre-seed first song into standby needle dock & cache all songs catalog
    fetch('/api/songs')
      .then((r) => r.json())
      .then((songs: Song[]) => {
        if (Array.isArray(songs) && songs.length > 0) {
          allSongsRef.current = songs;
          setCurrentSong((prev) => {
            if (prev) return prev;
            const bieber = songs.find((s) => s.artist.includes('Bieber'));
            const initial = bieber || songs[0];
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

  const playSong = (song: Song, vibe?: Vibe, playlist?: Song[]) => {
    if (vibe) {
      setActiveVibe(vibe);
      activeVibeRef.current = vibe;
    }

    if (playlist && playlist.length > 0) {
      setQueue(playlist);
      queueRef.current = playlist;
      const idx = playlist.findIndex((s) => s.id === song.id);
      const chosenIdx = idx !== -1 ? idx : 0;
      setCurrentIndex(chosenIdx);
      currentIndexRef.current = chosenIdx;
    } else {
      // If no playlist provided, ensure queue has allSongs or continues smoothly
      setQueue((prev) => {
        let updatedQ: Song[];
        if (prev.length === 0 && allSongsRef.current.length > 0) {
          updatedQ = allSongsRef.current;
        } else if (!prev.some((s) => s.id === song.id)) {
          updatedQ = [song, ...prev];
        } else {
          updatedQ = prev;
        }
        queueRef.current = updatedQ;
        const idx = updatedQ.findIndex((s) => s.id === song.id);
        const chosenIdx = idx !== -1 ? idx : 0;
        setCurrentIndex(chosenIdx);
        currentIndexRef.current = chosenIdx;
        return updatedQ;
      });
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

  const togglePlay = () => {
    if (!audioRef.current || !currentSong) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch(console.warn);
    }
  };

  const nextSong = () => {
    const currentQueue = queueRef.current;
    if (currentQueue.length === 0) {
      if (allSongsRef.current.length > 0) {
        const nextS = allSongsRef.current[Math.floor(Math.random() * allSongsRef.current.length)];
        playSong(nextS, undefined, allSongsRef.current);
      }
      return;
    }

    let nextIdx = currentIndexRef.current + 1;
    if (isShuffleRef.current) {
      nextIdx = Math.floor(Math.random() * currentQueue.length);
    } else if (nextIdx >= currentQueue.length) {
      // Loop back to index 0 so music continues seamlessly
      nextIdx = 0;
    }

    currentIndexRef.current = nextIdx;
    setCurrentIndex(nextIdx);

    const nextS = currentQueue[nextIdx];
    if (nextS) {
      setCurrentSong(nextS);
      if (audioRef.current) {
        audioRef.current.src = nextS.audioUrl;
        audioRef.current.play().then(() => {
          setIsPlaying(true);
          logListenHistory(nextS.id, activeVibeRef.current?.id);
        }).catch((err) => {
          console.warn('Auto play next song error:', err);
          setIsPlaying(false);
        });
      }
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
      setCurrentSong(prevS);
      if (audioRef.current) {
        audioRef.current.src = prevS.audioUrl;
        audioRef.current.play().then(() => {
          setIsPlaying(true);
          logListenHistory(prevS.id, activeVibeRef.current?.id);
        }).catch(console.warn);
      }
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
        activeVibe,
        isReliveModalOpen,
        isLyricsOpen,
        isEqualizerOpen,
        eqPreset,
        sleepTimerMinutes,
        remainingSleepSeconds,
        playSong,
        playVibe,
        togglePlay,
        nextSong,
        prevSong,
        seek,
        setVolume,
        toggleShuffle,
        toggleRepeat,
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
