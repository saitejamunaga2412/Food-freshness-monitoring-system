const express = require('express');
const router = express.Router();
const FoodItem = require('../models/FoodItem');
const mongoose = require('mongoose');
const { authMiddleware, isPresentationModeEnabled } = require('../middleware/auth');
const { formatServerError } = require('../middleware/errorHandler');

// Enhanced Dummy data for presentation mode
const DUMMY_INVENTORY = [
  { _id: '1', name: 'Apple', category: 'Fruits', status: 'Fresh', score: 95, batchId: 'B-001', location: 'A-1',
    shelfLife: '30–45 Days', recommendation: 'Keep away from bananas and ethylene producers.', addedBy: null },
  { _id: '2', name: 'Banana', category: 'Fruits', status: 'Spoiled', score: 20, batchId: 'B-002', location: 'A-2',
    shelfLife: '0 Days', recommendation: 'Compost / Biogas processing.', addedBy: null },
  { _id: '3', name: 'Tomato', category: 'Vegetables', status: 'Near Expiry', score: 45, batchId: 'B-004', location: 'B-2',
    shelfLife: '2 Days', recommendation: 'Use immediately for soup or curry.', addedBy: null },
  { _id: '4', name: 'Carrot', category: 'Vegetables', status: 'Fresh', score: 90, batchId: 'B-003', location: 'B-1',
    shelfLife: '14-21 Days', recommendation: 'Store in refrigerator crisper drawer.', addedBy: null }
];

// Protect all inventory routes
router.use(authMiddleware);

function canAccessItem(item, user) {
  if (!user) return false;
  if (user.role === 'Admin') return true;
  if (!item.addedBy) return false;
  const ownerId = item.addedBy._id ? String(item.addedBy._id) : String(item.addedBy);
  return ownerId === String(user.id);
}

// Get inventory items (Admin sees all; Staff sees only their own items)
router.get('/', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      if (!isPresentationModeEnabled()) {
        return res.status(503).json({
          message: 'Database unavailable. Inventory cannot be retrieved.'
        });
      }
      const visible = req.user.role === 'Admin'
        ? DUMMY_INVENTORY
        : DUMMY_INVENTORY.filter((item) => item.addedBy === req.user.id);
      return res.json(visible);
    }

    const query = req.user.role === 'Admin' ? {} : { addedBy: req.user.id };
    const items = await FoodItem.find(query).sort({ createdAt: -1 }).populate('addedBy', 'name');
    return res.json(items);
  } catch (error) {
    console.error('Inventory list error:', error.message);
    return res.status(500).json(formatServerError(error, 'Unable to retrieve inventory.'));
  }
});

function validateScore(score) {
  return typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 100;
}

function validateInventoryPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object') {
    return 'Invalid request payload.';
  }

  if (!partial) {
    if (typeof body.name !== 'string' || body.name.trim().length === 0) {
      return 'Item name is required.';
    }
    if (typeof body.category !== 'string' || body.category.trim().length === 0) {
      return 'Category is required.';
    }
  } else {
    if (body.name !== undefined && (typeof body.name !== 'string' || body.name.trim().length === 0)) {
      return 'Item name cannot be empty.';
    }
    if (body.category !== undefined && (typeof body.category !== 'string' || body.category.trim().length === 0)) {
      return 'Category cannot be empty.';
    }
  }

  if (body.score !== undefined && !validateScore(body.score)) {
    return 'Freshness score must be a number between 0 and 100.';
  }

  return null;
}

// Add new food item
router.post('/', async (req, res) => {
  try {
    const validationError = validateInventoryPayload(req.body, { partial: false });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    if (mongoose.connection.readyState !== 1) {
      if (!isPresentationModeEnabled()) {
        return res.status(503).json({
          message: 'Database unavailable. Inventory item cannot be saved.'
        });
      }
      const newItem = {
        _id: Math.random().toString(36).slice(2, 11),
        name: req.body.name.trim(),
        category: req.body.category.trim(),
        score: req.body.score !== undefined ? req.body.score : 100,
        status: req.body.status || 'Fresh',
        shelfLife: req.body.shelfLife,
        recommendation: req.body.recommendation,
        addedBy: req.user.id,
        createdAt: new Date()
      };
      DUMMY_INVENTORY.unshift(newItem);
      return res.status(201).json(newItem);
    }

    const newItem = new FoodItem({
      name: req.body.name.trim(),
      category: req.body.category.trim(),
      score: req.body.score,
      status: req.body.status,
      shelfLife: req.body.shelfLife,
      recommendation: req.body.recommendation,
      imageURL: req.body.imageURL,
      expiryDate: req.body.expiryDate,
      addedBy: mongoose.Types.ObjectId.isValid(req.user.id) ? req.user.id : undefined
    });
    await newItem.save();
    return res.status(201).json(newItem);
  } catch (error) {
    console.error('Inventory create error:', error.message);
    return res.status(400).json(formatServerError(error, 'Unable to add inventory item.'));
  }
});

// Update food item (owner or Admin only)
router.put('/:id', async (req, res) => {
  try {
    const validationError = validateInventoryPayload(req.body, { partial: true });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    if (mongoose.connection.readyState !== 1) {
      if (!isPresentationModeEnabled()) {
        return res.status(503).json({
          message: 'Database unavailable. Inventory item cannot be updated.'
        });
      }
      const idx = DUMMY_INVENTORY.findIndex((item) => item._id === req.params.id);
      if (idx === -1) return res.status(404).json({ message: 'Item not found' });
      if (!canAccessItem(DUMMY_INVENTORY[idx], req.user)) {
        return res.status(403).json({ message: 'Forbidden: you do not own this item' });
      }
      const allowedUpdates = ['name', 'category', 'score', 'status', 'shelfLife', 'recommendation', 'expiryDate'];
      for (const key of allowedUpdates) {
        if (req.body[key] !== undefined) {
          DUMMY_INVENTORY[idx][key] = req.body[key];
        }
      }
      return res.json(DUMMY_INVENTORY[idx]);
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid item ID' });
    }

    const existing = await FoodItem.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Item not found' });
    if (!canAccessItem(existing, req.user)) {
      return res.status(403).json({ message: 'Forbidden: you do not own this item' });
    }

    const allowedUpdates = ['name', 'category', 'score', 'status', 'shelfLife', 'recommendation', 'expiryDate'];
    for (const key of allowedUpdates) {
      if (req.body[key] !== undefined) {
        existing[key] = req.body[key];
      }
    }
    await existing.save();
    return res.json(existing);
  } catch (error) {
    console.error('Inventory update error:', error.message);
    return res.status(400).json(formatServerError(error, 'Unable to update inventory item.'));
  }
});

// Delete food item (owner or Admin only)
router.delete('/:id', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      if (!isPresentationModeEnabled()) {
        return res.status(503).json({
          message: 'Database unavailable. Inventory item cannot be deleted.'
        });
      }
      const idx = DUMMY_INVENTORY.findIndex((item) => item._id === req.params.id);
      if (idx === -1) return res.status(404).json({ message: 'Item not found' });
      if (!canAccessItem(DUMMY_INVENTORY[idx], req.user)) {
        return res.status(403).json({ message: 'Forbidden: you do not own this item' });
      }
      DUMMY_INVENTORY.splice(idx, 1);
      return res.json({ message: 'Item deleted successfully' });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid item ID' });
    }

    const existing = await FoodItem.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Item not found' });
    if (!canAccessItem(existing, req.user)) {
      return res.status(403).json({ message: 'Forbidden: you do not own this item' });
    }

    await FoodItem.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Item deleted successfully' });
  } catch (error) {
    console.error('Inventory delete error:', error.message);
    return res.status(500).json(formatServerError(error, 'Unable to delete inventory item.'));
  }
});

module.exports = router;
