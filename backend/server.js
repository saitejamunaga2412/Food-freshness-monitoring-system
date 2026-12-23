const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });

function parseTrustProxy(rawValue, isProduction) {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return isProduction ? 1 : false;
  }
  const normalized = String(rawValue).trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  if (/^\d+$/.test(normalized)) return Number(normalized);
  throw new Error('Invalid TRUST_PROXY configuration: expected "true", "false", or a non-negative integer.');
}

const app = express();
const PORT = process.env.PORT || 5000;

app.set(
  'trust proxy',
  parseTrustProxy(process.env.TRUST_PROXY, process.env.NODE_ENV === 'production')
);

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
const { globalErrorHandler } = require('./middleware/errorHandler');

app.use('/api/auth', authRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/analysis', analysisRoutes);

app.get('/', (req, res) => {
  res.send('Food Freshness API is running');
});

const MONGO_STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];

app.get('/api/health', (req, res) => {
  const readyState = mongoose.connection.readyState;
  res.json({
    status: 'ok',
    dbConnected: readyState === 1,
    dbState: MONGO_STATES[readyState] || 'unknown'
  });
});

app.use(globalErrorHandler);

let dbListenersRegistered = false;
function registerDbEventListeners() {
  if (dbListenersRegistered) return;
  dbListenersRegistered = true;

  mongoose.connection.on('connected', () => {
    console.log('MongoDB connection state: connected');
  });
  mongoose.connection.on('reconnected', () => {
    console.log('MongoDB connection state: reconnected');
  });
  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB connection state: disconnected');
  });
  mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err.message);
  });
}

// Database
const connectDB = async () => {
    registerDbEventListeners();
    const uri = process.env.MONGODB_URI;
    if (!uri || uri.length < 20 || !uri.startsWith('mongodb')) {
        if (isPresentationModeEnabled()) {
            console.log("Running in PRESENTATION MODE (Stateless). Bypassing MongoDB...");
        } else {
            console.warn("MONGODB_URI not configured. Auth and database endpoints will fail closed with HTTP 503.");
        }
    } else {
        try {
            await mongoose.connect(uri, {
                serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS) || 10000
            });
            console.log('Connected to MongoDB');
        } catch (err) {
            console.error('MongoDB initial connection failed:', err.message);
            if (err.name === 'MongooseServerSelectionError') {
                console.error('Verify that MongoDB is running and, if using MongoDB Atlas, that your current IP is whitelisted.');
            }
        }
    }
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
};

if (require.main === module) {
    connectDB();
}

app.parseTrustProxy = parseTrustProxy;
module.exports = app;
