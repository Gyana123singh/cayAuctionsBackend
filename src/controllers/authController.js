const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/user');
const UserProfile = require('../models/userProfile');
const Wallet = require('../models/wallet');

exports.register = async (req, res) => {
  try {
    const { username, password, email, is_seller } = req.body;
    if (!username || !password || !email) return res.status(400).json({ error: 'All fields required' });

    const exists = await User.findOne({ $or: [{ username }, { email }] });
    if (exists) return res.status(400).json({ error: 'User already exists' });

    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({ username, email, password: hash, is_active: false });

    await UserProfile.create({ 
      user: user._id, 
      is_seller: !!is_seller, 
      status: 'pending',
      role: is_seller ? 'seller' : 'user'
    });
    await Wallet.create({ user: user._id });

    return res.json({ message: 'Registered successfully. Await admin approval.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.login = async (req, res) => {
  try {
    const identifier = req.body.username || req.body.email;
    const password = req.body.password;
    if (!identifier || !password) return res.status(400).json({ error: 'Missing credentials' });

    let user;
    if (identifier.includes('@')) {
      user = await User.findOne({ email: identifier });
      if (!user) return res.status(404).json({ error: 'User not found' });
    } else {
      user = await User.findOne({ username: identifier });
    }

    if (!user) return res.status(400).json({ error: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(400).json({ error: 'Invalid credentials' });

    if (!user.is_active && !user.is_staff) {
      return res.status(403).json({ error: 'Account pending admin approval. Please wait for verification.' });
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET || 'replace_this_with_a_strong_secret', { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

    res.cookie('access_token', token, { 
      httpOnly: true, 
      sameSite: 'Lax',
      path: '/' 
    });

    const profile = await UserProfile.findOne({ user: user._id });

    return res.json({ 
      message: 'Login successful', 
      is_admin: user.is_staff, 
      token,
      profile: profile ? {
        ...profile.toObject(),
      } : null
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.logout = (req, res) => {
  res.clearCookie('access_token', { path: '/' });
  return res.json({ message: 'Logged out' });
};

exports.getUser = async (req, res) => {
  try {
    const profile = await UserProfile.findOne({ user: req.user._id });
    const wallet = await Wallet.findOne({ user: req.user._id });
    
    return res.json({ 
      id: req.user._id,
      name: req.user.username, 
      email: req.user.email, 
      is_admin: req.user.is_staff, 
      profile: {
        ...profile?.toObject(),
        wallet_balance: wallet ? parseFloat(wallet.available_balance.toString()) : 0,
        hold_balance: wallet ? parseFloat(wallet.hold_balance.toString()) : 0,
      }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.checkAuth = async (req, res) => {
  if (req.user) {
    return res.json({ auth: true });
  }
  return res.status(401).json({ auth: false });
};
