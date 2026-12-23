
const express = require('express');
const path = require('path');
const router = express.Router();
const multer = require('multer');
const axios = require('axios');
const FormData = require('form-data');
const mongoose = require('mongoose');
const ScanHistory = require('../models/ScanHistory');
const { authMiddleware, isPresentationModeEnabled } = require('../middleware/auth');
const { scanLimiter } = require('../middleware/rateLimit');
const { formatServerError } = require('../middleware/errorHandler');

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

function detectImageSignature(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 4) return null;

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return 'jpeg';
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
    ) {
        return 'png';
    }

    // WEBP: "RIFF" at 0..3 and "WEBP" at 8..11
    if (
        buffer.length >= 12 &&
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP'
    ) {
        return 'webp';
    }

    return null;
}

function signatureMatchesMetadata(signature, mime, ext) {
    if (signature === 'jpeg') {
        return (mime === 'image/jpeg' || mime === 'image/jpg') && (ext === '.jpg' || ext === '.jpeg');
    }
    if (signature === 'png') {
        return mime === 'image/png' && ext === '.png';
    }
    if (signature === 'webp') {
        return mime === 'image/webp' && ext === '.webp';
    }
    return false;
}

// Store uploaded image in memory with strict size and image-type limits
const storage = multer.memoryStorage();
const upload = multer({
    storage,
    limits: { fileSize: MAX_UPLOAD_BYTES },
    fileFilter: (_req, file, cb) => {
        const mime = (file.mimetype || '').toLowerCase();
        const ext = path.extname(file.originalname || '').toLowerCase();
        if (!ALLOWED_IMAGE_MIME_TYPES.has(mime) || !ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
            const err = new Error('Unsupported file type. Only JPG, JPEG, PNG, and WEBP images are allowed.');
            err.statusCode = 400;
            return cb(err);
        }
        return cb(null, true);
    }
});

const ALLOWED_ML_STATUSES = new Set(['FRESH', 'SPOILED']);

// Food categories
const FRUITS = [
    'apple', 'banana', 'grape', 'grapes', 'guava',
    'jujube', 'kaki', 'lime', 'mango', 'orange',
    'papaya', 'peach', 'pear', 'pomegranate',
    'strawberry', 'watermelon'
];

const VEGETABLES = [
    'bellpepper', 'bittergourd', 'carrot',
    'cucumber', 'potato', 'tomato'
];

// Get food category
function getFoodType(foodName) {
    const normalizedName = foodName
        .toLowerCase()
        .replace(/[\s-]/g, '');

    if (FRUITS.includes(normalizedName)) return 'Fruits';
    if (VEGETABLES.includes(normalizedName)) return 'Vegetables';

    return 'Other';
}

// Get spoilage risk
function getSpoilageRisk(status, score) {
    const normalizedStatus = status.toUpperCase();

    if (normalizedStatus === 'SPOILED') return 'High';

    if (
        normalizedStatus === 'NEAR EXPIRY' ||
        normalizedStatus === 'WARNING' ||
        score < 60
    ) {
        return 'Medium';
    }

    if (normalizedStatus === 'FRESH') return 'Low';

    return 'Unknown';
}

// GET: Fetch scan history for authenticated user
router.get('/history', authMiddleware, async (req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({
                message: 'Database unavailable. Scan history cannot be retrieved.'
            });
        }
        const query = req.user.role === 'Admin'
            ? {}
            : { user_id: String(req.user.id) };
        const history = await ScanHistory.find(query)
            .sort({ created_at: -1 })
            .limit(50);
        return res.json(history);
    } catch (error) {
        console.error('History fetch error:', error.message);
        return res.status(500).json(formatServerError(error, 'Error fetching scan history.'));
    }
});

// POST: Analyze food image
router.post('/scan', authMiddleware, scanLimiter, upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                message: 'No image uploaded'
            });
        }

        const mime = (req.file.mimetype || '').toLowerCase();
        const ext = path.extname(req.file.originalname || '').toLowerCase();
        const detectedSignature = detectImageSignature(req.file.buffer);
        if (!detectedSignature || !signatureMatchesMetadata(detectedSignature, mime, ext)) {
            return res.status(400).json({
                message: 'Invalid or corrupted image file. Binary signature must match JPG, PNG, or WEBP.'
            });
        }

        // Prepare image for Python FastAPI
        const formData = new FormData();

        formData.append('file', req.file.buffer, {
            filename: req.file.originalname,
            contentType: req.file.mimetype
        });

        const pythonApiUrl =
            process.env.PYTHON_API_URL || 'http://localhost:8000';

        let aiResult;

        // Call Python AI model
        try {
            const pythonResponse = await axios.post(
                `${pythonApiUrl}/api/analyze`,
                formData,
                {
                    headers: {
                        ...formData.getHeaders()
                    },
                    timeout: Number(process.env.PYTHON_API_TIMEOUT_MS) || 120000
                }
            );

            aiResult = pythonResponse.data?.analysis;

            const normalizedStatus =
                typeof aiResult?.status === 'string'
                    ? aiResult.status.trim().toUpperCase()
                    : '';

            const hasValidFields =
                aiResult &&
                typeof aiResult === 'object' &&
                ALLOWED_ML_STATUSES.has(normalizedStatus) &&
                typeof aiResult.foodName === 'string' &&
                aiResult.foodName.trim().length > 0 &&
                typeof aiResult.score === 'number' &&
                Number.isFinite(aiResult.score) &&
                aiResult.score >= 0 &&
                aiResult.score <= 100 &&
                typeof aiResult.confidence === 'number' &&
                Number.isFinite(aiResult.confidence) &&
                aiResult.confidence >= 0 &&
                aiResult.confidence <= 100;

            if (!hasValidFields) {
                const invalidErr = new Error('Invalid or incomplete response from Python AI service');
                invalidErr.isInvalidMlResponse = true;
                throw invalidErr;
            }

            aiResult = {
                ...aiResult,
                foodName: aiResult.foodName.trim(),
                status: aiResult.status.trim()
            };

        } catch (pythonError) {
            if (!isPresentationModeEnabled()) {
                console.error('Python ML service error:', pythonError.message);
                if (pythonError.isInvalidMlResponse || pythonError.response) {
                    return res.status(502).json({
                        message: 'Food freshness ML service returned an invalid response. Please try again later.'
                    });
                }
                return res.status(503).json({
                    message: 'Food freshness ML service is currently unavailable. Please try again later.'
                });
            }

            console.warn(
                'Python API failed in Presentation Mode. Using demo fallback:',
                pythonError.message
            );

            // Fallback result: filename-based demo logic, not ML prediction
            const lowerName = req.file.originalname.toLowerCase();

            const isSpoiled =
                lowerName.includes('spoil') ||
                lowerName.includes('rotten') ||
                lowerName.includes('mold') ||
                lowerName.includes('decay') ||
                lowerName.includes('black') ||
                lowerName.includes('bad') ||
                lowerName.includes('overripe') ||
                lowerName.includes('waste');

            const isNearExpiry =
                lowerName.includes('tomato') ||
                lowerName.includes('expiry') ||
                lowerName.includes('near');

            let detectedName = 'Food Item';

            if (lowerName.includes('bread')) detectedName = 'Bread';
            else if (lowerName.includes('tomato')) detectedName = 'Tomato';
            else if (lowerName.includes('apple')) detectedName = 'Apple';
            else if (lowerName.includes('banana')) detectedName = 'Banana';
            else if (lowerName.includes('grape')) detectedName = 'Grapes';
            else if (lowerName.includes('strawberry')) detectedName = 'Strawberry';
            else detectedName = 'Apple';

            let status = 'Fresh';
            let score = 94;
            let recommendation = {};

            if (isSpoiled) {
                status = 'Spoiled';
                score = 22;

                recommendation = {
                    type: 'Disposal Guide',
                    shelfLife: '0 Days (Spoiled)',
                    action: 'Compost / Biogas processing',
                    reason: 'Item has completely spoiled.'
                };

            } else if (isNearExpiry) {
                status = 'Near Expiry';
                score = 45;

                recommendation = {
                    type: 'Storage',
                    consumeWithin: '2 Days',
                    shelfLife: '2 Days',
                    temperature: '10–15°C',
                    humidity: '85–90%',
                    area: 'Kitchen Basket',
                    packaging: 'Paper Bag',
                    action: 'Use immediately for soup or curry.'
                };

            } else {
                let temp = '0–4°C';
                let hum = '90–95%';
                let area = 'Refrigerator';
                let pack = 'Perforated Plastic Bag';
                let sl = '30–45 Days';
                let tip = 'Store properly to maximize freshness.';

                if (detectedName === 'Banana') {
                    temp = '15–20°C';
                    hum = '85–90%';
                    area = 'Countertop';
                    pack = 'Open Air or Banana Tree';
                    sl = '5–7 Days';
                    tip = 'Store at room temperature.';
                } else if (detectedName === 'Apple') {
                    tip = 'Keep away from bananas and ethylene producers.';
                } else if (detectedName === 'Tomato') {
                    temp = '12–15°C';
                    area = 'Countertop';
                    pack = 'Open Air';
                    sl = '7–14 Days';
                    tip = 'Store at room temperature.';
                } else if (detectedName === 'Bread') {
                    temp = '15–25°C';
                    hum = 'Low';
                    area = 'Bread Box or Pantry';
                    pack = 'Paper or Bread Bag';
                    sl = '3–5 Days';
                    tip = 'Store in a cool, dry place.';
                }

                recommendation = {
                    type: 'Storage Recommendation',
                    temperature: temp,
                    humidity: hum,
                    area: area,
                    packaging: pack,
                    shelfLife: sl,
                    tips: tip
                };
            }

            aiResult = {
                foodName: detectedName,
                status: status,
                score: score,
                confidence: 0.96,
                recommendation: recommendation
            };
        }

        // Validate AI result
        if (
            !aiResult ||
            typeof aiResult !== 'object' ||
            typeof aiResult.foodName !== 'string' ||
            !aiResult.foodName.trim() ||
            typeof aiResult.score !== 'number' ||
            !Number.isFinite(aiResult.score) ||
            typeof aiResult.confidence !== 'number' ||
            !Number.isFinite(aiResult.confidence)
        ) {
            throw new Error('AI analysis returned an invalid result');
        }

        // Normalize confidence to decimal format
        if (aiResult.confidence > 1) {
            aiResult.confidence = aiResult.confidence / 100;
        }

        // Ensure recommendation exists
        if (!aiResult.recommendation) {
            const currentStatus = (aiResult.status || '').toLowerCase();

            if (currentStatus === 'spoiled') {
                aiResult.recommendation = {
                    type: 'Disposal Guide',
                    shelfLife: '0 Days (Spoiled)',
                    action: 'Compost / Biogas processing'
                };

            } else if (
                currentStatus === 'near expiry' ||
                currentStatus === 'warning'
            ) {
                aiResult.recommendation = {
                    type: 'Storage',
                    shelfLife: '2 Days',
                    action: 'Use immediately.'
                };

            } else {
                aiResult.recommendation = {
                    type: 'Storage Recommendation',
                    temperature: '0–4°C',
                    humidity: '90–95%',
                    area: 'Refrigerator',
                    shelfLife: '30–45 Days',
                    tips: 'Store properly to maximize freshness.'
                };
            }
        }

        // Prepare database fields
        const foodName = aiResult.foodName;
        const foodType = getFoodType(foodName);
        const freshnessScore = Number(aiResult.score) || 0;
        const freshnessStatus = aiResult.status || 'Unknown';

        const spoilageRisk = getSpoilageRisk(
            freshnessStatus,
            freshnessScore
        );

        // Save scan result to MongoDB
        if (mongoose.connection.readyState === 1) {
            try {
                const newScan = new ScanHistory({
                    user_id: req.user?.id ? String(req.user.id) : null,
                    food_name: foodName,
                    food_type: foodType,
                    freshness_score: freshnessScore,
                    freshness_category: freshnessStatus,
                    detection_confidence: Number(aiResult.confidence),
                    spoilage_risk: spoilageRisk,
                    estimated_shelf_life:
                        aiResult.recommendation?.shelfLife || 'Not Estimated',
                    recommendation: aiResult.recommendation || null
                });

                await newScan.save();
                aiResult.historySaved = true;

                console.log(
                    'Scan history saved successfully:',
                    newScan._id
                );

            } catch (dbError) {
                console.error(
                    'Could not save scan history:',
                    dbError.message
                );
                aiResult.historySaved = false;
                aiResult.historyWarning = 'Scan completed, but scan history could not be saved.';
            }

        } else {
            console.warn(
                'MongoDB is not connected. Scan history was not saved.'
            );
            aiResult.historySaved = false;
            aiResult.historyWarning = 'Database is not connected; scan history was not saved.';
        }

        // Return result to frontend
        return res.json(aiResult);

    } catch (error) {
        console.error('Error during AI analysis:', error.message);

        if (error.response) {
            return res.status(error.response.status).json(
                formatServerError(error, 'Error from AI analysis engine.')
            );
        }

        return res.status(500).json(
            formatServerError(error, 'Error connecting to AI analysis engine.')
        );
    }
});

module.exports = router;
