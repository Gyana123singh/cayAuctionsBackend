const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const SubscriptionPlanSchema = new Schema({
  name: String,
  price: { type: mongoose.Types.Decimal128 },
  max_listings: Number,
  duration_days: Number,
  free_trial_days: { type: Number, default: 0 },
  is_free: { type: Boolean, default: false },
  is_active: { type: Boolean, default: true }
});

module.exports = mongoose.model('SubscriptionPlan', SubscriptionPlanSchema);
