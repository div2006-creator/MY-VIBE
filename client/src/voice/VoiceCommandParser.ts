import type { ParsedVoiceIntent } from './types';

const WAKE_PREFIXES = [
  /^(hey|hi|he|ok|okay|yo|sun|suno|hello)\s+(vibe|vive|waib|vaib|vaibh|babe|five|wide)\b[,.:!?]?\s*/i,
  /^(हे|हाय|ओके|सुनो|हैलो)\s*(वाइब|वाईब|vibe)\b[,.:!?]?\s*/i,
  /^vibe\b[,.:!?]?\s+/i,
];

const MOOD_SYNONYMS: Array<{ patterns: RegExp[]; mood: string }> = [
  { patterns: [/\b(relax|relaxing|calm|peaceful|chill|sukun|sukoon|shaant|aaram)\b/i], mood: 'relaxing' },
  { patterns: [/\b(romantic|love|pyaar|pyar|ishq|mohabbat)\b/i], mood: 'romantic' },
  { patterns: [/\b(sad|heartbreak|emotional|dard|udaas|dukh|broken|alone)\b/i], mood: 'sad' },
  { patterns: [/\b(happy|party|upbeat|dance|josh|mast|banger|energy|energetic|workout|gym)\b/i], mood: 'energy' },
  { patterns: [/\b(devotional|bhajan|bhakti|aarti|hanuman|krishna|mahadev|shiv|ram|spiritual)\b/i], mood: 'devotional' },
  { patterns: [/\b(sufi|acoustic|lofi|lo-fi|night|late night|midnight|raat)\b/i], mood: 'late night' },
  { patterns: [/\b(nostalgic|nostalgia|old|retro|purane|classic)\b/i], mood: 'nostalgia' },
  { patterns: [/\b(haryanvi|drill|rap|trap|underground)\b/i], mood: 'haryanvi' },
  { patterns: [/\b(punjabi|gedi)\b/i], mood: 'punjabi' },
];

const GENRE_KEYWORDS = [
  'bollywood',
  'punjabi',
  'haryanvi',
  'pop',
  'indie',
  'sufi',
  'devotional',
  'acoustic',
  'hip hop',
  'rap',
  'drill',
  'lo-fi',
  'lofi',
];

export function containsWakePhrase(rawTranscript: string): boolean {
  const norm = rawTranscript.trim().toLowerCase();
  if (!norm) return false;
  return (
    /\b(hey|hi|he|ok|okay|sun|suno|hello)\s+(vibe|vive|waib|vaib)\b/i.test(norm) ||
    /(हे|हाय|ओके|सुनो)\s*(वाइब|वाईब|vibe)/i.test(rawTranscript)
  );
}

export function stripWakePhrase(rawTranscript: string): string {
  let cleaned = rawTranscript.trim();
  for (const regex of WAKE_PREFIXES) {
    cleaned = cleaned.replace(regex, '').trim();
  }
  return cleaned;
}

export function parseVoiceCommand(rawTranscript: string): ParsedVoiceIntent {
  const trimmed = rawTranscript.trim();
  if (!trimmed) return { type: 'UNKNOWN', transcript: '' };

  const text = stripWakePhrase(trimmed).replace(/[।.!?]+$/g, '').trim();
  const lower = text.toLowerCase();

  if (!lower) return { type: 'UNKNOWN', transcript: trimmed };

  // 1. Disambiguation selection ("first", "second", "number 1", "dusra", etc.)
  if (/^(option\s*)?(1|one|first|pehla|pehle)$/i.test(lower)) {
    return { type: 'SELECT_OPTION', index: 0 };
  }
  if (/^(option\s*)?(2|two|second|doosra|dusra)$/i.test(lower)) {
    return { type: 'SELECT_OPTION', index: 1 };
  }
  if (/^(option\s*)?(3|three|third|teesra|tisra)$/i.test(lower)) {
    return { type: 'SELECT_OPTION', index: 2 };
  }

  // 2. Volume Controls (English + Hinglish + Hindi)
  if (
    /\b(mute|awaaz band|sound band|chup)\b/i.test(lower)
  ) {
    return { type: 'VOLUME_SET', level: 0 };
  }
  if (
    /\b(increase|raise|turn up|up|louder|badhao|badha do|tez|zyada|upper)\b.*\b(volume|sound|awaaz|awaz)\b|\b(volume|sound|awaaz|awaz)\s+(up|badhao|badha do|tez|zyada|karo)\b/i.test(lower)
  ) {
    return { type: 'VOLUME_DELTA', delta: 0.2 };
  }
  if (
    /\b(decrease|lower|reduce|turn down|down|quieter|kam|dheere|slow)\b.*\b(volume|sound|awaaz|awaz)\b|\b(volume|sound|awaaz|awaz)\s+(down|kam|dheere|kam karo)\b/i.test(lower)
  ) {
    return { type: 'VOLUME_DELTA', delta: -0.2 };
  }

  // 3. Pause / Stop / Resume
  if (
    /^(pause|stop|band karo|music band karo|gaana band karo|gaana roko|roko|ruk jao|band kar|stop music|pause music|pause the music|stop the music)$/i.test(lower) ||
    (/\b(pause|band karo|gaana roko|stop the music|music band)\b/i.test(lower) && !/\bnext\b|\bpichla\b|\bplay\b/i.test(lower))
  ) {
    return { type: 'PAUSE' };
  }
  if (
    /^(resume|play|continue|start|chalu karo|gaana chalu karo|music chalu karo|resume music|play music)$/i.test(lower)
  ) {
    return { type: 'RESUME' };
  }

  // 4. Next / Previous / Seek
  if (
    /\b(next song|next track|skip|agla gaana|agla song|next lagao|next chalao|next bajao|skip song)\b/i.test(lower) ||
    lower === 'next'
  ) {
    return { type: 'NEXT' };
  }
  if (
    /\b(previous song|previous track|prev|last song|pichla gaana|pichla song|go back|back track)\b/i.test(lower) ||
    lower === 'previous'
  ) {
    return { type: 'PREVIOUS' };
  }
  const seekMatch = lower.match(/\b(seek|skip|aage|forward|rewind|backward|piche|back)\b.*?(\d+)?\s*(sec|second|seconds|second)?/i);
  if (seekMatch && /\b(forward|aage|rewind|backward|piche|seek)\b/i.test(lower)) {
    const secs = seekMatch[2] ? Math.min(120, Math.max(5, Number(seekMatch[2]))) : 15;
    const isBack = /\b(back|backward|rewind|piche)\b/i.test(lower);
    return { type: 'SEEK_DELTA', seconds: isBack ? -secs : secs };
  }
  if (/\bshuffle\b/i.test(lower)) {
    return { type: 'SHUFFLE_ON' };
  }

  // 5. Favourites / Like / Unlike
  if (
    /\b(unlike|remove from fav|remove this song from fav|dislike|favourite se hatao)\b/i.test(lower)
  ) {
    return { type: 'UNLIKE_CURRENT' };
  }
  if (
    /\b(like this|add (this )?(song )?to fav|favourite me daalo|like karo|save (this )?song)\b/i.test(lower)
  ) {
    return { type: 'LIKE_CURRENT' };
  }
  if (
    /\b(my fav|my favorite|my favourite|liked songs|liked music|favourite playlist|favorite playlist|mera fav|mere pasandida)\b/i.test(lower)
  ) {
    return { type: 'PLAY_LIKED' };
  }

  // 6. My Vibes & Playlist Creation
  if (
    /\b(add\s+(?:this\s+)?(?:song\s+|track\s+)?to\s+(?:my\s+)?.+?vibes?|add\s+(?:this\s+)?(?:song\s+)?to\s+my\s+vibes?|vibes?\s+me\s+add|save\s+to\s+(?:my\s+)?vibes?)\b/i.test(lower)
  ) {
    const toMatch = text.match(/\bto\s+(?:my\s+)?(.+?)(?:\s+vibes?)?$/i);
    const targetName =
      toMatch && toMatch[1] && !/^(?:my\s*)?vibes?$/i.test(toMatch[1].trim())
        ? toMatch[1].trim()
        : undefined;
    return { type: 'ADD_TO_VIBE', vibeName: targetName };
  }

  if (
    /\b(create|make|new|banao|bana do)\b.*\b(playlist|vibe)\b/i.test(lower)
  ) {
    const named = text.match(/(?:called|named|naam)\s+(.+)$/i);
    return { type: 'CREATE_VIBE', title: named?.[1]?.trim() };
  }

  // 7. Explicit Navigation
  if (/\b(open|go to|show|kholo|dikhao)\b.*\b(settings|voice settings|preferences)\b/i.test(lower)) {
    return { type: 'NAVIGATE', route: '/settings', label: 'Voice Assistant Settings' };
  }
  if (/\b(open|go to|show|kholo|dikhao)\b.*\b(home)\b/i.test(lower)) {
    return { type: 'NAVIGATE', route: '/home', label: 'Home' };
  }
  if (/\b(open|go to|show|kholo|dikhao)\b.*\b(discover|explore)\b/i.test(lower)) {
    return { type: 'NAVIGATE', route: '/explore', label: 'Explore' };
  }
  if (/\b(open|go to|show|kholo|dikhao)\b.*\b(search|khojo)\b/i.test(lower)) {
    return { type: 'NAVIGATE', route: '/search', label: 'Search' };
  }
  if (/\b(open|go to|show|kholo|dikhao)\b.*\b(library|playlists|playlist)\b/i.test(lower)) {
    return { type: 'NAVIGATE', route: '/playlists', label: 'Library & Playlists' };
  }
  if (/\b(open|go to|show|kholo|dikhao)\b.*\b(my vibes|vibes)\b/i.test(lower)) {
    return { type: 'NAVIGATE', route: '/my-vibes', label: 'My Vibes' };
  }

  // 8. Play Trending / Random / Vibe / Mood / Genre / Query
  if (/\b(trending|popular|top songs|hit songs|hits)\b/i.test(lower)) {
    return { type: 'PLAY_TRENDING' };
  }
  if (/\b(random|surprise me|koi bhi|anything|mix)\b/i.test(lower)) {
    return { type: 'PLAY_RANDOM' };
  }

  // Play specific Vibe ("play my road trip vibe", "play late night vibe")
  const vibePlayMatch = text.match(/\b(?:play|chalao|bajao|open)\s+(?:my\s+)?(.+?)\s+vibe\b/i);
  if (vibePlayMatch?.[1]) {
    return { type: 'PLAY_VIBE', vibeName: vibePlayMatch[1].trim() };
  }

  // Play command extraction (supports English & Hindi/Hinglish suffixes like bajao/chalao/lagao/sunao)
  let queryCandidate = text
    .replace(/^(please|pls|zara|ek|koi|kuch|thoda)\s+/i, '')
    .replace(/^(play|put on|stream|bajao|chalao|lagao|sunao|baja do|chala do)\s+/i, '')
    .replace(/\s+(ke|ka|ki)\s+(gaane|gane|songs?|tracks?|music)\s*(chalao|bajao|lagao|sunao|baja do|play)?$/i, '')
    .replace(/\s+(song|songs|gaana|gaane|music|track|tracks)\s*(chalao|bajao|lagao|sunao|baja do|chala do)?$/i, '')
    .replace(/\s+(chalao|bajao|lagao|sunao|baja do|chala do)$/i, '')
    .replace(/^(some|a|the|koi|kuch|ek)\s+/i, '')
    .trim();

  // Check if the cleaned phrase matches a mood ("relaxing", "romantic", "sad", etc.)
  for (const m of MOOD_SYNONYMS) {
    if (m.patterns.some((p) => p.test(lower))) {
      // Only treat as mood if user didn't name a specific multi-word song title like "Love Story"
      if (
        /\b(mood|music|song|songs|gaana|gaane|vibes?|something|koi|some|feeling)\b/i.test(lower) ||
        m.mood === queryCandidate.toLowerCase()
      ) {
        return { type: 'PLAY_MOOD', mood: m.mood, rawQuery: queryCandidate || m.mood };
      }
    }
  }

  // Check explicit genre intent
  for (const g of GENRE_KEYWORDS) {
    if (queryCandidate.toLowerCase() === g) {
      return { type: 'PLAY_GENRE', genre: g };
    }
  }

  if (queryCandidate.length >= 2) {
    return { type: 'PLAY_QUERY', query: queryCandidate };
  }

  // If raw text itself had a clear query after stripping polite fillers
  return { type: 'UNKNOWN', transcript: trimmed };
}
