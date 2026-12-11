import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Library, Plus, Heart, Clock, Compass, Radio, BarChart3, Users, Disc3, Play } from 'lucide-react';
import type { Artist } from '../types';
import { useAudio } from '../context/AudioContext';
import { getArtistAvatar, handleArtistImgError } from '../utils/mediaFallback';

export const Sidebar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { playSong } = useAudio();
  const [artists, setArtists] = useState<Artist[]>([]);
  const [userVibes, setUserVibes] = useState<any[]>([]);
  const [filterTab, setFilterTab] = useState<'all' | 'artists' | 'spaces'>('all');

  const fetchUserVibes = () => {
    const token = localStorage.getItem('vibe_token');
    if (!token) {
      setUserVibes([]);
      return;
    }
    fetch('/api/vibes', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setUserVibes(data);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetch('/api/artists')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setArtists(data.slice(0, 24));
        }
      })
      .catch(() => {});

    fetchUserVibes();
    const handleUpdate = () => fetchUserVibes();
    window.addEventListener('vibe_created', handleUpdate);
    window.addEventListener('vibe_auth_login', handleUpdate);
    window.addEventListener('vibe_auth_logout', handleUpdate);

    return () => {
      window.removeEventListener('vibe_created', handleUpdate);
      window.removeEventListener('vibe_auth_login', handleUpdate);
      window.removeEventListener('vibe_auth_logout', handleUpdate);
    };
  }, []);

  const isActive = (path: string) => location.pathname === path || location.pathname.startsWith(path + '/');

  const quickSpaces = [
    {
      path: '/liked-songs',
      title: 'Liked Songs',
      subtitle: 'Playlist • Saved Cuts',
      icon: Heart,
      gradient: 'from-[#450af5] via-[#6b4df9] to-[#c4efd9]',
      iconClass: 'text-white fill-white',
    },
    {
      path: '/my-vibes',
      title: 'My Vibes Journal',
      subtitle: 'Memories • Timeline',
      icon: Clock,
      gradient: 'from-[#D94E1F] to-[#0f5b29]',
      iconClass: 'text-black',
    },
    {
      path: '/playlists',
      title: 'Curated Playlists',
      subtitle: 'Mood Mixes & Collections',
      icon: Disc3,
      gradient: 'from-[#e13300] to-[#f59b23]',
      iconClass: 'text-white',
    },
    {
      path: '/genres',
      title: 'Genres & Radio',
      subtitle: 'Stations • Infinite Stream',
      icon: Radio,
      gradient: 'from-[#1e3264] to-[#509bf5]',
      iconClass: 'text-white',
    },
    {
      path: '/live',
      title: 'Live Lounge',
      subtitle: 'Sync Room • Online Now',
      icon: Users,
      gradient: 'from-[#8d67ab] to-[#e8115b]',
      iconClass: 'text-white',
    },
    {
      path: '/explore',
      title: 'Community Vibes',
      subtitle: 'Discover Listeners',
      icon: Compass,
      gradient: 'from-[#006450] to-[#E85D2A]',
      iconClass: 'text-white',
    },
    {
      path: '/analytics',
      title: 'Listening Stats',
      subtitle: 'Top Artists & Minutes',
      icon: BarChart3,
      gradient: 'from-[#1D1B17] to-[#535353]',
      iconClass: 'text-[#E85D2A]',
    },
  ];

  const handlePlayArtistQuick = (e: React.MouseEvent, artist: Artist) => {
    e.preventDefault();
    e.stopPropagation();
    if (artist.songs && artist.songs.length > 0) {
      playSong(artist.songs[0], undefined, artist.songs);
    } else {
      navigate(`/artist/${artist.id}`);
    }
  };

  return (
    <aside className="hidden lg:flex flex-col w-[268px] xl:w-[290px] bg-[#0E0E0C] rounded-lg overflow-hidden shrink-0 select-none h-full border border-white/[0.04]">
      {/* Library Header */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between">
        <Link
          to="/playlists"
          className="flex items-center gap-3 text-[#A8A195] hover:text-white transition-colors group"
        >
          <Library className="w-6 h-6 group-hover:scale-105 transition-transform" />
          <span className="font-bold text-[15px] tracking-tight">Your Library</span>
        </Link>

        <Link
          to="/create-vibe"
          className="w-8 h-8 rounded-full flex items-center justify-center text-[#A8A195] hover:text-white hover:bg-[#1f1f1f] transition-all"
          title="Create a new Vibe memory"
        >
          <Plus className="w-5 h-5" />
        </Link>
      </div>

      {/* Filter Pills */}
      <div className="px-4 pb-3 flex items-center gap-2">
        {[
          { id: 'all', label: 'All' },
          { id: 'spaces', label: 'Collections' },
          { id: 'artists', label: 'Artists' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterTab(tab.id as any)}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              filterTab === tab.id
                ? 'bg-white text-black'
                : 'bg-[#232323] text-white hover:bg-[#2a2a2a]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Scrollable Library Items */}
      <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-1">
        {(filterTab === 'all' || filterTab === 'spaces') && (
          <div className="space-y-0.5">
            {quickSpaces.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 p-2 rounded-md transition-colors group ${
                    active ? 'bg-[#232323]' : 'hover:bg-[#1f1f1f]'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-md bg-gradient-to-br ${item.gradient} flex items-center justify-center shrink-0 shadow-md`}
                  >
                    <Icon className={`w-5 h-5 ${item.iconClass}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-semibold truncate ${
                        active ? 'text-[#E85D2A]' : 'text-white'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-xs text-[#A8A195] truncate">{item.subtitle}</p>
                  </div>
                </Link>
              );
            })}

            {userVibes.length > 0 && (
              <div className="pt-2 space-y-0.5 border-t border-white/5 mt-2">
                <div className="px-2 py-1 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#a7a7a7]">
                    Your Playlists ({userVibes.length})
                  </span>
                  <Link
                    to="/playlists"
                    className="text-[11px] font-semibold text-[#A8A195] hover:text-white hover:underline"
                  >
                    View all
                  </Link>
                </div>
                {userVibes.map((vibe) => {
                  const active = location.pathname === `/vibe/${vibe.id}`;
                  return (
                    <Link
                      key={vibe.id}
                      to={`/vibe/${vibe.id}`}
                      className={`flex items-center gap-3 p-2 rounded-md transition-colors group ${
                        active ? 'bg-[#232323]' : 'hover:bg-[#1f1f1f]'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-md overflow-hidden bg-[#242424] shrink-0 border border-white/5">
                        {vibe.coverUrl ? (
                          <img
                            src={vibe.coverUrl}
                            alt=""
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-[#1D1B17] text-[#E85D2A]">
                            <Disc3 className="w-5 h-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold truncate ${
                            active ? 'text-[#E85D2A]' : 'text-white'
                          }`}
                        >
                          {vibe.title}
                        </p>
                        <p className="text-xs text-[#A8A195] truncate">
                          Playlist • {vibe.songs?.length || vibe.songCount || 0} tracks
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {(filterTab === 'all' || filterTab === 'artists') && artists.length > 0 && (
          <div className="pt-2">
            {filterTab === 'all' && (
              <div className="px-2 py-1.5 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#a7a7a7]">
                  Artists
                </span>
                <Link
                  to="/artists"
                  className="text-[11px] font-semibold text-[#A8A195] hover:text-white hover:underline"
                >
                  Show all
                </Link>
              </div>
            )}

            <div className="space-y-0.5">
              {artists.map((artist) => {
                const active = isActive(`/artist/${artist.id}`);
                return (
                  <Link
                    key={artist.id}
                    to={`/artist/${artist.id}`}
                    className={`flex items-center gap-3 p-2 rounded-md transition-colors group ${
                      active ? 'bg-[#232323]' : 'hover:bg-[#1f1f1f]'
                    }`}
                  >
                    <div className="relative w-12 h-12 rounded-full overflow-hidden shrink-0 bg-[#1D1B17]">
                      <img
                        src={getArtistAvatar(artist.name, artist.avatarUrl, artist.songs?.[0]?.coverUrl)}
                        alt=""
                        aria-label={artist.name}
                        onError={(e) => handleArtistImgError(e, artist.songs?.[0]?.coverUrl)}
                        className="w-full h-full object-cover text-transparent select-none"
                      />
                      <button
                        onClick={(e) => handlePlayArtistQuick(e, artist)}
                        className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white"
                        title={`Play ${artist.name}`}
                      >
                        <Play className="w-4 h-4 fill-white ml-0.5" />
                      </button>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-semibold truncate ${
                          active ? 'text-[#E85D2A]' : 'text-white'
                        }`}
                      >
                        {artist.name}
                      </p>
                      <p className="text-xs text-[#A8A195] truncate">
                        Artist • {artist.songCount || artist.songs?.length || 1} songs
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

