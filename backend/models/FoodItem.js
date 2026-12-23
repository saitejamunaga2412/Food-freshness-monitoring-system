const mongoose = require('mongoose');

const foodItemSchema = new mongoose.Schema({
  name: { type: String, required: true },
  category: { type: String, required: true },
  uploadDate: { type: Date, default: Date.now },
  expiryDate: { type: Date },
  score: {
    type: Number,
    default: 100,
    min: [0, 'Freshness score must be between 0 and 100'],
    max: [100, 'Freshness score must be between 0 and 100']
  },
  status: { type: String, default: 'Fresh' },
  shelfLife: { type: String },
  recommendation: { type: String },
  imageURL: { type: String },
  addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

module.exports = mongoose.model('FoodItem', foodItemSchema);
