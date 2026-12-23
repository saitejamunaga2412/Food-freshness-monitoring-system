const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const { authMiddleware, getJwtSecret, isPresentationModeEnabled } = require('../middleware/auth');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimit');
const { formatServerError } = require('../middleware/errorHandler');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_ROLE = 'Staff';

function validateEmail(email) {
  return typeof email === 'string' && EMAIL_REGEX.test(email.trim());
}

function signToken(user) {
  return jwt.sign(
    {
      id: user.id || user._id,
      role: user.role,
      email: user.email,
      name: user.name
    },
    getJwtSecret(),
    { expiresIn: '24h' }
  );
}

// Register (public registration always assigns safe default Staff role)
router.post('/register', registerLimiter, async (req, res) => {
  try {
    const { name, email, password } = req.body || {};

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ message: 'Name must be at least 2 characters long.' });
    }
    if (!validateEmail(email)) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (mongoose.connection.readyState !== 1) {
      if (!isPresentationModeEnabled()) {
        return res.status(503).json({
          message: 'Database unavailable. Registration is currently disabled.'
        });
      }
      const demoUser = {
        id: `demo-${Buffer.from(normalizedEmail).toString('hex').slice(0, 12)}`,
        name: name.trim(),
        email: normalizedEmail,
        role: DEFAULT_ROLE
      };
      const token = signToken(demoUser);
      return res.status(201).json({
        message: 'User created successfully (Presentation Mode)',
        token,
        user: demoUser
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ message: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const newUser = new User({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: DEFAULT_ROLE
    });
    await newUser.save();

    const userPayload = {
      id: newUser._id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role
    };
    const token = signToken(userPayload);

    return res.status(201).json({
      message: 'User created successfully',
      token,
      user: userPayload
    });
  } catch (error) {
    console.error('Register error:', error.message);
    return res.status(500).json(formatServerError(error, 'Registration failed due to a server error.'));
  }
});

// Login
router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!validateEmail(email) || !password || typeof password !== 'string') {
      return res.status(400).json({ message: 'Please provide a valid email and password.' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (mongoose.connection.readyState !== 1) {
      if (!isPresentationModeEnabled()) {
        return res.status(503).json({
          message: 'Database unavailable. Authentication service is temporarily unavailable.'
        });
      }
      const demoUser = {
        id: `demo-${Buffer.from(normalizedEmail).toString('hex').slice(0, 12)}`,
        name: 'Workspace Operator',
        email: normalizedEmail,
        role: DEFAULT_ROLE
      };
      const token = signToken(demoUser);
      return res.json({ token, user: demoUser });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const userPayload = {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role
    };
    const token = signToken(userPayload);

    return res.json({ token, user: userPayload });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json(formatServerError(error, 'Login failed due to a server error.'));
  }
});

// Get current authenticated user
router.get('/me', authMiddleware, async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      if (!isPresentationModeEnabled()) {
        return res.status(503).json({ message: 'Database unavailable.' });
      }
      return res.json({ user: req.user });
    }

    const user = await User.findById(req.user.id).select('-passwordHash');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    return res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('Get profile error:', error.message);
    return res.status(500).json(formatServerError(error, 'Unable to load profile.'));
  }
});

// Update current user's profile or password
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { name, currentPassword, newPassword } = req.body || {};

    if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2)) {
      return res.status(400).json({ message: 'Name must be at least 2 characters long.' });
    }

    if (mongoose.connection.readyState !== 1) {
      if (!isPresentationModeEnabled()) {
        return res.status(503).json({ message: 'Database unavailable.' });
      }
      const updated = {
        ...req.user,
        name: name ? name.trim() : req.user.name
      };
      return res.json({ message: 'Profile updated (Presentation Mode)', user: updated });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (name) {
      user.name = name.trim();
    }

    if (newPassword) {
      if (typeof newPassword !== 'string' || newPassword.length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters long.' });
      }
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required to set a new password.' });
      }
      const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!isMatch) {
        return res.status(400).json({ message: 'Current password is incorrect.' });
      }
      const salt = await bcrypt.genSalt(10);
      user.passwordHash = await bcrypt.hash(newPassword, salt);
    }

    await user.save();

    return res.json({
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('Update profile error:', error.message);
    return res.status(500).json(formatServerError(error, 'Unable to update profile.'));
  }
});

module.exports = router;
