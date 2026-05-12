const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || '');
const SubscriptionPlan = require('../models/subscriptionPlan');
const SellerSubscription = require('../models/sellerSubscription');
const SubscriptionPayment = require('../models/subscriptionPayment');
const User = require('../models/user');
const UserProfile = require('../models/userProfile');
const { Decimal128 } = require('mongoose').Types;

exports.buyPlan = async (req, res) => {
  try {
    const plan_id = req.body.plan_id;
    if (!process.env.STRIPE_SECRET_KEY) {
      return res.status(500).json({ error: 'Stripe API key is not configured in the backend' });
    }
    const plan = await SubscriptionPlan.findById(plan_id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      customer_email: req.user.email,
      line_items: [{ price_data: { currency: 'usd', product_data: { name: plan.name }, unit_amount: Math.round(parseFloat(plan.price.toString()) * 100) }, quantity: 1 }],
      success_url: 'http://localhost:5173/success?session_id={CHECKOUT_SESSION_ID}',
      cancel_url: process.env.STRIPE_CANCEL_URL || 'http://localhost:5173/subscription',
      metadata: { user_id: String(req.user._id), plan_id: String(plan._id) }
    });

    return res.json({ checkout_url: session.url });
  } catch (err) {
    console.error('buyPlan error', err);
    return res.status(500).json({ error: err.message });
  }
};

exports.activateSubscription = async (req, res) => {
  try {
    const plan_id = req.body.plan_id;
    const plan = await SubscriptionPlan.findById(plan_id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    const now = new Date();
    const end_date = new Date(now.getTime() + (plan.duration_days || 0) * 24 * 3600 * 1000);

    await SellerSubscription.updateMany({ user: req.user._id, is_active: true }, { is_active: false });

    const sub = await SellerSubscription.create({ 
      user: req.user._id, 
      plan: plan._id, 
      start_date: now, 
      end_date, 
      is_active: true 
    });

    await UserProfile.findOneAndUpdate({ user: req.user._id }, { is_seller: true }, { upsert: true });

    return res.json({ message: 'Subscription activated', subscription_id: sub._id });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.publicPlans = async (req, res) => {
  try {
    const plans = await SubscriptionPlan.find({ is_active: true });
    return res.json(plans.map(p => ({ id: p._id, name: p.name, price: parseFloat(p.price.toString()), max_listings: p.max_listings, duration_days: p.duration_days, free_trial_days: p.free_trial_days, is_free: p.is_free })));
  } catch (err) { return res.status(500).json({ error: err.message }); }
};

exports.verifyPayment = async (req, res) => {
  try {
    const { session_id } = req.body;
    if (!session_id) return res.status(400).json({ error: "Session ID missing" });
    if (!process.env.STRIPE_SECRET_KEY) {
      return res.status(500).json({ error: "Stripe API key is not configured" });
    }

    const session = await stripe.checkout.sessions.retrieve(session_id);
    if (session.status !== "complete" || session.payment_status !== "paid") {
      return res.status(400).json({ error: "Payment not completed" });
    }

    const { user_id, plan_id } = session.metadata;
    const user = await User.findById(user_id);
    const plan = await SubscriptionPlan.findById(plan_id);

    if (!user || !plan) return res.status(404).json({ error: "User or Plan not found" });

    const payment_intent = session.payment_intent || `temp_${session.id}`;

    const existingPayment = await SubscriptionPayment.findOne({ stripe_payment_intent: payment_intent });
    if (existingPayment) return res.json({ message: "Already processed" });

    await SubscriptionPayment.create({
      user: user._id,
      plan: plan._id,
      amount: plan.price,
      stripe_payment_intent: payment_intent,
      status: "completed"
    });

    await SellerSubscription.updateMany({ user: user._id, is_active: true }, { is_active: false });

    await SellerSubscription.create({
      user: user._id,
      plan: plan._id,
      start_date: new Date(),
      end_date: new Date(Date.now() + (plan.duration_days || 0) * 24 * 3600 * 1000),
      is_active: true
    });

    const profile = await UserProfile.findOneAndUpdate({ user: user._id }, { is_seller: true }, { upsert: true });

    return res.json({ message: "Subscription activated" });
  } catch (err) {
    console.error("verifyPayment error", err);
    return res.status(500).json({ error: err.message });
  }
};
