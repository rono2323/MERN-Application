import { Router } from 'express';
import mongoose from 'mongoose';
import Item from '../models/Item.js';

const router = Router();

// GET /api/items  -> list all items, newest first
router.get('/', async (req, res, next) => {
  try {
    const items = await Item.find().sort({ createdAt: -1 }).lean();
    res.json(items);
  } catch (err) {
    next(err);
  }
});

// POST /api/items  -> create an item  { "title": "..." }
router.post('/', async (req, res, next) => {
  try {
    const item = await Item.create({ title: req.body?.title });
    res.status(201).json(item);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    next(err);
  }
});

// DELETE /api/items/:id  -> delete an item
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid id' });
    }
    const deleted = await Item.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
