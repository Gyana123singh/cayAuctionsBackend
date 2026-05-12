const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const SellerSubscriptionSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  plan: { type: Schema.Types.ObjectId, ref: 'SubscriptionPlan' },
  start_date: { type: Date, default: Date.now },
  end_date: { type: Date },
  listings_used: { type: Number, default: 0 },
  is_active: { type: Boolean, default: true },
  created_at: { type: Date, default: Date.now }
});

SellerSubscriptionSchema.pre('save', function(next) {
  if (!this.end_date && this.plan && this.populated('plan')) {
    next();
  } else {
    next();
  }
});

module.exports = mongoose.model('SellerSubscription', SellerSubscriptionSchema);
