const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.length > 0) {
      return allowedOrigins.includes(origin)
        ? callback(null, true)
        : callback(new Error('Not allowed by CORS'));
    }
    if (process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }
    return callback(new Error('CORS_ORIGIN must be configured in production'));
  },
  credentials: true
}));
app.use(express.json());

// Routes
const authRoutes = require('./routes/auth');
const inventoryRoutes = require('./routes/inventory');
const analysisRoutes = require('./routes/analysis');
const { isPresentationModeEnabled } = require('./middleware/auth');

app.use('/api/auth', authRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/analysis', analysisRoutes);

app.get('/', (req, res) => {
  res.send('Food Freshness API is running');
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    dbConnected: mongoose.connection.readyState === 1
  });
});

// Database
const connectDB = async () => {
    let uri = process.env.MONGODB_URI;
    if (!uri || uri.length < 20 || !uri.startsWith('mongodb')) {
        if (isPresentationModeEnabled()) {
            console.log("Running in PRESENTATION MODE (Stateless). Bypassing MongoDB...");
        } else {
            console.warn("MONGODB_URI not configured. Auth and database endpoints will fail closed with HTTP 503.");
        }
    } else {
        try {
            await mongoose.connect(uri);
            console.log('Connected to MongoDB');
        } catch (err) {
            console.error('MongoDB connection error:', err);
        }
    }
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
};

if (require.main === module) {
    connectDB();
}

module.exports = app;
