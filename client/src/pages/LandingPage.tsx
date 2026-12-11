import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, Play, Music, MapPin, Calendar, ArrowRight } from 'lucide-react';
import type { Vibe } from '../types';
import { useAudio } from '../context/AudioContext';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { playVibe } = useAudio();
  const [featuredVibes, setFeaturedVibes] = useState<Vibe[]>([]);

  useEffect(() => {
    fetch('/api/vibes')
      .then((res) => res.json())
      .then((data) => setFeaturedVibes(Array.isArray(data) ? data.slice(0, 3) : []))
      .catch((err) => console.error('Fetch landing vibes error:', err));
  }, []);

  return (
    <div className="min-h-screen bg-[#0E0E0C] text-[#F5F0E6] selection:bg-[#E85D2A] selection:text-[#0E0E0C]">
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24 space-y-12">
        <div className="space-y-6">
          <p className="font-mono-spec text-[11px] uppercase tracking-[0.22em] text-[#E85D2A]">
            VIBE // MUSIC FOR EVERY VERSION OF YOU.
          </p>

          <h1 className="font-display text-5xl sm:text-7xl lg:text-8xl font-extrabold tracking-tight leading-[0.92]">
            FIND YOUR <br />
            <span className="font-serif italic font-normal text-[#E85D2A]">OWN FREQUENCY.</span>
          </h1>

          <p className="max-w-xl text-base sm:text-lg text-[#C8C0B2] font-light leading-relaxed">
            Not everything needs a genre. Sometimes, you just need a feeling.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              to="/explore"
              className="px-7 py-3.5 bg-[#E85D2A] hover:bg-[#F5F0E6] text-[#0E0E0C] font-display font-bold text-xs uppercase tracking-[0.16em] inline-flex items-center gap-2 transition-colors"
            >
              <span>EXPLORE VIBE</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              to="/create-vibe"
              className="px-7 py-3.5 border border-[#F5F0E6]/25 hover:border-[#E85D2A] text-[#F5F0E6] font-mono-spec text-xs uppercase tracking-[0.14em] inline-flex items-center gap-2 transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#E85D2A]" />
              <span>CREATE A VIBE</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featuredVibes.map((vibe, idx) => (
            <div
              key={vibe.id || idx}
              className="border border-[#F5F0E6]/15 bg-[#151411] hover:border-[#E85D2A] transition-colors group cursor-pointer"
              onClick={() =>
                vibe.songs && vibe.songs.length > 0
                  ? playVibe(vibe)
                  : navigate(`/vibe/${vibe.id}`)
              }
            >
              <div className="h-48 relative overflow-hidden border-b border-[#F5F0E6]/10">
                <img
                  src={vibe.coverUrl}
                  alt={vibe.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <span className="absolute top-3 right-3 px-2.5 py-0.5 bg-[#0E0E0C]/85 border border-[#E85D2A]/40 font-mono-spec text-[10px] uppercase text-[#E85D2A]">
                  {vibe.mood}
                </span>
                <button
                  type="button"
                  className="absolute bottom-3 right-3 w-10 h-10 rounded-full bg-[#F5F0E6] group-hover:bg-[#E85D2A] text-[#0E0E0C] flex items-center justify-center transition-colors"
                >
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </button>
              </div>

              <div className="p-5 space-y-2.5">
                <div className="flex items-center gap-2 font-mono-spec text-[10px] text-[#8A8478]">
                  <MapPin className="w-3 h-3 text-[#E85D2A]" />
                  <span>{vibe.location}</span>
                  <span>•</span>
                  <Calendar className="w-3 h-3" />
                  <span>{vibe.date}</span>
                </div>

                <h3 className="font-display text-xl font-bold text-[#F5F0E6] group-hover:text-[#E85D2A] transition-colors">
                  {vibe.title}
                </h3>

                <p className="text-xs text-[#A8A195] line-clamp-2 italic">“{vibe.story}”</p>

                <div className="flex items-center justify-between font-mono-spec text-[10px] text-[#8A8478] pt-3 border-t border-[#F5F0E6]/10">
                  <span className="flex items-center gap-1">
                    <Music className="w-3 h-3 text-[#E85D2A]" />
                    {vibe.songCount || vibe.songs?.length || 0} Tracks
                  </span>
                  <span className="text-[#E85D2A]">Relive →</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
