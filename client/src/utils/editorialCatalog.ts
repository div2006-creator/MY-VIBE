import type { Song } from '../types';

export interface MoodDefinition {
  id: string;
  index: string;
  label: string;
  tagline: string;
  descriptor: string;
  accent: string;
  surfaceTint: string;
  typeTreatment: 'serif-italic' | 'display-tight' | 'mono-raw' | 'editorial-offset';
  keywords: string[];
}

export interface EditorialCollection {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  moodLabel: string;
  accent: string;
  keywords: string[];
  sliceRange?: [number, number];
}

export const MOOD_DEFINITIONS: MoodDefinition[] = [
  {
    id: 'late-night',
    index: '01',
    label: 'Late Night',
    tagline: 'Headlights, quiet streets & warm sub-bass.',
    descriptor: 'AFTER HOURS',
    accent: '#E85D2A',
    surfaceTint: 'bg-[#171512]',
    typeTreatment: 'serif-italic',
    keywords: ['acoustic', 'sufi', 'arijit', 'atif', 'chill', 'lo-fi', 'slow', 'soul', 'night', 'melod'],
  },
  {
    id: 'dreamy',
    index: '02',
    label: 'Dreamy',
    tagline: 'Floating harmonies that linger after midnight.',
    descriptor: 'SOFT HAZE',
    accent: '#D69E4E',
    surfaceTint: 'bg-[#181611]',
    typeTreatment: 'serif-italic',
    keywords: ['romantic', 'shreya', 'sufi', 'melod', 'bieber', 'acoustic', 'soft', 'love', 'synth'],
  },
  {
    id: 'heartbreak',
    index: '03',
    label: 'Heartbreak',
    tagline: 'Unfiltered verses for unresolved endings.',
    descriptor: 'GLASS & INK',
    accent: '#D94E1F',
    surfaceTint: 'bg-[#191210]',
    typeTreatment: 'editorial-offset',
    keywords: ['arijit', 'atif', 'sad', 'bollywood', 'romantic', 'ballad', 'sufi', 'melod', 'heart'],
  },
  {
    id: 'feel-good',
    index: '04',
    label: 'Feel Good',
    tagline: 'Sunlit grooves and effortless momentum.',
    descriptor: 'WARM TAPE',
    accent: '#E85D2A',
    surfaceTint: 'bg-[#1A1712]',
    typeTreatment: 'display-tight',
    keywords: ['pop', 'bieber', 'honey', 'disco', 'dance', 'party', 'indie', 'upbeat', 'bollywood'],
  },
  {
    id: 'nostalgia',
    index: '05',
    label: 'Nostalgia',
    tagline: 'Familiar melodies preserved like film stills.',
    descriptor: 'ARCHIVAL REEL',
    accent: '#C99A5B',
    surfaceTint: 'bg-[#171510]',
    typeTreatment: 'serif-italic',
    keywords: ['atif', 'shreya', 'shankar', 'hariharan', 'classic', 'bollywood', 'retro', 'devotional'],
  },
  {
    id: 'energy',
    index: '06',
    label: 'Energy',
    tagline: 'Heavy basslines, fast cadence, zero brakes.',
    descriptor: 'HIGH VOLTAGE',
    accent: '#E85D2A',
    surfaceTint: 'bg-[#1C1410]',
    typeTreatment: 'display-tight',
    keywords: ['haryanvi', 'drill', 'punjabi', 'dhanda', 'masoom', 'honey', 'hip', 'rap', 'bass'],
  },
  {
    id: 'underground',
    index: '07',
    label: 'Underground',
    tagline: 'Raw regional grit and unfiltered street cuts.',
    descriptor: 'RAW SIGNAL',
    accent: '#F5F0E6',
    surfaceTint: 'bg-[#121210]',
    typeTreatment: 'mono-raw',
    keywords: ['dhanda', 'masoom', 'drill', 'haryanvi', 'renuka', 'punjabi', 'trap', 'rap'],
  },
  {
    id: 'indie-discovery',
    index: '08',
    label: 'Indie Discovery',
    tagline: 'Independent voices beyond the mainstream feed.',
    descriptor: 'CURATED PRESS',
    accent: '#7F917A',
    surfaceTint: 'bg-[#141714]',
    typeTreatment: 'editorial-offset',
    keywords: ['agam', 'hansraj', 'indie', 'folk', 'devotional', 'shankar', 'sufi', 'acoustic'],
  },
];

export const FEATURED_COLLECTIONS: EditorialCollection[] = [
  {
    id: 'songs-for-2am',
    index: '01',
    title: 'Songs for 2 AM.',
    subtitle: 'Slow burning melodies built for empty avenues and quiet rooms.',
    moodLabel: 'Late Night',
    accent: '#E85D2A',
    keywords: ['arijit', 'atif', 'sufi', 'acoustic', 'melod', 'hansraj'],
    sliceRange: [0, 12],
  },
  {
    id: 'between-happy-and-sad',
    index: '02',
    title: 'Somewhere Between Happy and Sad.',
    subtitle: 'Bittersweet hooks that smile through the static.',
    moodLabel: 'Bittersweet',
    accent: '#D69E4E',
    keywords: ['romantic', 'bollywood', 'bieber', 'shreya', 'pop'],
    sliceRange: [8, 20],
  },
  {
    id: 'the-indie-side',
    index: '03',
    title: 'The Indie Side.',
    subtitle: 'Distinctive vocals, spiritual resonance, and acoustic textures.',
    moodLabel: 'Indie Discovery',
    accent: '#7F917A',
    keywords: ['agam', 'hansraj', 'devotional', 'shankar', 'hariharan', 'indie'],
    sliceRange: [15, 27],
  },
  {
    id: 'lost-in-your-thoughts',
    index: '04',
    title: 'Lost in Your Thoughts.',
    subtitle: 'Deep narrative cuts you play twice just to catch every line.',
    moodLabel: 'Reflective',
    accent: '#C99A5B',
    keywords: ['arijit', 'shreya', 'atif', 'chill', 'soul'],
    sliceRange: [20, 32],
  },
  {
    id: 'no-skips-allowed',
    index: '05',
    title: 'No Skips Allowed.',
    subtitle: 'Wall-to-wall momentum — drills, Punjabi anthems, and bass-heavy hooks.',
    moodLabel: 'High Energy',
    accent: '#E85D2A',
    keywords: ['dhanda', 'masoom', 'haryanvi', 'punjabi', 'honey', 'drill'],
    sliceRange: [30, 42],
  },
  {
    id: 'little-bit-of-nostalgia',
    index: '06',
    title: 'A Little Bit of Nostalgia.',
    subtitle: 'Timeless voices and memories preserved inside our catalog.',
    moodLabel: 'Nostalgia',
    accent: '#D69E4E',
    keywords: ['atif', 'shreya', 'hariharan', 'shankar', 'bollywood'],
    sliceRange: [40, 52],
  },
];

function scoreSongForKeywords(song: Song, keywords: string[]): number {
  const haystack = `${song.title} ${song.artist} ${song.album || ''} ${song.genre || ''}`.toLowerCase();
  let score = 0;
  for (const kw of keywords) {
    if (haystack.includes(kw)) score += 1;
  }
  return score;
}

export function getSongsForMood(songs: Song[], moodId: string, limit = 16): Song[] {
  if (!songs || songs.length === 0) return [];
  const mood = MOOD_DEFINITIONS.find((m) => m.id === moodId) || MOOD_DEFINITIONS[0];

  const matched = songs
    .map((song, idx) => ({
      song,
      score: scoreSongForKeywords(song, mood.keywords),
      idx,
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .map((entry) => entry.song);

  if (matched.length >= Math.min(6, songs.length)) {
    return matched.slice(0, limit);
  }

  const usedIds = new Set(matched.map((s) => s.id));
  const padded = [...matched];
  for (const s of songs) {
    if (!usedIds.has(s.id)) {
      padded.push(s);
      usedIds.add(s.id);
      if (padded.length >= limit) break;
    }
  }
  return padded;
}

export function getSongsForCollection(songs: Song[], collection: EditorialCollection, limit = 12): Song[] {
  if (!songs || songs.length === 0) return [];
  const scored = songs
    .map((song, idx) => ({
      song,
      score: scoreSongForKeywords(song, collection.keywords),
      idx,
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .map((entry) => entry.song);

  if (scored.length >= Math.min(6, songs.length)) {
    return scored.slice(0, limit);
  }

  const [start, end] = collection.sliceRange || [0, limit];
  const fallbackSlice = songs.slice(start % Math.max(1, songs.length), (start % Math.max(1, songs.length)) + (end - start));
  const used = new Set(scored.map((s) => s.id));
  const combined = [...scored];
  for (const s of fallbackSlice) {
    if (!used.has(s.id)) {
      combined.push(s);
      used.add(s.id);
    }
  }
  return combined.slice(0, limit);
}

export function formatEditorialDuration(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
