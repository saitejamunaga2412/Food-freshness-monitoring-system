
const mongoose = require('mongoose');

const scanHistorySchema = new mongoose.Schema({
    user_id: { type: String, default: null },
    food_name: { type: String, default: 'Food Item' },
    food_type: { type: String, default: 'Unknown' },
    freshness_score: { type: Number, default: 0 },
    freshness_category: { type: String, default: 'Unknown' },
    detection_confidence: { type: Number, default: 0 },
    spoilage_risk: { type: String, default: 'Unknown' },
    estimated_shelf_life: { type: String, default: 'Unknown' },
    recommendation: { type: mongoose.Schema.Types.Mixed },
    image_url: { type: String, default: null },
    is_saved_to_inventory: { type: Boolean, default: false },
    inventory_id: { type: String, default: null }
}, {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    collection: 'scan_history'
});
module.exports = mongoose.model('ScanHistory', scanHistorySchema);
