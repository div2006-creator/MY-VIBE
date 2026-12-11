import React, { useEffect, useState } from 'react';
import { ListMusic, Plus, Play, Pause, Trash2, Music2, Sparkles } from 'lucide-react';
import { useAudio } from '../context/AudioContext';
import { useAuth } from '../context/AuthContext';
import type { Playlist, Song } from '../types';

export const PlaylistsPage: React.FC = () => {
  const { currentSong, isPlaying, playSong, togglePlay } = useAudio();
  const { user, token } = useAuth();
  const [allSongs, setAllSongs] = useState<Song[]>([]);
  const [userPlaylists, setUserPlaylists] = useState<Playlist[]>([]);
  const [curatedPlaylists, setCuratedPlaylists] = useState<Playlist[]>([]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [selectedSongIds, setSelectedSongIds] = useState<string[]>([]);

  const activeUserId = user?.id || (() => {
    try {
      const cached = localStorage.getItem('vibe_user');
      return cached ? JSON.parse(cached).id : null;
    } catch {
      return null;
    }
  })();

  const storageKey = activeUserId ? `vibe_user_playlists_${activeUserId}` : 'vibe_user_playlists_guest';

  // 1. Initial Load of Songs & Local Playlists
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setUserPlaylists(parsed);
        }
      }
    } catch { }

    fetch('/api/songs')
      .then((res) => res.json())
      .then((data: Song[]) => {
        if (Array.isArray(data)) {
          setAllSongs(data);
          // Set Curated starter playlists
          setCuratedPlaylists([
            {
              id: 'curated-late-night',
              title: 'Late Night Coding Beats',
              description: 'Ambient lo-fi & synth wave beats to stay focused through late night bug fixing sessions.',
              coverUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80',
              isPublic: true,
              songCount: Math.min(10, data.length),
              songs: data.slice(0, 10),
              createdAt: '2026-08-10',
            },
            {
              id: 'curated-monsoon',
              title: 'Monsoon Chai & Rain Melodies',
              description: 'Soft rain, acoustic guitars, and gentle piano tunes for cozy rainy mornings.',
              coverUrl: 'https://images.unsplash.com/photo-1519692933481-e162a57d6721?auto=format&fit=crop&w=800&q=80',
              isPublic: true,
              songCount: Math.min(6, data.length),
              songs: data.slice(2, 8),
              createdAt: '2026-08-15',
            },
            {
              id: 'curated-highway',
              title: 'Highway Sunset Drive',
              description: 'Upbeat indie pop and retro synthwave for coastal weekend drives.',
              coverUrl: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=800&q=80',
              isPublic: true,
              songCount: Math.min(8, data.length),
              songs: data.slice(4, 12),
              createdAt: '2026-08-20',
            },
          ]);
        }
      })
      .catch(console.error);
  }, [storageKey]);

  // 2. Fetch User's Real Playlists / Vibes from Backend
  useEffect(() => {
    const currentToken = token || localStorage.getItem('vibe_token');
    if (!currentToken) return;

    fetch('/api/vibes', {
      headers: { Authorization: `Bearer ${currentToken}` },
    })
      .then((res) => res.json())
      .then((data: any[]) => {
        if (Array.isArray(data) && data.length > 0) {
          const mapped: Playlist[] = data.map((v) => ({
            id: v.id,
            title: v.title,
            description: v.story || v.mood || 'Personal curated soundtrack.',
            coverUrl:
              v.coverUrl ||
              v.songs?.[0]?.coverUrl ||
              'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80',
            isPublic: true,
            songCount: v.songs?.length || v.songCount || 0,
            songs: v.songs || [],
            createdAt: v.createdAt ? String(v.createdAt).split('T')[0] : '2026-11-30',
          }));
          setUserPlaylists(mapped);
          try {
            localStorage.setItem(storageKey, JSON.stringify(mapped));
          } catch { }
        }
      })
      .catch((err) => {
        console.warn('Failed to load user vibes/playlists:', err);
      });
  }, [token, storageKey]);

  // 3. Create New Playlist
  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const currentToken = token || localStorage.getItem('vibe_token');
    const songList = selectedSongIds.length > 0
      ? allSongs.filter((s) => selectedSongIds.includes(s.id))
      : allSongs.slice(0, 5);

    const defaultCover = songList[0]?.coverUrl || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80';

    if (currentToken) {
      try {
        const res = await fetch('/api/vibes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${currentToken}`,
          },
          body: JSON.stringify({
            title: newTitle,
            date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
            location: 'Personal Playlist',
            mood: 'Curated Sound Mix',
            story: newDesc || 'User curated sound mix',
            coverUrl: defaultCover,
            songIds: Array.from(new Set(songList.map((s) => s.id).filter(Boolean))),
            songRefs: songList.map((s) => ({ id: s.id, title: s.title, artist: s.artist })),
          }),
        });

        if (res.ok) {
          const createdVibe = await res.json();
          const newP: Playlist = {
            id: createdVibe.id,
            title: createdVibe.title || newTitle,
            description: newDesc || 'User curated sound mix',
            coverUrl: defaultCover,
            isPublic: true,
            songCount: songList.length,
            songs: songList,
            createdAt: new Date().toISOString().split('T')[0],
          };

          const updated = [newP, ...userPlaylists];
          setUserPlaylists(updated);
          try {
            localStorage.setItem(storageKey, JSON.stringify(updated));
          } catch { }
          setNewTitle('');
          setNewDesc('');
          setSelectedSongIds([]);
          setIsCreateOpen(false);
          return;
        }
      } catch (err) {
        console.error('Server create playlist error:', err);
      }
    }

    // Local Fallback if offline or guest
    const localNewP: Playlist = {
      id: `p-${Date.now()}`,
      title: newTitle,
      description: newDesc || 'User curated sound mix',
      coverUrl: defaultCover,
      isPublic: true,
      songCount: songList.length,
      songs: songList,
      createdAt: new Date().toISOString().split('T')[0],
    };

    const updated = [localNewP, ...userPlaylists];
    setUserPlaylists(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch { }
    setNewTitle('');
    setNewDesc('');
    setSelectedSongIds([]);
    setIsCreateOpen(false);
  };

  // 4. Delete Playlist
  const deletePlaylist = async (id: string) => {
    const currentToken = token || localStorage.getItem('vibe_token');
    if (currentToken && !id.startsWith('curated-') && !id.startsWith('p-')) {
      try {
        await fetch(`/api/vibes/${id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${currentToken}` },
        });
      } catch (err) {
        console.error('Failed to delete playlist from backend:', err);
      }
    }

    const updated = userPlaylists.filter((p) => p.id !== id);
    setUserPlaylists(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch { }
  };

  return (
    <div className="min-h-full pb-28 lg:pb-12 max-w-7xl mx-auto px-4 md:px-8 pt-6 space-y-8 select-none">

      {/* Page Title */}
      <div className="bg-gradient-to-r from-[#1ed760]/20 via-[#181818] to-[#181818] p-6 md:p-8 rounded-2xl border border-white/10 flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ListMusic className="w-5 h-5 text-[#1ed760]" />
            <span className="text-xs uppercase tracking-widest text-[#1ed760] font-bold">
              {user ? `${user.name}'s Library` : 'Curated Sound Mixes'}
            </span>
          </div>
          <h1 className="text-3xl font-extrabold text-white">Your Playlists & Mixes</h1>
          <p className="text-xs md:text-sm text-[#b3b3b3] mt-1">
            Build custom playlists, browse your memory mixes, or listen to curated sound collections.
          </p>
        </div>

        <button
          onClick={() => setIsCreateOpen(true)}
          className="flex items-center gap-2 px-6 py-3 rounded-full font-bold text-sm bg-[#1ed760] hover:bg-[#3be477] text-black shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          <span>New Playlist</span>
        </button>
      </div>

      {/* Create Playlist Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-fade-in">
          <div className="relative w-full max-w-lg bg-[#181818] rounded-2xl p-6 border border-white/10 shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-4">Create New Playlist</h3>
            <form onSubmit={handleCreatePlaylist} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#b3b3b3] mb-1">Playlist Title</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Midnight Coding Energy"
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-[#1ed760]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#b3b3b3] mb-1">Description (Optional)</label>
                <textarea
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="What is the story or mood of this mix?"
                  rows={2}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-[#1ed760]"
                />
              </div>

              {allSongs.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[#b3b3b3] mb-1.5">
                    Select Starting Songs ({selectedSongIds.length} chosen)
                  </label>
                  <div className="max-h-44 overflow-y-auto space-y-1.5 p-2 rounded-xl bg-black/40 border border-white/5">
                    {allSongs.slice(0, 30).map((s) => {
                      const selected = selectedSongIds.includes(s.id);
                      return (
                        <div
                          key={s.id}
                          onClick={() => {
                            if (selected) {
                              setSelectedSongIds(selectedSongIds.filter((id) => id !== s.id));
                            } else {
                              setSelectedSongIds([...selectedSongIds, s.id]);
                            }
                          }}
                          className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${selected ? 'bg-[#1ed760]/20 text-[#1ed760]' : 'hover:bg-white/5 text-white'
                            }`}
                        >
                          <img src={s.coverUrl} alt="" className="w-8 h-8 rounded object-cover" />
                          <div className="min-w-0 flex-1 text-left">
                            <p className="text-xs font-semibold truncate">{s.title}</p>
                            <p className="text-[11px] text-[#b3b3b3] truncate">{s.artist}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-[#b3b3b3] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full text-xs font-bold bg-[#1ed760] text-black hover:bg-[#3be477] transition-all cursor-pointer"
                >
                  Save Playlist
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User's Own Playlists Section */}
      {userPlaylists.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#1ed760]" />
            <h2 className="text-xl font-bold text-white tracking-tight">Your Personal Playlists</h2>
            <span className="text-xs font-semibold text-[#b3b3b3]">({userPlaylists.length})</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {userPlaylists.map((playlist) => {
              const isPlaylistPlaying =
                currentSong && playlist.songs.some((s) => s.id === currentSong.id) && isPlaying;

              return (
                <div
                  key={playlist.id}
                  className="group bg-[#181818] hover:bg-[#282828] rounded-xl p-5 border border-white/5 hover:border-white/10 hover:scale-[1.01] transition-all flex flex-col justify-between shadow-lg"
                >
                  <div>
                    <div className="relative aspect-video rounded-lg overflow-hidden mb-4 bg-[#282828]">
                      <img
                        src={playlist.coverUrl}
                        alt={playlist.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <button
                          onClick={() => {
                            if (isPlaylistPlaying) togglePlay();
                            else if (playlist.songs.length > 0)
                              playSong(playlist.songs[0], undefined, playlist.songs);
                          }}
                          className="w-14 h-14 rounded-full bg-[#1ed760] text-black flex items-center justify-center shadow-xl hover:scale-110 active:scale-95 transition-transform font-bold cursor-pointer"
                        >
                          {isPlaylistPlaying ? (
                            <Pause className="w-6 h-6 fill-current" />
                          ) : (
                            <Play className="w-6 h-6 fill-current ml-0.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <h3 className="text-base font-bold text-white mb-1 group-hover:text-[#1ed760] transition-colors truncate">
                      {playlist.title}
                    </h3>
                    <p className="text-xs text-[#b3b3b3] leading-relaxed line-clamp-2">
                      {playlist.description}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-white/5 flex items-center justify-between text-xs text-[#b3b3b3]">
                    <span>{playlist.songCount || playlist.songs.length} Tracks</span>
                    <button
                      onClick={() => deletePlaylist(playlist.id)}
                      className="p-1.5 rounded-full text-[#b3b3b3] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="Delete Playlist"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Curated Sound Collections Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Music2 className="w-5 h-5 text-[#4cb3ff]" />
          <h2 className="text-xl font-bold text-white tracking-tight">Curated Sound Collections</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {curatedPlaylists.map((playlist) => {
            const isPlaylistPlaying =
              currentSong && playlist.songs.some((s) => s.id === currentSong.id) && isPlaying;

            return (
              <div
                key={playlist.id}
                className="group bg-[#181818] hover:bg-[#282828] rounded-xl p-5 border border-white/5 hover:border-white/10 hover:scale-[1.01] transition-all flex flex-col justify-between shadow-lg"
              >
                <div>
                  <div className="relative aspect-video rounded-lg overflow-hidden mb-4 bg-[#282828]">
                    <img
                      src={playlist.coverUrl}
                      alt={playlist.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <button
                        onClick={() => {
                          if (isPlaylistPlaying) togglePlay();
                          else if (playlist.songs.length > 0)
                            playSong(playlist.songs[0], undefined, playlist.songs);
                        }}
                        className="w-14 h-14 rounded-full bg-[#1ed760] text-black flex items-center justify-center shadow-xl hover:scale-110 active:scale-95 transition-transform font-bold cursor-pointer"
                      >
                        {isPlaylistPlaying ? (
                          <Pause className="w-6 h-6 fill-current" />
                        ) : (
                          <Play className="w-6 h-6 fill-current ml-0.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-white mb-1 group-hover:text-[#1ed760] transition-colors truncate">
                    {playlist.title}
                  </h3>
                  <p className="text-xs text-[#b3b3b3] leading-relaxed line-clamp-2">
                    {playlist.description}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-white/5 flex items-center justify-between text-xs text-[#b3b3b3]">
                  <span>{playlist.songCount || playlist.songs.length} Tracks</span>
                  <span className="text-[11px] text-[#717171]">Curated Mix</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

    </div>
  );
};
