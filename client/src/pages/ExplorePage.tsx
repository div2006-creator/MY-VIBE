import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Heart, MapPin, Play, Radio, Search, Sparkles } from 'lucide-react';
import type { Artist, ExploreCategory, Song } from '../types';
import { useAudio } from '../context/AudioContext';
import {
  FEATURED_COLLECTIONS,
  MOOD_DEFINITIONS,
  formatEditorialDuration,
  getSongsForCollection,
  getSongsForMood,
} from '../utils/editorialCatalog';
import { getArtistAvatar, handleArtistImgError, handleTrackImgError } from '../utils/mediaFallback';

export const ExplorePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { playVibe, playSong, currentSong, toggleLike, isLiked } = useAudio();

  const [categories, setCategories] = useState<ExploreCategory[]>([]);
  const [allSongs, setAllSongs] = useState<Song[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<string>('all');

  const initialMood = searchParams.get('mood') || MOOD_DEFINITIONS[0].id;
  const [selectedMoodId, setSelectedMoodId] = useState<string>(initialMood);

  useEffect(() => {
    const moodParam = searchParams.get('mood');
    if (moodParam && MOOD_DEFINITIONS.some((m) => m.id === moodParam)) {
      setSelectedMoodId(moodParam);
    }
  }, [searchParams]);

  useEffect(() => {
    Promise.all([
      fetch('/api/vibes/explore').then((res) => res.json()).catch(() => []),
      fetch('/api/songs').then((res) => res.json()).catch(() => []),
      fetch('/api/artists').then((res) => res.json()).catch(() => []),
    ]).then(([exploreData, songsData, artistsData]) => {
      setCategories(Array.isArray(exploreData) ? exploreData : []);
      setAllSongs(Array.isArray(songsData) ? songsData : []);
      setArtists(Array.isArray(artistsData) ? artistsData : []);
    });
  }, []);

  const genreFilters = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of allSongs) {
      const g = (s.genre || '').trim();
      if (g) counts.set(g, (counts.get(g) || 0) + 1);
    }
    return ['all', ...Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 7).map((e) => e[0])];
  }, [allSongs]);

  const activeMood = useMemo(
    () => MOOD_DEFINITIONS.find((m) => m.id === selectedMoodId) || MOOD_DEFINITIONS[0],
    [selectedMoodId]
  );

  const moodTracks = useMemo(
    () => getSongsForMood(allSongs, selectedMoodId, 12),
    [allSongs, selectedMoodId]
  );

  const filteredRecentTracks = useMemo(() => {
    let list = allSongs;
    if (selectedGenre !== 'all') {
      list = list.filter((s) => (s.genre || '').toLowerCase() === selectedGenre.toLowerCase());
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.artist.toLowerCase().includes(q) ||
          (s.genre || '').toLowerCase().includes(q)
      );
    }
    return list.slice(0, 14);
  }, [allSongs, selectedGenre, searchQuery]);

  const allVibes = useMemo(() => {
    const seen = new Set<string>();
    const list = [];
    for (const cat of categories) {
      for (const v of cat.vibes || []) {
        if (!seen.has(v.id)) {
          seen.add(v.id);
          list.push(v);
        }
      }
    }
    return list;
  }, [categories]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <div className="min-h-full bg-[#0E0E0C] text-[#F5F0E6] select-none">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-16">
        {/* Editorial Magazine Masthead + Inline Search */}
        <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end border-b border-[#F5F0E6]/12 pb-10">
          <div className="lg:col-span-7 space-y-3">
            <p className="font-mono-spec text-[10px] uppercase tracking-[0.22em] text-[#E85D2A]">
              EXPLORE // DISCOVERY MAGAZINE
            </p>
            <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight leading-[0.95]">
              Sounds without <span className="font-serif italic font-normal text-[#E85D2A]">borders.</span>
            </h1>
            <p className="text-sm sm:text-base text-[#A8A195] max-w-xl">
              Navigate real recordings by mood, genre, artist, and curated collection—zero filler.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="lg:col-span-5 space-y-2">
            <div className="flex items-center border border-[#F5F0E6]/20 focus-within:border-[#E85D2A] bg-[#151411] transition-colors">
              <Search className="w-4 h-4 text-[#8A8478] ml-4 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter here or press Enter for live search..."
                className="w-full px-3 py-3.5 bg-transparent text-sm text-[#F5F0E6] placeholder-[#5C5850] outline-none"
              />
              {searchQuery.trim() && (
                <button
                  type="submit"
                  className="px-4 py-3.5 bg-[#E85D2A] text-[#0E0E0C] font-mono-spec text-[10px] uppercase font-bold tracking-wider shrink-0 cursor-pointer"
                >
                  Live Search →
                </button>
              )}
            </div>
          </form>
        </header>

        {/* Mood-Based Discovery */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="font-mono-spec text-[10px] uppercase tracking-[0.2em] text-[#E85D2A]">
                01 // MOOD DISCOVERY
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
                {activeMood.label} Frequency
              </h2>
            </div>
            <button
              type="button"
              onClick={() => moodTracks.length > 0 && playSong(moodTracks[0], undefined, moodTracks)}
              className="self-start sm:self-auto px-5 py-2.5 bg-[#F5F0E6] hover:bg-[#E85D2A] text-[#0E0E0C] font-mono-spec text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              Play {activeMood.label} →
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            {MOOD_DEFINITIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedMoodId(m.id);
                  setSearchParams({ mood: m.id });
                }}
                className={`px-4 py-2 border font-mono-spec text-[11px] uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                  selectedMoodId === m.id
                    ? 'bg-[#E85D2A] border-[#E85D2A] text-[#0E0E0C] font-bold'
                    : 'bg-[#151411] border-[#F5F0E6]/15 text-[#C8C0B2] hover:border-[#F5F0E6]/40'
                }`}
              >
                {m.index} / {m.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {moodTracks.slice(0, 6).map((song) => {
              const isCurrent = currentSong?.id === song.id;
              return (
                <div
                  key={song.id}
                  onClick={() => playSong(song, undefined, moodTracks)}
                  className="p-3.5 border border-[#F5F0E6]/12 bg-[#151411] hover:border-[#E85D2A]/60 flex items-center justify-between gap-3 cursor-pointer group transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={song.coverUrl}
                      alt=""
                      loading="lazy"
                      onError={handleTrackImgError}
                      className="w-12 h-12 object-cover border border-[#F5F0E6]/12 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold truncate ${isCurrent ? 'text-[#E85D2A]' : 'text-[#F5F0E6] group-hover:text-[#E85D2A]'}`}>
                        {song.title}
                      </p>
                      <p className="text-xs text-[#8A8478] truncate">{song.artist}</p>
                    </div>
                  </div>
                  <Play className="w-4 h-4 text-[#8A8478] group-hover:text-[#E85D2A] shrink-0" />
                </div>
              );
            })}
          </div>
        </section>

        {/* Genre Exploration & Recently Added Tracks */}
        <section className="space-y-6 border-t border-[#F5F0E6]/12 pt-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono-spec text-[10px] uppercase tracking-[0.2em] text-[#D69E4E]">
                02 // GENRES & RECENT ADDITIONS
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
                Filter the live catalog
              </h2>
            </div>

            <Link
              to="/genres"
              className="inline-flex items-center gap-1.5 font-mono-spec text-xs uppercase tracking-wider text-[#C8C0B2] hover:text-[#E85D2A]"
            >
              <Radio className="w-3.5 h-3.5 text-[#E85D2A]" />
              <span>Open Radio Stations →</span>
            </Link>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {genreFilters.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedGenre(g)}
                className={`px-3.5 py-1.5 border font-mono-spec text-[11px] uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                  selectedGenre === g
                    ? 'bg-[#F5F0E6] border-[#F5F0E6] text-[#0E0E0C] font-bold'
                    : 'bg-transparent border-[#F5F0E6]/15 text-[#8A8478] hover:text-[#F5F0E6]'
                }`}
              >
                {g === 'all' ? 'All Genres' : g}
              </button>
            ))}
          </div>

          <div className="border-t border-[#F5F0E6]/10 divide-y divide-[#F5F0E6]/10">
            {filteredRecentTracks.map((song, idx) => {
              const isCurrent = currentSong?.id === song.id;
              const liked = isLiked(song.id);
              return (
                <div
                  key={song.id}
                  onClick={() => playSong(song, undefined, filteredRecentTracks)}
                  className="py-3 px-2 flex items-center justify-between gap-4 hover:bg-[#151411] cursor-pointer group transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="font-mono-spec text-xs text-[#5C5850] w-6 shrink-0">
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
                      <p className={`text-sm font-semibold truncate ${isCurrent ? 'text-[#E85D2A]' : 'text-[#F5F0E6] group-hover:text-[#E85D2A]'}`}>
                        {song.title}
                      </p>
                      <p className="text-xs text-[#8A8478] truncate">
                        {song.artist} {song.album ? `• ${song.album}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {song.genre && (
                      <span className="hidden sm:inline font-mono-spec text-[10px] uppercase tracking-wider text-[#8A8478] border border-[#F5F0E6]/12 px-2 py-0.5">
                        {song.genre}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLike(song.id);
                      }}
                      className="p-1.5 text-[#8A8478] hover:text-[#E85D2A] cursor-pointer"
                    >
                      <Heart className={`w-3.5 h-3.5 ${liked ? 'text-[#E85D2A] fill-[#E85D2A]' : ''}`} />
                    </button>
                    <span className="font-mono-spec text-[11px] text-[#8A8478] tabular-nums w-10 text-right">
                      {formatEditorialDuration(song.durationSec)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Featured Artists */}
        <section className="space-y-6 border-t border-[#F5F0E6]/12 pt-12">
          <div className="flex items-end justify-between">
            <div>
              <p className="font-mono-spec text-[10px] uppercase tracking-[0.2em] text-[#E85D2A]">
                03 // FEATURED ARTISTS
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
                Voices in the archive
              </h2>
            </div>
            <Link
              to="/artists"
              className="font-mono-spec text-xs uppercase tracking-wider text-[#C8C0B2] hover:text-[#E85D2A]"
            >
              All Artists →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
            {artists.slice(0, 6).map((art) => (
              <Link
                key={art.id}
                to={`/artist/${art.id}`}
                className="group border border-[#F5F0E6]/12 bg-[#151411] hover:border-[#E85D2A]/60 p-3 space-y-2.5 transition-colors"
              >
                <div className="aspect-square overflow-hidden bg-[#0E0E0C]">
                  <img
                    src={getArtistAvatar(art.name, art.avatarUrl, art.songs?.[0]?.coverUrl)}
                    alt={art.name}
                    loading="lazy"
                    onError={(e) => handleArtistImgError(e, art.songs?.[0]?.coverUrl)}
                    className="w-full h-full object-cover grayscale group-hover:grayscale-0 group-hover:scale-105 transition-all duration-500"
                  />
                </div>
                <p className="text-xs font-bold text-[#F5F0E6] group-hover:text-[#E85D2A] truncate">
                  {art.name}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Curated Collections & User Vibe Soundtracks */}
        <section className="space-y-6 border-t border-[#F5F0E6]/12 pt-12">
          <div className="flex items-end justify-between">
            <div>
              <p className="font-mono-spec text-[10px] uppercase tracking-[0.2em] text-[#7F917A]">
                04 // CURATED PLAYLISTS & MEMORY VIBES
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
                Editorial & Community Editions
              </h2>
            </div>
            <Link
              to="/playlists"
              className="inline-flex items-center gap-1 font-mono-spec text-xs uppercase tracking-wider text-[#C8C0B2] hover:text-[#E85D2A]"
            >
              <span>Manage Playlists</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURED_COLLECTIONS.slice(0, 3).map((col) => {
              const songs = getSongsForCollection(allSongs, col, 10);
              return (
                <div
                  key={col.id}
                  onClick={() => songs.length > 0 && playSong(songs[0], undefined, songs)}
                  className="border border-[#F5F0E6]/14 bg-[#151411] hover:border-[#E85D2A]/60 p-5 space-y-4 cursor-pointer group transition-colors"
                >
                  <div className="flex items-center justify-between font-mono-spec text-[10px] uppercase tracking-[0.18em] text-[#8A8478]">
                    <span className="text-[#E85D2A]">{col.index} // EDITION</span>
                    <span>{songs.length} Tracks</span>
                  </div>
                  <h3 className="font-display text-xl font-extrabold text-[#F5F0E6] group-hover:text-[#E85D2A] transition-colors">
                    {col.title}
                  </h3>
                  <p className="text-xs text-[#A8A195] leading-relaxed">{col.subtitle}</p>
                </div>
              );
            })}

            {allVibes.slice(0, 3).map((vibe) => (
              <div
                key={vibe.id}
                onClick={() => navigate(`/vibe/${vibe.id}`)}
                className="border border-[#F5F0E6]/14 bg-[#151411] hover:border-[#E85D2A]/60 p-5 space-y-4 cursor-pointer group transition-colors flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between font-mono-spec text-[10px] uppercase tracking-[0.16em] text-[#8A8478]">
                    <span className="flex items-center gap-1 text-[#D69E4E]">
                      <Sparkles className="w-3 h-3" />
                      {vibe.mood}
                    </span>
                    <span>{vibe.songCount || vibe.songs?.length || 0} Tracks</span>
                  </div>
                  <h3 className="font-display text-xl font-extrabold text-[#F5F0E6] group-hover:text-[#E85D2A] transition-colors">
                    {vibe.title}
                  </h3>
                  <p className="text-xs text-[#A8A195] line-clamp-2">{vibe.story}</p>
                </div>

                <div className="pt-3 border-t border-[#F5F0E6]/10 flex items-center justify-between text-[11px] font-mono-spec text-[#8A8478]">
                  <span className="flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 text-[#E85D2A]" />
                    {vibe.location}
                  </span>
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
                    className="text-[#F5F0E6] hover:text-[#E85D2A] font-bold cursor-pointer"
                  >
                    Play →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
