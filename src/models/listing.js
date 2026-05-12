const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ListingSchema = new Schema({
  seller: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title: String,
  description: String,
  category: String,
  location: String,
  beds: Number,
  baths: Number,
  sqft: String,
  video: String,
  starting_price: { type: mongoose.Types.Decimal128, required: true },
  reserve_price: { type: mongoose.Types.Decimal128 },
  end_time_duration_hours: { type: Number, default: 24 },
  status: { type: String, enum: ['pending','approved','rejected'], default: 'pending' },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Listing', ListingSchema);
