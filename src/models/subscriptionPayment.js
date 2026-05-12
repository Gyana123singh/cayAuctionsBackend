const mongoose = require("mongoose");
const { Decimal128 } = mongoose.Schema.Types;

const subscriptionPaymentSchema = new mongoose.Schema(
  {
    stripe_payment_intent: { type: String, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    plan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SubscriptionPlan",
      required: true,
    },
    amount: { type: Decimal128, required: true },
    status: { type: String, default: "pending" },
  },
  { timestamps: { createdAt: "created_at" } },
);

module.exports = mongoose.model(
  "SubscriptionPayment",
  subscriptionPaymentSchema,
);
