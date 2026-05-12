const mongoose = require('mongoose');

module.exports = async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/cayauctions';
  try {
    await mongoose.connect(uri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    
    // 🔥 GLOBAL: Include 'id' virtual in all responses
    mongoose.set('toJSON', { virtuals: true });
    mongoose.set('toObject', { virtuals: true });

    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection error', err);
    process.exit(1);
  }
};
