import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, getUserId } from '../middleware/auth.js';
const router = Router();
const prisma = new PrismaClient();
// GET /api/vibes - Get vibes timeline
router.get('/', authenticate, async (req, res) => {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return res.json([]);
        }
        const vibes = await prisma.vibe.findMany({
            where: { userId },
            include: {
                user: { select: { id: true, name: true, avatarUrl: true } },
                vibeSongs: {
                    include: {
                        song: {
                            include: { artist: { select: { id: true, name: true } } },
                        },
                    },
                    orderBy: { orderIndex: 'asc' },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
        const formatted = vibes.map((v) => ({
            id: v.id,
            title: v.title,
            location: v.location,
            date: v.date,
            mood: v.mood,
            story: v.story,
            coverUrl: v.coverUrl,
            songCount: v.vibeSongs.length,
            createdAt: v.createdAt,
            user: v.user,
            songs: v.vibeSongs.map((vs) => ({
                id: vs.song.id,
                title: vs.song.title,
                artist: vs.song.artist.name,
                durationSec: vs.song.durationSec,
                coverUrl: vs.song.coverUrl,
                audioUrl: vs.song.audioUrl,
            })),
        }));
        return res.json(formatted);
    }
    catch (err) {
        console.error('Fetch vibes error:', err);
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
// GET /api/vibes/explore - Categorized Vibes
router.get('/explore', authenticate, async (req, res) => {
    try {
        const allVibes = await prisma.vibe.findMany({
            include: {
                user: { select: { id: true, name: true, avatarUrl: true } },
                vibeSongs: {
                    include: {
                        song: { include: { artist: { select: { id: true, name: true } } } },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
        const formattedVibes = allVibes.map((v) => ({
            id: v.id,
            title: v.title,
            location: v.location,
            date: v.date,
            mood: v.mood,
            story: v.story,
            coverUrl: v.coverUrl,
            songCount: v.vibeSongs.length,
            user: v.user,
            songs: v.vibeSongs.map((vs) => ({
                id: vs.song.id,
                title: vs.song.title,
                artist: vs.song.artist.name,
                durationSec: vs.song.durationSec,
                coverUrl: vs.song.coverUrl,
                audioUrl: vs.song.audioUrl,
            })),
        }));
        const categories = [
            { id: 'trending', name: '🔥 Trending Vibes', vibes: formattedVibes.slice(0, 4) },
            { id: 'late-night', name: '🌙 Late Night Coding & Chill', vibes: formattedVibes.filter(v => v.mood.includes('Chill') || v.title.includes('Coding')) },
            { id: 'road-trips', name: '🚗 Road Trips & Drives', vibes: formattedVibes.filter(v => v.title.includes('Trip') || v.title.includes('Drive')) },
            { id: 'college', name: '🎓 College & Memories', vibes: formattedVibes.filter(v => v.title.includes('College') || v.title.includes('First Day')) },
            { id: 'rainy', name: '🌧️ Rainy Days', vibes: formattedVibes.filter(v => v.mood.includes('Rainy') || v.title.includes('Monsoon')) },
            { id: 'summer', name: '☀️ Summer & Beach', vibes: formattedVibes.filter(v => v.mood.includes('Warm') || v.title.includes('Beach')) },
        ];
        return res.json(categories);
    }
    catch (err) {
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
// GET /api/vibes/:id - Single vibe detail
router.get('/:id', authenticate, async (req, res) => {
    try {
        const { id } = req.params;
        const vibe = await prisma.vibe.findUnique({
            where: { id },
            include: {
                user: { select: { id: true, name: true, avatarUrl: true, bio: true } },
                vibeSongs: {
                    include: {
                        song: {
                            include: { artist: { select: { id: true, name: true } }, album: true },
                        },
                    },
                    orderBy: { orderIndex: 'asc' },
                },
            },
        });
        if (!vibe)
            return res.status(404).json({ message: 'Vibe not found' });
        return res.json({
            id: vibe.id,
            title: vibe.title,
            location: vibe.location,
            date: vibe.date,
            mood: vibe.mood,
            story: vibe.story,
            coverUrl: vibe.coverUrl,
            createdAt: vibe.createdAt,
            user: vibe.user,
            songs: vibe.vibeSongs.map((vs) => ({
                id: vs.song.id,
                title: vs.song.title,
                artist: vs.song.artist.name,
                artistId: vs.song.artist.id,
                album: vs.song.album?.title,
                durationSec: vs.song.durationSec,
                coverUrl: vs.song.coverUrl,
                audioUrl: vs.song.audioUrl,
                addedAt: vs.addedAt,
            })),
        });
    }
    catch (err) {
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
// POST /api/vibes - Create new Vibe
router.post('/', authenticate, async (req, res) => {
    try {
        const userId = await getUserId(req);
        if (!userId)
            return res.status(401).json({ message: 'Authentication required' });
        const { title, date, location, mood, story, coverUrl, songIds, songRefs } = req.body;
        if (!title || !date || !location || !mood) {
            return res.status(400).json({ message: 'Title, Date, Location, and Mood are required' });
        }
        const defaultCover = coverUrl || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80';
        const rawIds = Array.isArray(songIds)
            ? Array.from(new Set(songIds.filter((s) => typeof s === 'string' && s.trim().length > 0)))
            : [];
        const refs = Array.isArray(songRefs) ? songRefs : [];
        const createdVibe = await prisma.$transaction(async (tx) => {
            const existingById = rawIds.length > 0
                ? await tx.song.findMany({ where: { id: { in: rawIds } }, select: { id: true } })
                : [];
            const validIdSet = new Set(existingById.map((s) => s.id));
            const resolvedSongIds = [];
            const seenResolved = new Set();
            for (const rawId of rawIds) {
                let resolvedId = validIdSet.has(rawId) ? rawId : null;
                if (!resolvedId) {
                    const matchingRef = refs.find((r) => r && r.id === rawId && typeof r.title === 'string' && r.title.trim().length > 0);
                    if (matchingRef?.title) {
                        const matchedSong = await tx.song.findFirst({
                            where: {
                                title: matchingRef.title.trim(),
                                ...(matchingRef.artist ? { artist: { name: matchingRef.artist.trim() } } : {}),
                            },
                            select: { id: true },
                        });
                        if (matchedSong)
                            resolvedId = matchedSong.id;
                    }
                }
                if (resolvedId && !seenResolved.has(resolvedId)) {
                    seenResolved.add(resolvedId);
                    resolvedSongIds.push(resolvedId);
                }
            }
            if (resolvedSongIds.length === 0 && refs.length > 0) {
                for (const ref of refs) {
                    if (!ref?.title)
                        continue;
                    const matchedSong = await tx.song.findFirst({
                        where: {
                            title: ref.title.trim(),
                            ...(ref.artist ? { artist: { name: ref.artist.trim() } } : {}),
                        },
                        select: { id: true },
                    });
                    if (matchedSong && !seenResolved.has(matchedSong.id)) {
                        seenResolved.add(matchedSong.id);
                        resolvedSongIds.push(matchedSong.id);
                    }
                }
            }
            return tx.vibe.create({
                data: {
                    title: String(title).trim(),
                    date: String(date).trim(),
                    location: String(location).trim(),
                    mood: String(mood).trim(),
                    story: story ? String(story) : '',
                    coverUrl: defaultCover,
                    userId,
                    ...(resolvedSongIds.length > 0
                        ? {
                            vibeSongs: {
                                create: resolvedSongIds.map((songId, orderIndex) => ({
                                    songId,
                                    orderIndex,
                                })),
                            },
                        }
                        : {}),
                },
                include: {
                    user: { select: { id: true, name: true, avatarUrl: true } },
                    vibeSongs: {
                        include: {
                            song: {
                                include: { artist: { select: { id: true, name: true } } },
                            },
                        },
                        orderBy: { orderIndex: 'asc' },
                    },
                },
            });
        });
        return res.status(201).json({
            id: createdVibe.id,
            title: createdVibe.title,
            location: createdVibe.location,
            date: createdVibe.date,
            mood: createdVibe.mood,
            story: createdVibe.story,
            coverUrl: createdVibe.coverUrl,
            songCount: createdVibe.vibeSongs.length,
            createdAt: createdVibe.createdAt,
            user: createdVibe.user,
            songs: createdVibe.vibeSongs.map((vs) => ({
                id: vs.song.id,
                title: vs.song.title,
                artist: vs.song.artist.name,
                durationSec: vs.song.durationSec,
                coverUrl: vs.song.coverUrl,
                audioUrl: vs.song.audioUrl,
            })),
        });
    }
    catch (err) {
        console.error('Create vibe error:', err);
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
// POST /api/vibes/:id/songs - Add song to Vibe
router.post('/:id/songs', authenticate, async (req, res) => {
    try {
        const userId = await getUserId(req);
        if (!userId)
            return res.status(401).json({ message: 'Authentication required' });
        const { id } = req.params;
        const { songId, title, artist } = req.body;
        if (!songId && !title)
            return res.status(400).json({ message: 'Song ID is required' });
        const vibe = await prisma.vibe.findUnique({ where: { id }, select: { id: true, userId: true } });
        if (!vibe)
            return res.status(404).json({ message: 'Vibe not found' });
        if (vibe.userId !== userId)
            return res.status(403).json({ message: 'Forbidden' });
        let targetSong = songId
            ? await prisma.song.findUnique({ where: { id: songId }, select: { id: true } })
            : null;
        if (!targetSong && typeof title === 'string' && title.trim()) {
            targetSong = await prisma.song.findFirst({
                where: {
                    title: title.trim(),
                    ...(typeof artist === 'string' && artist.trim() ? { artist: { name: artist.trim() } } : {}),
                },
                select: { id: true },
            });
        }
        if (!targetSong) {
            return res.status(404).json({ message: 'Selected song was not found in catalog' });
        }
        const existingCount = await prisma.vibeSong.count({ where: { vibeId: id } });
        const vibeSong = await prisma.vibeSong.upsert({
            where: { vibeId_songId: { vibeId: id, songId: targetSong.id } },
            update: {},
            create: {
                vibeId: id,
                songId: targetSong.id,
                orderIndex: existingCount,
            },
        });
        return res.json(vibeSong);
    }
    catch (err) {
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
// DELETE /api/vibes/:id/songs/:songId - Remove song from Vibe
router.delete('/:id/songs/:songId', authenticate, async (req, res) => {
    try {
        const { id, songId } = req.params;
        await prisma.vibeSong.delete({
            where: { vibeId_songId: { vibeId: id, songId } },
        });
        return res.json({ message: 'Song removed from vibe' });
    }
    catch (err) {
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
// DELETE /api/vibes/:id - Delete vibe
router.delete('/:id', authenticate, async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.vibe.delete({ where: { id } });
        return res.json({ message: 'Vibe deleted successfully' });
    }
    catch (err) {
        return res.status(500).json({ message: err.message || 'Server error' });
    }
});
export default router;
