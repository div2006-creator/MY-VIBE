import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, getUserId } from '../middleware/auth.js';
import { resolveSongLyrics } from '../data/lyricsDatabase.js';
const router = Router();
const prisma = new PrismaClient();
// GET /api/songs - List all songs
router.get('/', async (_req, res) => {
    try {
        const songs = await prisma.song.findMany({
            include: {
                artist: { select: { id: true, name: true } },
                album: { select: { id: true, title: true } },
            },
        });
        const formatted = songs.map((s) => ({
            id: s.id,
            title: s.title,
            artist: s.artist.name,
            artistId: s.artist.id,
            album: s.album?.title,
            durationSec: s.durationSec,
            coverUrl: s.coverUrl,
            audioUrl: s.audioUrl,
            genre: s.genre,
        }));
        return res.json(formatted);
    }
    catch (err) {
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
// GET /api/songs/recently-played
router.get('/recently-played', authenticate, async (req, res) => {
    try {
        const userId = await getUserId(req);
        if (!userId)
            return res.json([]);
        const history = await prisma.listeningHistory.findMany({
            where: { userId },
            take: 10,
            orderBy: { playedAt: 'desc' },
            include: {
                song: {
                    include: { artist: { select: { id: true, name: true } } },
                },
                vibe: { select: { id: true, title: true } },
            },
        });
        const seen = new Set();
        const result = [];
        for (const h of history) {
            if (!seen.has(h.song.id)) {
                seen.add(h.song.id);
                result.push({
                    id: h.song.id,
                    title: h.song.title,
                    artist: h.song.artist.name,
                    durationSec: h.song.durationSec,
                    coverUrl: h.song.coverUrl,
                    audioUrl: h.song.audioUrl,
                    vibeName: h.vibe?.title,
                    playedAt: h.playedAt,
                });
            }
        }
        if (result.length === 0) {
            const defaultSongs = await prisma.song.findMany({
                take: 4,
                include: { artist: { select: { name: true } } },
            });
            return res.json(defaultSongs.map((s) => ({
                id: s.id,
                title: s.title,
                artist: s.artist.name,
                durationSec: s.durationSec,
                coverUrl: s.coverUrl,
                audioUrl: s.audioUrl,
            })));
        }
        return res.json(result);
    }
    catch (err) {
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
// Helper: extract normalized genre tokens for similarity scoring
function extractGenreTokens(genre) {
    if (!genre)
        return [];
    return genre
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3 && !['and', 'the', 'with', 'mix', 'music'].includes(t));
}
// GET /api/songs/recommendations - Personalized Activity & Smart Radio Queue
router.get('/recommendations', authenticate, async (req, res) => {
    try {
        const userId = await getUserId(req);
        const seedSongId = typeof req.query.seedSongId === 'string' ? req.query.seedSongId.trim() : '';
        const excludeParam = typeof req.query.excludeIds === 'string' ? req.query.excludeIds : '';
        const excludeSet = new Set(excludeParam
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean));
        if (seedSongId)
            excludeSet.add(seedSongId);
        const parsedLimit = parseInt(req.query.limit || '25', 10);
        const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 5), 50) : 25;
        const allSongs = await prisma.song.findMany({
            include: {
                artist: { select: { id: true, name: true } },
                album: { select: { id: true, title: true } },
            },
        });
        if (allSongs.length === 0) {
            return res.json({ tracks: [], reason: 'No tracks available', topArtists: [], topGenres: [], hasPersonalActivity: false });
        }
        const artistScores = new Map();
        const artistNames = new Map();
        const genreScores = new Map();
        const rawGenreCounts = new Map();
        const likedSongSet = new Set();
        const recentCooldown = new Map();
        let historyCount = 0;
        let likedCount = 0;
        if (userId) {
            const [history, liked, vibes] = await Promise.all([
                prisma.listeningHistory.findMany({
                    where: { userId },
                    take: 60,
                    orderBy: { playedAt: 'desc' },
                    include: {
                        song: {
                            include: { artist: { select: { id: true, name: true } } },
                        },
                    },
                }),
                prisma.likedSong.findMany({
                    where: { userId },
                    include: {
                        song: {
                            include: { artist: { select: { id: true, name: true } } },
                        },
                    },
                }),
                prisma.vibe.findMany({
                    where: { userId },
                    include: {
                        vibeSongs: {
                            include: {
                                song: {
                                    include: { artist: { select: { id: true, name: true } } },
                                },
                            },
                        },
                    },
                }),
            ]);
            historyCount = history.length;
            likedCount = liked.length;
            history.forEach((h, idx) => {
                if (!h.song)
                    return;
                const recencyWeight = Math.max(1.2, 6 - idx * 0.14);
                artistScores.set(h.song.artistId, (artistScores.get(h.song.artistId) || 0) + recencyWeight);
                artistNames.set(h.song.artistId, h.song.artist.name);
                if (h.song.genre) {
                    rawGenreCounts.set(h.song.genre, (rawGenreCounts.get(h.song.genre) || 0) + recencyWeight);
                }
                for (const token of extractGenreTokens(h.song.genre)) {
                    genreScores.set(token, (genreScores.get(token) || 0) + recencyWeight * 0.85);
                }
                // Apply cooldown to very recently played tracks so autoplay keeps fresh flow
                if (idx < 12 && !recentCooldown.has(h.song.id)) {
                    recentCooldown.set(h.song.id, idx < 5 ? -9 : -4.5);
                }
            });
            liked.forEach((l) => {
                if (!l.song)
                    return;
                likedSongSet.add(l.song.id);
                artistScores.set(l.song.artistId, (artistScores.get(l.song.artistId) || 0) + 6.5);
                artistNames.set(l.song.artistId, l.song.artist.name);
                if (l.song.genre) {
                    rawGenreCounts.set(l.song.genre, (rawGenreCounts.get(l.song.genre) || 0) + 4);
                }
                for (const token of extractGenreTokens(l.song.genre)) {
                    genreScores.set(token, (genreScores.get(token) || 0) + 4);
                }
            });
            vibes.forEach((v) => {
                v.vibeSongs.forEach((vs) => {
                    if (!vs.song)
                        return;
                    artistScores.set(vs.song.artistId, (artistScores.get(vs.song.artistId) || 0) + 2.5);
                    artistNames.set(vs.song.artistId, vs.song.artist.name);
                    for (const token of extractGenreTokens(vs.song.genre)) {
                        genreScores.set(token, (genreScores.get(token) || 0) + 1.5);
                    }
                });
            });
        }
        const seedSong = seedSongId ? allSongs.find((s) => s.id === seedSongId) : undefined;
        const seedTokens = seedSong ? new Set(extractGenreTokens(seedSong.genre)) : new Set();
        const hasPersonalActivity = historyCount > 0 || likedCount > 0 || artistScores.size > 0;
        // Score every candidate track
        const scored = allSongs.map((s) => {
            let score = 0;
            // 1. User artist & genre affinity
            score += artistScores.get(s.artistId) || 0;
            const tokens = extractGenreTokens(s.genre);
            for (const token of tokens) {
                score += (genreScores.get(token) || 0) * 0.65;
            }
            // 2. Liked song subtle replay boost (if not recently played)
            if (likedSongSet.has(s.id)) {
                score += 3.5;
            }
            // 3. Seed song contextual continuity (when continuing after a specific track)
            if (seedSong) {
                if (s.artistId === seedSong.artistId)
                    score += 5.5;
                if (s.genre && seedSong.genre && s.genre.toLowerCase() === seedSong.genre.toLowerCase()) {
                    score += 8;
                }
                else {
                    for (const token of tokens) {
                        if (seedTokens.has(token))
                            score += 4.5;
                    }
                }
            }
            // 4. Cooldown / exclusion penalties
            if (excludeSet.has(s.id)) {
                score -= 1000;
            }
            else if (recentCooldown.has(s.id)) {
                score += recentCooldown.get(s.id) || 0;
            }
            // 5. Discovery jitter so consecutive runs vary organically
            score += Math.random() * 3.0;
            return { song: s, score };
        });
        scored.sort((a, b) => b.score - a.score);
        // Diversity interleaving: prevent >2 consecutive songs by the same artist when alternatives exist
        const picked = [];
        const pool = [...scored];
        while (picked.length < limit && pool.length > 0) {
            const lastArtist1 = picked[picked.length - 1]?.artistId;
            const lastArtist2 = picked[picked.length - 2]?.artistId;
            let chosenIdx = 0;
            if (lastArtist1 && lastArtist1 === lastArtist2) {
                const altIdx = pool.findIndex((item) => item.song.artistId !== lastArtist1 && !excludeSet.has(item.song.id));
                if (altIdx !== -1 && altIdx < 12) {
                    chosenIdx = altIdx;
                }
            }
            else if (lastArtist1) {
                // Prefer alternating artist among top 3 very close candidates
                const topScore = pool[0].score;
                const altIdx = pool.findIndex((item, idx) => idx > 0 &&
                    idx <= 3 &&
                    item.song.artistId !== lastArtist1 &&
                    topScore - item.score < 3.5 &&
                    !excludeSet.has(item.song.id));
                if (altIdx !== -1) {
                    chosenIdx = altIdx;
                }
            }
            const [chosen] = pool.splice(chosenIdx, 1);
            picked.push(chosen.song);
        }
        const topArtists = Array.from(artistScores.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([aId]) => artistNames.get(aId) || '')
            .filter(Boolean);
        const topGenres = Array.from(rawGenreCounts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 2)
            .map(([g]) => g);
        let reason = 'Curated mix from the studio catalog';
        if (historyCount > 0 && topArtists.length > 0) {
            reason = `Based on your listening activity • ${topArtists.slice(0, 2).join(' & ')}`;
        }
        else if (likedCount > 0 && topArtists.length > 0) {
            reason = `Tailored from your Liked Songs • ${topArtists.slice(0, 2).join(' & ')}`;
        }
        else if (seedSong) {
            reason = `Smart Radio inspired by ${seedSong.title} • ${seedSong.artist.name}`;
        }
        const formattedTracks = picked.map((s) => ({
            id: s.id,
            title: s.title,
            artist: s.artist.name,
            artistId: s.artist.id,
            album: s.album?.title,
            durationSec: s.durationSec,
            coverUrl: s.coverUrl,
            audioUrl: s.audioUrl,
            genre: s.genre,
        }));
        return res.json({
            tracks: formattedTracks,
            reason,
            topArtists,
            topGenres,
            hasPersonalActivity,
        });
    }
    catch (err) {
        console.error('Recommendations error:', err);
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
// POST /api/songs/listen - Record listening history
router.post('/listen', authenticate, async (req, res) => {
    try {
        const userId = await getUserId(req);
        if (!userId)
            return res.status(400).json({ message: 'User required' });
        const { songId, vibeId } = req.body;
        if (!songId)
            return res.status(400).json({ message: 'songId required' });
        const record = await prisma.listeningHistory.create({
            data: {
                userId,
                songId,
                vibeId: vibeId || null,
            },
        });
        return res.json(record);
    }
    catch (err) {
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
// GET /api/songs/liked - Get user liked songs (guaranteed persistent)
router.get('/liked', authenticate, async (req, res) => {
    try {
        const userId = await getUserId(req);
        if (!userId)
            return res.json([]);
        const liked = await prisma.likedSong.findMany({
            where: { userId },
            include: {
                song: {
                    include: { artist: { select: { id: true, name: true } }, album: true },
                },
            },
            orderBy: { likedAt: 'desc' },
        });
        const formatted = liked
            .filter((l) => Boolean(l.song))
            .map((l) => ({
            id: l.song.id,
            title: l.song.title,
            artist: l.song.artist.name,
            artistId: l.song.artist.id,
            album: l.song.album?.title,
            durationSec: l.song.durationSec,
            coverUrl: l.song.coverUrl,
            audioUrl: l.song.audioUrl,
            likedAt: l.likedAt,
        }));
        return res.json(formatted);
    }
    catch (err) {
        console.error('Fetch liked songs error:', err);
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
// POST /api/songs/liked/sync - Reconcile and bulk-save liked songs
router.post('/liked/sync', authenticate, async (req, res) => {
    try {
        const userId = await getUserId(req);
        if (!userId)
            return res.status(401).json({ message: 'User resolution failed' });
        const { songIds } = req.body;
        if (Array.isArray(songIds) && songIds.length > 0) {
            for (const songId of songIds) {
                if (!songId || typeof songId !== 'string')
                    continue;
                const existing = await prisma.likedSong.findUnique({
                    where: { userId_songId: { userId, songId } },
                });
                if (!existing) {
                    const songExists = await prisma.song.findUnique({ where: { id: songId } });
                    if (songExists) {
                        await prisma.likedSong.create({ data: { userId, songId } }).catch(() => { });
                    }
                }
            }
        }
        const allLiked = await prisma.likedSong.findMany({
            where: { userId },
            include: {
                song: {
                    include: { artist: { select: { id: true, name: true } }, album: true },
                },
            },
            orderBy: { likedAt: 'desc' },
        });
        const formatted = allLiked
            .filter((l) => Boolean(l.song))
            .map((l) => ({
            id: l.song.id,
            title: l.song.title,
            artist: l.song.artist.name,
            artistId: l.song.artist.id,
            album: l.song.album?.title,
            durationSec: l.song.durationSec,
            coverUrl: l.song.coverUrl,
            audioUrl: l.song.audioUrl,
            likedAt: l.likedAt,
        }));
        return res.json({
            likedSongIds: formatted.map((s) => s.id),
            likedSongs: formatted,
        });
    }
    catch (err) {
        console.error('Sync liked songs error:', err);
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
// POST /api/songs/:id/like - Toggle like on song
router.post('/:id/like', authenticate, async (req, res) => {
    try {
        const userId = await getUserId(req);
        if (!userId)
            return res.status(401).json({ message: 'User resolution failed' });
        const songId = req.params.id;
        const song = await prisma.song.findUnique({ where: { id: songId } });
        if (!song)
            return res.status(404).json({ message: 'Song not found' });
        const existing = await prisma.likedSong.findUnique({
            where: { userId_songId: { userId, songId } },
        });
        if (existing) {
            await prisma.likedSong.delete({
                where: { userId_songId: { userId, songId } },
            });
            const remaining = await prisma.likedSong.findMany({
                where: { userId },
                select: { songId: true },
            });
            return res.json({ liked: false, songId, likedSongIds: remaining.map((r) => r.songId) });
        }
        else {
            await prisma.likedSong.create({
                data: { userId, songId },
            });
            const remaining = await prisma.likedSong.findMany({
                where: { userId },
                select: { songId: true },
            });
            return res.json({ liked: true, songId, likedSongIds: remaining.map((r) => r.songId) });
        }
    }
    catch (err) {
        console.error('Toggle like error:', err);
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
// GET /api/songs/:id/lyrics - Get real-time synchronized live lyrics
router.get('/:id/lyrics', async (req, res) => {
    try {
        const songId = req.params.id;
        const song = await prisma.song.findUnique({
            where: { id: songId },
            include: { artist: { select: { name: true } } },
        });
        const title = song ? song.title : (req.query.title || songId);
        const artist = song ? song.artist.name : (req.query.artist || '');
        const duration = song ? song.durationSec : parseInt(req.query.duration || '180', 10);
        const genre = song?.genre || undefined;
        const result = resolveSongLyrics(title, artist, duration, genre);
        return res.json({
            songId: song ? song.id : songId,
            title,
            artist,
            durationSec: duration,
            isSynced: result.isSynced,
            source: result.source,
            lyrics: result.lyrics,
        });
    }
    catch (err) {
        console.error('Fetch lyrics error:', err);
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
export default router;
