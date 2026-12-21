import type { Song, Vibe } from '../types';
import type { DisambiguationOption, ExecutionResult, ParsedVoiceIntent } from './types';

export interface VoiceExecutorContext {
  currentSong: Song | null;
  isPlaying: boolean;
  volume: number;
  currentTime: number;
  duration: number;
  likedSongIds: string[];
  playSong: (song: Song, vibe?: Vibe, playlist?: Song[]) => void;
  playVibe: (vibe: Vibe, startSongIndex?: number) => void;
  playPersonalizedMix: (startIndex?: number) => Promise<void>;
  pausePlayback: () => void;
  resumePlayback: () => void;
  nextSong: () => void;
  prevSong: () => void;
  seek: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleShuffle: () => void;
  toggleLike: (songId: string) => Promise<boolean>;
  isLiked: (songId: string) => boolean;
  navigate: (path: string) => void;
}

const MOOD_SEARCH_TERMS: Record<string, string[]> = {
  relaxing: ['acoustic', 'sufi', 'atif', 'arijit', 'chill', 'calm'],
  romantic: ['romantic', 'arijit', 'atif', 'shreya', 'love'],
  sad: ['arijit', 'atif', 'sad', 'bollywood', 'melod'],
  energy: ['haryanvi', 'drill', 'punjabi', 'dhanda', 'masoom', 'honey', 'pop'],
  devotional: ['devotional', 'bhajan', 'hanuman', 'krishna', 'mahadev', 'ram', 'agam'],
  'late night': ['acoustic', 'sufi', 'lofi', 'arijit', 'atif', 'chill'],
  nostalgia: ['atif', 'shreya', 'hariharan', 'shankar', 'classic'],
  haryanvi: ['haryanvi', 'masoom', 'dhanda', 'renuka'],
  punjabi: ['punjabi', 'honey', 'dhanda'],
};

async function fetchJson(url: string, init?: RequestInit) {
  const token = localStorage.getItem('vibe_token');
  const headers: Record<string, string> = {
    ...((init?.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, { ...init, headers });
  if (!res.ok) return null;
  return res.json();
}

export async function executeVoiceIntent(
  intent: ParsedVoiceIntent,
  ctx: VoiceExecutorContext,
  pendingOptions: DisambiguationOption[] = []
): Promise<ExecutionResult> {
  switch (intent.type) {
    case 'SELECT_OPTION': {
      const picked = pendingOptions[intent.index];
      if (!picked) {
        return {
          ok: false,
          responseText: 'There is no active song selection right now.',
          speakable: true,
        };
      }
      ctx.playSong({
        id: picked.id,
        title: picked.title,
        artist: picked.artist,
        album: picked.album,
        durationSec: picked.durationSec,
        coverUrl: picked.coverUrl,
        audioUrl: picked.audioUrl,
        genre: picked.genre,
      });
      return {
        ok: true,
        responseText: `Playing ${picked.title} by ${picked.artist}.`,
        speakable: true,
      };
    }

    case 'PAUSE': {
      ctx.pausePlayback();
      return { ok: true, responseText: 'Music paused.', speakable: true };
    }

    case 'RESUME': {
      ctx.resumePlayback();
      return { ok: true, responseText: 'Resuming music.', speakable: true };
    }

    case 'NEXT': {
      ctx.nextSong();
      return { ok: true, responseText: 'Playing the next track.', speakable: true };
    }

    case 'PREVIOUS': {
      ctx.prevSong();
      return { ok: true, responseText: 'Playing previous track.', speakable: true };
    }

    case 'SEEK_DELTA': {
      const target = Math.max(0, Math.min(ctx.duration || 300, ctx.currentTime + intent.seconds));
      ctx.seek(target);
      return {
        ok: true,
        responseText: intent.seconds >= 0 ? `Skipped forward ${intent.seconds} seconds.` : `Rewound ${Math.abs(intent.seconds)} seconds.`,
        speakable: false,
      };
    }

    case 'VOLUME_SET': {
      ctx.setVolume(Math.max(0, Math.min(1, intent.level)));
      return {
        ok: true,
        responseText: intent.level === 0 ? 'Audio muted.' : `Volume set to ${Math.round(intent.level * 100)}%.`,
        speakable: false,
      };
    }

    case 'VOLUME_DELTA': {
      const nextVol = Math.max(0.05, Math.min(1, Number((ctx.volume + intent.delta).toFixed(2))));
      ctx.setVolume(nextVol);
      return {
        ok: true,
        responseText: intent.delta > 0 ? `Volume increased to ${Math.round(nextVol * 100)}%.` : `Volume lowered to ${Math.round(nextVol * 100)}%.`,
        speakable: false,
      };
    }

    case 'SHUFFLE_ON': {
      ctx.toggleShuffle();
      return { ok: true, responseText: 'Toggled shuffle.', speakable: false };
    }

    case 'LIKE_CURRENT': {
      if (!ctx.currentSong) {
        return { ok: false, responseText: 'No track is currently playing.', speakable: true };
      }
      if (!ctx.isLiked(ctx.currentSong.id)) {
        await ctx.toggleLike(ctx.currentSong.id);
      }
      return {
        ok: true,
        responseText: `Added ${ctx.currentSong.title} to your liked songs.`,
        speakable: true,
      };
    }

    case 'UNLIKE_CURRENT': {
      if (!ctx.currentSong) {
        return { ok: false, responseText: 'No track is currently playing.', speakable: true };
      }
      if (ctx.isLiked(ctx.currentSong.id)) {
        await ctx.toggleLike(ctx.currentSong.id);
      }
      return {
        ok: true,
        responseText: `Removed ${ctx.currentSong.title} from favourites.`,
        speakable: true,
      };
    }

    case 'PLAY_LIKED': {
      const likedSongs: Song[] | null = await fetchJson('/api/songs/liked');
      if (Array.isArray(likedSongs) && likedSongs.length > 0) {
        ctx.playSong(likedSongs[0], undefined, likedSongs);
        return {
          ok: true,
          responseText: `Playing your ${likedSongs.length} favourite songs.`,
          speakable: true,
        };
      }
      const allSongs: Song[] | null = await fetchJson('/api/songs');
      if (Array.isArray(allSongs) && ctx.likedSongIds.length > 0) {
        const matched = allSongs.filter((s) => ctx.likedSongIds.includes(s.id));
        if (matched.length > 0) {
          ctx.playSong(matched[0], undefined, matched);
          return {
            ok: true,
            responseText: `Playing your favourite songs.`,
            speakable: true,
          };
        }
      }
      return {
        ok: false,
        responseText: 'Your Liked Songs list is currently empty.',
        speakable: true,
      };
    }

    case 'PLAY_TRENDING': {
      await ctx.playPersonalizedMix(0);
      return {
        ok: true,
        responseText: 'Playing trending tracks matched to your listening activity.',
        speakable: true,
      };
    }

    case 'PLAY_RANDOM': {
      const songs: Song[] | null = await fetchJson('/api/songs');
      if (!Array.isArray(songs) || songs.length === 0) {
        return { ok: false, responseText: 'Music catalog is unavailable right now.', speakable: true };
      }
      const shuffled = [...songs].sort(() => Math.random() - 0.5).slice(0, 25);
      ctx.playSong(shuffled[0], undefined, shuffled);
      return {
        ok: true,
        responseText: `Playing ${shuffled[0].title} by ${shuffled[0].artist}.`,
        speakable: true,
      };
    }

    case 'PLAY_MOOD': {
      const songs: Song[] | null = await fetchJson('/api/songs');
      if (!Array.isArray(songs) || songs.length === 0) {
        return { ok: false, responseText: 'Music catalog is currently unreachable.', speakable: true };
      }
      const terms = MOOD_SEARCH_TERMS[intent.mood] || [intent.mood];
      const matches = songs.filter((s) => {
        const text = `${s.title} ${s.artist} ${s.genre || ''} ${s.album || ''}`.toLowerCase();
        return terms.some((t) => text.includes(t));
      });
      const playlist = (matches.length > 0 ? matches : songs).slice(0, 25);
      ctx.playSong(playlist[0], undefined, playlist);
      return {
        ok: true,
        responseText: `Sure! Playing ${intent.mood} music — starting with ${playlist[0].title}.`,
        speakable: true,
      };
    }

    case 'PLAY_GENRE': {
      const songs: Song[] | null = await fetchJson('/api/songs');
      if (!Array.isArray(songs) || songs.length === 0) {
        return { ok: false, responseText: 'Could not load catalog genres.', speakable: true };
      }
      const g = intent.genre.toLowerCase();
      const matched = songs.filter(
        (s) =>
          (s.genre || '').toLowerCase().includes(g) ||
          s.artist.toLowerCase().includes(g) ||
          s.title.toLowerCase().includes(g)
      );
      if (matched.length === 0) {
        return { ok: false, responseText: `No ${intent.genre} tracks found in the catalog.`, speakable: true };
      }
      ctx.playSong(matched[0], undefined, matched.slice(0, 25));
      return {
        ok: true,
        responseText: `Playing ${intent.genre} music.`,
        speakable: true,
      };
    }

    case 'PLAY_VIBE': {
      const vibes: Vibe[] | null = await fetchJson('/api/vibes');
      if (!Array.isArray(vibes) || vibes.length === 0) {
        return { ok: false, responseText: 'No Vibes found in your account.', speakable: true };
      }
      const target = intent.vibeName.toLowerCase();
      const found = vibes.find(
        (v) =>
          v.title.toLowerCase().includes(target) ||
          v.mood.toLowerCase().includes(target) ||
          v.location.toLowerCase().includes(target)
      );
      if (!found) {
        return { ok: false, responseText: `I could not find a Vibe matching "${intent.vibeName}".`, speakable: true };
      }
      if (found.songs && found.songs.length > 0) {
        ctx.playVibe(found);
        ctx.navigate(`/vibe/${found.id}`);
        return { ok: true, responseText: `Playing your ${found.title} Vibe.`, speakable: true };
      }
      ctx.navigate(`/vibe/${found.id}`);
      return { ok: true, responseText: `Opened ${found.title}.`, speakable: true };
    }

    case 'ADD_TO_VIBE': {
      if (!ctx.currentSong) {
        return { ok: false, responseText: 'Play a song first to add it to a Vibe.', speakable: true };
      }
      const vibes: Vibe[] | null = await fetchJson('/api/vibes');
      if (!Array.isArray(vibes) || vibes.length === 0) {
        ctx.navigate('/create-vibe');
        return {
          ok: true,
          responseText: 'You have no Vibes yet. Opening Create Vibe so you can start one.',
          speakable: true,
        };
      }
      let targetVibe = vibes[0];
      if (intent.vibeName) {
        const lowerTarget = intent.vibeName.toLowerCase();
        const exact = vibes.find((v) => v.title.toLowerCase().includes(lowerTarget));
        if (exact) targetVibe = exact;
      }
      const res = await fetchJson(`/api/vibes/${targetVibe.id}/songs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          songId: ctx.currentSong.id,
          title: ctx.currentSong.title,
          artist: ctx.currentSong.artist,
        }),
      });
      if (!res) {
        return {
          ok: false,
          responseText: 'Could not add an unsaved external stream directly. Save the track first in Search.',
          speakable: true,
        };
      }
      return {
        ok: true,
        responseText: `Added ${ctx.currentSong.title} to ${targetVibe.title}.`,
        speakable: true,
      };
    }

    case 'CREATE_VIBE': {
      if (intent.title && intent.title.length >= 2) {
        const created = await fetchJson('/api/vibes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: intent.title,
            date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
            location: 'Voice Created',
            mood: 'Curated Sound Mix',
            story: 'Created via VIBE Assistant',
            songIds: ctx.currentSong ? [ctx.currentSong.id] : [],
            songRefs: ctx.currentSong
              ? [{ id: ctx.currentSong.id, title: ctx.currentSong.title, artist: ctx.currentSong.artist }]
              : [],
          }),
        });
        if (created?.id) {
          window.dispatchEvent(new CustomEvent('vibe_created', { detail: created }));
          ctx.navigate(`/vibe/${created.id}`);
          return {
            ok: true,
            responseText: `Created your new playlist ${created.title}.`,
            speakable: true,
          };
        }
      }
      ctx.navigate('/create-vibe');
      return {
        ok: true,
        responseText: 'Opening playlist & Vibe creator.',
        speakable: true,
      };
    }

    case 'NAVIGATE': {
      ctx.navigate(intent.route);
      return {
        ok: true,
        responseText: `Opening ${intent.label}.`,
        speakable: true,
      };
    }

    case 'PLAY_QUERY': {
      const q = intent.query.trim();
      const [localData, extData] = await Promise.all([
        fetchJson(`/api/search?q=${encodeURIComponent(q)}`),
        fetchJson(`/api/external/search?q=${encodeURIComponent(q)}&limit=8`),
      ]);

      const localSongs: Song[] = Array.isArray(localData?.songs) ? localData.songs : [];
      const localArtists: Array<{ id: string; name: string }> = Array.isArray(localData?.artists)
        ? localData.artists
        : [];
      const extSongs: Song[] = Array.isArray(extData?.results) ? extData.results : [];

      // If query directly matches an artist name and user asked for an artist, play artist catalog
      const artistMatch = localArtists.find(
        (a) =>
          a.name.toLowerCase() === q.toLowerCase() ||
          a.name.toLowerCase().includes(q.toLowerCase()) ||
          q.toLowerCase().includes(a.name.toLowerCase())
      );

      if (artistMatch && localSongs.length > 0) {
        ctx.playSong(localSongs[0], undefined, localSongs);
        return {
          ok: true,
          responseText: `Sure! Playing ${artistMatch.name}.`,
          speakable: true,
        };
      }

      // Combine unique songs prioritizing exact title matches from real VIBE catalog + live provider
      const combined: DisambiguationOption[] = [];
      const seenKeys = new Set<string>();
      for (const s of [...localSongs, ...extSongs]) {
        if (!s?.audioUrl) continue;
        const key = `${s.title.toLowerCase()}::${s.artist.toLowerCase()}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          combined.push({
            id: s.id,
            title: s.title,
            artist: s.artist,
            album: s.album,
            durationSec: s.durationSec,
            coverUrl: s.coverUrl,
            audioUrl: s.audioUrl,
            genre: s.genre,
          });
        }
      }

      if (combined.length === 0) {
        return {
          ok: false,
          responseText: `I couldn't find any playable results for "${q}".`,
          speakable: true,
        };
      }

      // Exact title match or clear top match plays immediately
      const lowerQ = q.toLowerCase();
      const exactMatch = combined.find((c) => c.title.toLowerCase() === lowerQ);
      if (exactMatch || combined.length === 1) {
        const chosen = exactMatch || combined[0];
        ctx.playSong(chosen, undefined, combined);
        return {
          ok: true,
          responseText: `Playing ${chosen.title} by ${chosen.artist}.`,
          speakable: true,
        };
      }

      // If multiple distinct close tracks exist for a title search (not an artist), ask user cleanly
      const topTwoSimilar =
        combined.length >= 2 &&
        combined[0].artist.toLowerCase() !== combined[1].artist.toLowerCase() &&
        combined[0].title.toLowerCase().includes(lowerQ) &&
        combined[1].title.toLowerCase().includes(lowerQ);

      if (topTwoSimilar) {
        return {
          ok: true,
          responseText: `Found a few matches for "${q}". Tap one or say first or second.`,
          speakable: true,
          options: combined.slice(0, 3),
        };
      }

      ctx.playSong(combined[0], undefined, combined);
      return {
        ok: true,
        responseText: `Playing ${combined[0].title} by ${combined[0].artist}.`,
        speakable: true,
      };
    }

    default:
      return {
        ok: false,
        responseText: `I didn't recognize "${intent.transcript}". Try saying "Play Kesariya" or "Next song".`,
        speakable: true,
      };
  }
}
