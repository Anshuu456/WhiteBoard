const express = require('express');
const Board = require('../models/Board');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// All board routes require authentication
router.use(authMiddleware);

// ── POST /api/boards/save ───────────────────────────────────────────────
// Save current canvas strokes as a named board
router.post('/save', async (req, res) => {
    try {
        const { title, roomId, strokes } = req.body;
        if (!roomId || !strokes) {
            return res.status(400).json({ message: 'roomId and strokes are required' });
        }

        const board = await Board.create({
            title: title || 'Untitled Board',
            roomId,
            strokes,
            owner: req.user._id,
        });

        res.status(201).json({ message: 'Board saved!', board });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to save board' });
    }
});

// ── GET /api/boards ─────────────────────────────────────────────────────
// Get all boards belonging to the logged-in user
router.get('/', async (req, res) => {
    try {
        const boards = await Board.find({ owner: req.user._id })
            .select('title roomId createdAt updatedAt')
            .sort({ updatedAt: -1 });

        res.json(boards);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to fetch boards' });
    }
});

// ── GET /api/boards/:id ─────────────────────────────────────────────────
// Load a specific board (full strokes, for rendering on canvas)
router.get('/:id', async (req, res) => {
    try {
        const board = await Board.findOne({
            _id: req.params.id,
            owner: req.user._id,
        });
        if (!board) {
            return res.status(404).json({ message: 'Board not found' });
        }
        res.json(board);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to load board' });
    }
});

// ── DELETE /api/boards/:id ──────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
    try {
        const board = await Board.findOneAndDelete({
            _id: req.params.id,
            owner: req.user._id,
        });
        if (!board) {
            return res.status(404).json({ message: 'Board not found' });
        }
        res.json({ message: 'Board deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to delete board' });
    }
});

module.exports = router;
