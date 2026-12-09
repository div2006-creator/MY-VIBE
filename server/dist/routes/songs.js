import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, getUserId } from '../middleware/auth.js';
import { resolveSongLyricsAsync } from '../data/lyricsDatabase.js';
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
// Helper: map fine-grained genre strings & devotional song titles to broad musical vibe clusters
function getGenreCluster(genre, title) {
    const t = (title || '').toLowerCase();
    if (t.includes('bhola') ||
        t.includes('shiv') ||
        t.includes('radhe') ||
        t.includes('krishna') ||
        t.includes('hanuman') ||
        t.includes('chalisa') ||
        t.includes('kailash') ||
        t.includes('kalyani') ||
        t.includes('ramayan') ||
        t.includes('stotram')) {
        return 'devotional';
    }
    const g = (genre || '').toLowerCase();
    if (g.includes('devotional') || g.includes('bhajan') || g.includes('vedic'))
        return 'devotional';
    if (g.includes('haryanvi') || g.includes('drill'))
        return 'haryanvi_drill';
    if (g.includes('punjabi'))
        return 'punjabi';
    if (g.includes('bollywood') || g.includes('sufi') || g.includes('romantic') || g.includes('acoustic') || g.includes('melodic'))
        return 'bollywood_soul';
    if (g.includes('pop') || g.includes('synth') || g.includes('r&b') || g.includes('indie') || g.includes('disco'))
        return 'global_pop';
    return 'general';
}
// GET /api/songs/recommendations - Personalized Activity & Smart Radio Queue
router.get('/recommendations', authenticate, async (req, res) => {
    try {
        const userId = await getUserId(req);
        const seedSongId = typeof req.query.seedSongId === 'string' ? req.query.seedSongId.trim() : '';
        const excludeParam = typeof req.query.excludeIds === 'string' ? req.query.excludeIds : '';
        const skippedParam = typeof req.query.skippedIds === 'string' ? req.query.skippedIds : '';
        const excludeSet = new Set(excludeParam
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean));
        const skippedSet = new Set(skippedParam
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
        const clusterScores = new Map();
        const rawGenreCounts = new Map();
        const likedSongSet = new Set();
        const recentCooldown = new Map();
        const skippedArtistPenalty = new Map();
        const skippedClusterPenalty = new Map();
        let historyCount = 0;
        let likedCount = 0;
        if (skippedSet.size > 0) {
            for (const s of allSongs) {
                if (skippedSet.has(s.id)) {
                    skippedArtistPenalty.set(s.artistId, (skippedArtistPenalty.get(s.artistId) || 0) + 5.5);
                    const cl = getGenreCluster(s.genre, s.title);
                    skippedClusterPenalty.set(cl, (skippedClusterPenalty.get(cl) || 0) + 3.5);
                }
            }
        }
        if (userId) {
            const [history, liked, vibes] = await Promise.all([
                prisma.listeningHistory.findMany({
                    where: { userId },
                    take: 80,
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
                const recencyWeight = Math.max(1.2, 6.5 - idx * 0.12);
                artistScores.set(h.song.artistId, (artistScores.get(h.song.artistId) || 0) + recencyWeight);
                artistNames.set(h.song.artistId, h.song.artist.name);
                const cluster = getGenreCluster(h.song.genre, h.song.title);
                clusterScores.set(cluster, (clusterScores.get(cluster) || 0) + recencyWeight * 0.8);
                if (h.song.genre) {
                    rawGenreCounts.set(h.song.genre, (rawGenreCounts.get(h.song.genre) || 0) + recencyWeight);
                }
                for (const token of extractGenreTokens(h.song.genre)) {
                    genreScores.set(token, (genreScores.get(token) || 0) + recencyWeight * 0.85);
                }
                // Apply cooldown to very recently played tracks so autoplay keeps fresh flow
                if (idx < 14 && !recentCooldown.has(h.song.id)) {
                    recentCooldown.set(h.song.id, idx < 6 ? -11 : -5.5);
                }
            });
            liked.forEach((l) => {
                if (!l.song)
                    return;
                likedSongSet.add(l.song.id);
                artistScores.set(l.song.artistId, (artistScores.get(l.song.artistId) || 0) + 7.5);
                artistNames.set(l.song.artistId, l.song.artist.name);
                const cluster = getGenreCluster(l.song.genre, l.song.title);
                clusterScores.set(cluster, (clusterScores.get(cluster) || 0) + 5.0);
                if (l.song.genre) {
                    rawGenreCounts.set(l.song.genre, (rawGenreCounts.get(l.song.genre) || 0) + 4.5);
                }
                for (const token of extractGenreTokens(l.song.genre)) {
                    genreScores.set(token, (genreScores.get(token) || 0) + 4.5);
                }
            });
            vibes.forEach((v) => {
                v.vibeSongs.forEach((vs) => {
                    if (!vs.song)
                        return;
                    artistScores.set(vs.song.artistId, (artistScores.get(vs.song.artistId) || 0) + 3.0);
                    artistNames.set(vs.song.artistId, vs.song.artist.name);
                    const cluster = getGenreCluster(vs.song.genre, vs.song.title);
                    clusterScores.set(cluster, (clusterScores.get(cluster) || 0) + 2.0);
                    for (const token of extractGenreTokens(vs.song.genre)) {
                        genreScores.set(token, (genreScores.get(token) || 0) + 1.8);
                    }
                });
            });
        }
        const seedSong = seedSongId ? allSongs.find((s) => s.id === seedSongId) : undefined;
        const seedTokens = seedSong ? new Set(extractGenreTokens(seedSong.genre)) : new Set();
        const seedCluster = seedSong ? getGenreCluster(seedSong.genre, seedSong.title) : '';
        const hasPersonalActivity = historyCount > 0 || likedCount > 0 || artistScores.size > 0;
        // Score every candidate track
        const scored = allSongs.map((s) => {
            let score = 0;
            const candCluster = getGenreCluster(s.genre, s.title);
            const tokens = extractGenreTokens(s.genre);
            // 1. User artist, cluster & genre affinity (with logarithmic damping so 1 artist doesn't dominate)
            const personalWeight = seedSong ? 0.35 : 1.0;
            const rawArtistAff = artistScores.get(s.artistId) || 0;
            const dampedArtistAff = rawArtistAff > 0 ? Math.log2(1 + rawArtistAff) * 5.2 : 0;
            const rawClusterAff = clusterScores.get(candCluster) || 0;
            const dampedClusterAff = rawClusterAff > 0 ? Math.log2(1 + rawClusterAff) * 4.8 : 0;
            score += dampedArtistAff * personalWeight;
            score += dampedClusterAff * personalWeight;
            for (const token of tokens) {
                const rawTok = genreScores.get(token) || 0;
                if (rawTok > 0) {
                    score += Math.log2(1 + rawTok) * 1.4 * personalWeight;
                }
            }
            // 2. Liked song replay affinity (weighted lightly so fresh tracks still shine)
            if (likedSongSet.has(s.id)) {
                score += 2.5;
            }
            // 3. Seed song contextual cohesion (when continuing Radio/Autoplay from an active track)
            if (seedSong) {
                if (s.artistId === seedSong.artistId)
                    score += 7.5;
                if (s.genre && seedSong.genre && s.genre.toLowerCase() === seedSong.genre.toLowerCase()) {
                    score += 18.0;
                }
                else if (candCluster === seedCluster && seedCluster !== 'general') {
                    score += 14.0;
                }
                else {
                    for (const token of tokens) {
                        if (seedTokens.has(token))
                            score += 4.5;
                    }
                }
            }
            // 4. Skip penalty from current session
            if (skippedSet.has(s.id)) {
                score -= 1000;
            }
            else {
                score -= skippedArtistPenalty.get(s.artistId) || 0;
                score -= skippedClusterPenalty.get(candCluster) || 0;
            }
            // 5. Cooldown / exclusion penalties
            if (excludeSet.has(s.id)) {
                score -= 1000;
            }
            else if (recentCooldown.has(s.id)) {
                score += recentCooldown.get(s.id) || 0;
            }
            // 6. Discovery jitter so consecutive sessions evolve naturally
            score += Math.random() * 2.5;
            return { song: s, score };
        });
        scored.sort((a, b) => b.score - a.score);
        // Diversity interleaving with progressive artist fatigue across full candidate pool
        const picked = [];
        const pool = [...scored];
        const pickedArtistCounts = new Map();
        while (picked.length < limit && pool.length > 0) {
            const lastArtist1 = picked[picked.length - 1]?.artistId;
            const lastArtist2 = picked[picked.length - 2]?.artistId;
            let bestIdx = 0;
            let bestEffectiveScore = -Infinity;
            for (let i = 0; i < pool.length; i++) {
                const item = pool[i];
                const aId = item.song.artistId;
                const countSoFar = pickedArtistCounts.get(aId) || 0;
                let effective = item.score;
                // Progressive fatigue for each track already chosen from this artist
                effective -= countSoFar * 14;
                // Strong spacing against consecutive same-artist tracks
                if (lastArtist1 && aId === lastArtist1)
                    effective -= 22;
                if (lastArtist2 && aId === lastArtist2)
                    effective -= 14;
                if (effective > bestEffectiveScore) {
                    bestEffectiveScore = effective;
                    bestIdx = i;
                }
            }
            const [chosen] = pool.splice(bestIdx, 1);
            picked.push(chosen.song);
            pickedArtistCounts.set(chosen.song.artistId, (pickedArtistCounts.get(chosen.song.artistId) || 0) + 1);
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
        if (seedSong) {
            reason = `Autoplay Radio • Similar to ${seedSong.title} & your taste`;
        }
        else if (historyCount > 0 && topArtists.length > 0) {
            reason = `Based on your listening activity • ${topArtists.slice(0, 2).join(' & ')}`;
        }
        else if (likedCount > 0 && topArtists.length > 0) {
            reason = `Tailored from your Liked Songs • ${topArtists.slice(0, 2).join(' & ')}`;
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
        const { songIds, songRefs, removeIds, removeRefs } = req.body || {};
        // Build lookup index if title/artist refs are supplied (resilient across re-seeds)
        let allCatalog = null;
        const ensureCatalog = async () => {
            if (!allCatalog) {
                allCatalog = await prisma.song.findMany({
                    select: { id: true, title: true, artist: { select: { name: true } } },
                });
            }
            return allCatalog;
        };
        const resolveSongId = async (candidateId, title, artist) => {
            const catalog = await ensureCatalog();
            if (candidateId && catalog.some((s) => s.id === candidateId)) {
                return candidateId;
            }
            if (title) {
                const normTitle = title.trim().toLowerCase();
                const normArtist = (artist || '').trim().toLowerCase();
                const exact = catalog.find((s) => s.title.trim().toLowerCase() === normTitle &&
                    (!normArtist || s.artist.name.trim().toLowerCase() === normArtist));
                if (exact)
                    return exact.id;
            }
            return null;
        };
        // 1. Add missing liked songs from songIds
        if (Array.isArray(songIds) && songIds.length > 0) {
            for (const songId of songIds) {
                if (!songId || typeof songId !== 'string')
                    continue;
                const resolvedId = await resolveSongId(songId);
                if (!resolvedId)
                    continue;
                const existing = await prisma.likedSong.findUnique({
                    where: { userId_songId: { userId, songId: resolvedId } },
                });
                if (!existing) {
                    await prisma.likedSong.create({ data: { userId, songId: resolvedId } }).catch(() => { });
                }
            }
        }
        // 2. Add missing liked songs from songRefs (ID + title/artist fallback)
        if (Array.isArray(songRefs) && songRefs.length > 0) {
            for (const ref of songRefs) {
                if (!ref || typeof ref !== 'object')
                    continue;
                const resolvedId = await resolveSongId(ref.id, ref.title, ref.artist);
                if (!resolvedId)
                    continue;
                const existing = await prisma.likedSong.findUnique({
                    where: { userId_songId: { userId, songId: resolvedId } },
                });
                if (!existing) {
                    await prisma.likedSong.create({ data: { userId, songId: resolvedId } }).catch(() => { });
                }
            }
        }
        // 3. Remove explicitly unliked songs
        if (Array.isArray(removeIds) && removeIds.length > 0) {
            for (const remId of removeIds) {
                if (!remId || typeof remId !== 'string')
                    continue;
                await prisma.likedSong.deleteMany({ where: { userId, songId: remId } }).catch(() => { });
            }
        }
        if (Array.isArray(removeRefs) && removeRefs.length > 0) {
            for (const ref of removeRefs) {
                if (!ref || typeof ref !== 'object')
                    continue;
                const resolvedId = await resolveSongId(ref.id, ref.title, ref.artist);
                if (resolvedId) {
                    await prisma.likedSong.deleteMany({ where: { userId, songId: resolvedId } }).catch(() => { });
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
// POST /api/songs/:id/like - Toggle or explicitly set like on song
router.post('/:id/like', authenticate, async (req, res) => {
    try {
        const userId = await getUserId(req);
        if (!userId)
            return res.status(401).json({ message: 'User resolution failed' });
        const songId = req.params.id;
        const action = req.body?.action;
        const song = await prisma.song.findUnique({ where: { id: songId } });
        if (!song)
            return res.status(404).json({ message: 'Song not found' });
        const existing = await prisma.likedSong.findUnique({
            where: { userId_songId: { userId, songId } },
        });
        let likedNow = false;
        if (action === 'like') {
            if (!existing) {
                await prisma.likedSong.create({ data: { userId, songId } }).catch(() => { });
            }
            likedNow = true;
        }
        else if (action === 'unlike') {
            if (existing) {
                await prisma.likedSong.delete({ where: { userId_songId: { userId, songId } } }).catch(() => { });
            }
            likedNow = false;
        }
        else if (existing) {
            await prisma.likedSong.delete({
                where: { userId_songId: { userId, songId } },
            });
            likedNow = false;
        }
        else {
            await prisma.likedSong.create({
                data: { userId, songId },
            });
            likedNow = true;
        }
        const remaining = await prisma.likedSong.findMany({
            where: { userId },
            select: { songId: true },
        });
        return res.json({ liked: likedNow, songId, likedSongIds: remaining.map((r) => r.songId) });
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
            include: {
                artist: { select: { name: true } },
                album: { select: { title: true } },
            },
        });
        const title = song ? song.title : (req.query.title || songId);
        const artist = song ? song.artist.name : (req.query.artist || '');
        const duration = song ? song.durationSec : parseInt(req.query.duration || '180', 10);
        const album = song?.album?.title || req.query.album || undefined;
        const genre = song?.genre || undefined;
        const forceRefresh = req.query.refresh === 'true' || req.query.refresh === '1';
        const customQuery = typeof req.query.q === 'string' && req.query.q.trim() ? req.query.q.trim() : undefined;
        const result = await resolveSongLyricsAsync(title, artist, duration, album, genre, forceRefresh, customQuery);
        return res.json({
            songId: song ? song.id : songId,
            title,
            artist,
            durationSec: duration,
            isSynced: result.isSynced,
            isUnavailable: Boolean(result.isUnavailable),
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
