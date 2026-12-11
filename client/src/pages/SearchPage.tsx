import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search as SearchIcon,
  Music,
  Sparkles,
  User,
  MapPin,
  Globe,
  Plus,
  Check,
  Play,
  Pause,
} from 'lucide-react';
import type { Song, Vibe, Artist } from '../types';
import { useAudio } from '../context/AudioContext';
import { getArtistAvatar, handleArtistImgError, handleTrackImgError } from '../utils/mediaFallback';

interface ExternalTrack {
  id: string;
  externalId: number;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  coverUrl: string;
  audioUrl: string;
  genre: string;
  releaseYear: number;
  isImported?: boolean;
  source: string;
}

export const SearchPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { playSong, currentSong, isPlaying } = useAudio();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [activeTab, setActiveTab] = useState<
    'all' | 'extractor' | 'songs' | 'artists' | 'vibes'
  >('all');

  const [results, setResults] = useState<{
    songs: Song[];
    vibes: Vibe[];
    artists: Artist[];
    albums: any[];
  }>({ songs: [], vibes: [], artists: [], albums: [] });

  const [extractedTracks, setExtractedTracks] = useState<ExternalTrack[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [importedSet, setImportedSet] = useState<Set<string>>(new Set());

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null && qParam !== query) {
      setQuery(qParam);
    }
  }, [searchParams]);

  const presets = [
    { index: '01', label: 'Atif Aslam', q: 'Atif Aslam', tag: 'Soulful Ballads' },
    { index: '02', label: 'Arijit Singh', q: 'Arijit Singh', tag: 'Heartbreak & Melodies' },
    { index: '03', label: 'Justin Bieber', q: 'Justin Bieber', tag: 'Global Pop' },
    { index: '04', label: 'Bhajans & Stutis', q: 'Hanuman', tag: 'Sacred Devotional' },
    { index: '05', label: 'Shreya Ghoshal', q: 'Shreya Ghoshal', tag: 'Classical Acoustic' },
    { index: '06', label: 'Masoom Sharma', q: 'Masoom Sharma', tag: 'Haryanvi Cuts' },
    { index: '07', label: 'Dhanda Nyoliwala', q: 'Dhanda Nyoliwala', tag: 'Underground Drill' },
    { index: '08', label: 'Sidhu Moose Wala', q: 'Sidhu Moose Wala', tag: 'Punjabi Anthems' },
  ];

  useEffect(() => {
    if (!query.trim()) {
      setResults({ songs: [], vibes: [], artists: [], albums: [] });
      setExtractedTracks([]);
      return;
    }

    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}`)
        .then((res) => res.json())
        .then((data) => setResults(data))
        .catch(console.error);

      setIsExtracting(true);
      fetch(`/api/external/search?q=${encodeURIComponent(query)}&limit=15`)
        .then((res) => res.json())
        .then((data) => {
          setExtractedTracks(data.results || []);
        })
        .catch(console.error)
        .finally(() => setIsExtracting(false));
    }, 280);

    return () => clearTimeout(timer);
  }, [query]);

  const handleImportTrack = async (track: ExternalTrack) => {
    setImportingId(track.id);
    try {
      const res = await fetch('/api/external/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: track.title,
          artist: track.artist,
          album: track.album,
          durationSec: track.durationSec,
          coverUrl: track.coverUrl,
          audioUrl: track.audioUrl,
          genre: track.genre,
          releaseYear: track.releaseYear,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setImportedSet((prev) => new Set([...prev, track.id]));
        playSong(data.song);
      }
    } catch (err) {
      console.error('Failed to import track:', err);
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="min-h-full bg-[#0E0E0C] text-[#F5F0E6] px-4 sm:px-6 lg:px-10 py-10 select-none">
      <div className="max-w-6xl mx-auto space-y-10">
        <div className="space-y-5 border-b border-[#F5F0E6]/12 pb-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <p className="font-mono-spec text-[10px] uppercase tracking-[0.22em] text-[#E85D2A]">
                ARCHIVE + LIVE STREAM SEARCH
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[#F5F0E6] mt-1 tracking-tight">
                Find a track.
              </h1>
            </div>

            <span className="self-start md:self-auto px-3 py-1 border border-[#E85D2A]/40 bg-[#151411] text-[#E85D2A] font-mono-spec text-[10px] uppercase tracking-wider flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" />
              <span>Online Search Active</span>
            </span>
          </div>

          <div className="relative">
            <SearchIcon className="w-5 h-5 text-[#8A8478] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              placeholder="Search tracks, artists, moods, or live streams..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-12 pr-6 py-4 bg-[#151411] border border-[#F5F0E6]/20 focus:border-[#E85D2A] text-sm text-[#F5F0E6] placeholder:text-[#5C5850] outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 pt-1 overflow-x-auto pb-1 scrollbar-none">
            {[
              { id: 'all', label: 'All' },
              { id: 'songs', label: `Catalog (${results.songs.length})` },
              { id: 'artists', label: `Artists (${results.artists.length})` },
              { id: 'extractor', label: `Live Stream (${extractedTracks.length})` },
              { id: 'vibes', label: `Vibes (${results.vibes.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3.5 py-1.5 border font-mono-spec text-[11px] uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#E85D2A] border-[#E85D2A] text-[#0E0E0C] font-bold'
                    : 'bg-[#151411] border-[#F5F0E6]/15 text-[#A8A195] hover:text-[#F5F0E6]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {!query.trim() ? (
          <div className="space-y-5">
            <p className="font-mono-spec text-[11px] uppercase tracking-[0.2em] text-[#8A8478]">
              SUGGESTED QUERIES
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#F5F0E6]/12">
              {presets.map((p) => (
                <button
                  key={p.label}
                  onClick={() => setQuery(p.q)}
                  className="p-5 border-b border-r border-[#F5F0E6]/12 bg-[#151411]/50 hover:bg-[#1D1B17] text-left flex flex-col justify-between gap-4 group transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between font-mono-spec text-[10px] text-[#8A8478]">
                    <span className="text-[#E85D2A]">{p.index}</span>
                    <span>{p.tag}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-lg text-[#F5F0E6] group-hover:text-[#E85D2A] transition-colors">
                      {p.label}
                    </span>
                    <span className="text-xs text-[#8A8478] group-hover:text-[#E85D2A]">→</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-12">
            {(activeTab === 'all' || activeTab === 'songs') &&
              results.songs.length > 0 && (
                <section className="space-y-4">
                  <h3 className="font-display text-xl font-extrabold text-[#F5F0E6] flex items-center gap-2">
                    <Music className="w-5 h-5 text-[#E85D2A]" />
                    <span>Catalog Songs ({results.songs.length})</span>
                  </h3>
                  <div className="border-t border-[#F5F0E6]/10 divide-y divide-[#F5F0E6]/10">
                    {results.songs.map((song) => {
                      const isCurrent = currentSong?.id === song.id;
                      return (
                        <div
                          key={song.id}
                          onClick={() => playSong(song, undefined, results.songs)}
                          className="flex items-center justify-between py-3 px-2 hover:bg-[#151411] cursor-pointer group transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={song.coverUrl}
                              alt=""
                              onError={handleTrackImgError}
                              className="w-11 h-11 object-cover border border-[#F5F0E6]/15 shrink-0"
                            />
                            <div className="min-w-0">
                              <p
                                className={`font-semibold text-sm truncate ${
                                  isCurrent ? 'text-[#E85D2A]' : 'text-[#F5F0E6] group-hover:text-[#E85D2A]'
                                }`}
                              >
                                {song.title}
                              </p>
                              <p className="text-xs text-[#8A8478] truncate">
                                {song.artist}
                              </p>
                            </div>
                          </div>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              playSong(song, undefined, results.songs);
                            }}
                            className="w-9 h-9 rounded-full bg-[#F5F0E6] hover:bg-[#E85D2A] text-[#0E0E0C] flex items-center justify-center shrink-0 ml-3 cursor-pointer transition-colors"
                          >
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

            {(activeTab === 'all' || activeTab === 'artists') &&
              results.artists.length > 0 && (
                <section className="space-y-4">
                  <h3 className="font-display text-xl font-extrabold text-[#F5F0E6] flex items-center gap-2">
                    <User className="w-5 h-5 text-[#E85D2A]" />
                    <span>Artists ({results.artists.length})</span>
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {results.artists.map((art) => (
                      <div
                        key={art.id}
                        onClick={() => navigate(`/artist/${art.id}`)}
                        className="bg-[#151411] border border-[#F5F0E6]/12 hover:border-[#E85D2A] p-4 text-center cursor-pointer transition-colors"
                      >
                        <img
                          src={getArtistAvatar(art.name, art.avatarUrl, art.songs?.[0]?.coverUrl)}
                          alt=""
                          aria-label={art.name}
                          onError={(e) => handleArtistImgError(e, art.songs?.[0]?.coverUrl)}
                          className="w-24 h-24 mx-auto object-cover mb-3 border border-[#F5F0E6]/15"
                        />
                        <h4 className="font-bold text-sm text-[#F5F0E6] truncate">
                          {art.name}
                        </h4>
                        <p className="font-mono-spec text-[10px] uppercase tracking-wider text-[#8A8478] mt-1">
                          Artist
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

            {(activeTab === 'all' || activeTab === 'extractor') && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xl font-extrabold text-[#F5F0E6] flex items-center gap-2">
                    <Globe className="w-5 h-5 text-[#E85D2A]" />
                    <span>Live Stream Releases ({extractedTracks.length})</span>
                  </h3>
                  {isExtracting && (
                    <span className="font-mono-spec text-[11px] uppercase tracking-wider text-[#E85D2A] animate-pulse">
                      Searching live catalog...
                    </span>
                  )}
                </div>

                {extractedTracks.length === 0 && !isExtracting ? (
                  <p className="text-xs text-[#8A8478]">
                    No external tracks found for "{query}".
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {extractedTracks.map((track) => {
                      const isCurrent = currentSong?.audioUrl === track.audioUrl;
                      const isImported =
                        track.isImported || importedSet.has(track.id);

                      return (
                        <div
                          key={track.id}
                          className="flex items-center justify-between p-3 border border-[#F5F0E6]/12 bg-[#151411] hover:border-[#F5F0E6]/35 transition-colors group"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="relative w-12 h-12 border border-[#F5F0E6]/15 overflow-hidden shrink-0">
                              <img
                                src={track.coverUrl}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                              <button
                                onClick={() =>
                                  playSong({
                                    id: track.id,
                                    title: track.title,
                                    artist: track.artist,
                                    album: track.album,
                                    durationSec: track.durationSec,
                                    coverUrl: track.coverUrl,
                                    audioUrl: track.audioUrl,
                                    genre: track.genre,
                                  })
                                }
                                className="absolute inset-0 bg-[#0E0E0C]/65 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-[#F5F0E6]"
                              >
                                {isCurrent && isPlaying ? (
                                  <Pause className="w-5 h-5" />
                                ) : (
                                  <Play className="w-5 h-5 fill-current ml-0.5" />
                                )}
                              </button>
                            </div>

                            <div className="min-w-0 flex-1">
                              <h4
                                className={`font-bold text-sm truncate ${
                                  isCurrent ? 'text-[#E85D2A]' : 'text-[#F5F0E6]'
                                }`}
                              >
                                {track.title}
                              </h4>
                              <p className="text-xs text-[#A8A195] truncate">
                                {track.artist}
                              </p>
                              <span className="font-mono-spec text-[10px] text-[#8A8478]">
                                {track.genre} • {track.releaseYear}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 ml-3">
                            <button
                              disabled={isImported || importingId === track.id}
                              onClick={() => handleImportTrack(track)}
                              className={`px-3.5 py-1.5 font-mono-spec text-[11px] uppercase tracking-wider font-bold transition-colors flex items-center gap-1 cursor-pointer ${
                                isImported
                                  ? 'border border-[#E85D2A]/40 text-[#E85D2A] cursor-default'
                                  : 'bg-[#E85D2A] hover:bg-[#F5F0E6] text-[#0E0E0C]'
                              }`}
                            >
                              {isImported ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Saved</span>
                                </>
                              ) : importingId === track.id ? (
                                <span>Saving...</span>
                              ) : (
                                <>
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Save</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {(activeTab === 'all' || activeTab === 'vibes') &&
              results.vibes.length > 0 && (
                <section className="space-y-4">
                  <h3 className="font-display text-xl font-extrabold text-[#F5F0E6] flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#E85D2A]" />
                    <span>Vibes ({results.vibes.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {results.vibes.map((vibe) => (
                      <div
                        key={vibe.id}
                        onClick={() => navigate(`/vibe/${vibe.id}`)}
                        className="bg-[#151411] border border-[#F5F0E6]/12 hover:border-[#E85D2A] p-4 group cursor-pointer transition-colors"
                      >
                        <div className="h-36 overflow-hidden mb-3 relative border border-[#F5F0E6]/10">
                          <img
                            src={vibe.coverUrl}
                            alt=""
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <span className="absolute top-2 right-2 px-2 py-0.5 font-mono-spec text-[10px] uppercase bg-[#0E0E0C]/85 text-[#E85D2A] border border-[#E85D2A]/40 font-bold">
                            {vibe.mood}
                          </span>
                        </div>
                        <h4 className="font-bold text-base text-[#F5F0E6] truncate">
                          {vibe.title}
                        </h4>
                        <p className="text-xs text-[#8A8478] flex items-center gap-1 mt-1">
                          <MapPin className="w-3 h-3 text-[#E85D2A]" />{' '}
                          {vibe.location} • {vibe.date}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
          </div>
        )}
      </div>
    </div>
  );
};
