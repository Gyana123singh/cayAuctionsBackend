const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || '');
const Wallet = require('../models/wallet');
const Deposit = require('../models/deposit');
const Transaction = require('../models/transaction');
const SellerBankAccount = require('../models/sellerBankAccount');
const User = require('../models/user');
const { Decimal128 } = require('mongoose').Types;

exports.getWallet = async (req, res) => {
  try {
    let wallet = await Wallet.findOne({ user: req.user._id });
    if (!wallet) {
      wallet = await Wallet.create({ user: req.user._id });
    }

    const pendingDepositsRes = await Deposit.aggregate([
      { $match: { user: req.user._id, status: 'pending' } },
      { $group: { _id: null, total: { $sum: { $toDouble: "$amount" } } } }
    ]);
    const pending_deposits = pendingDepositsRes.length ? pendingDepositsRes[0].total : 0;

    return res.json({ 
      available_balance: parseFloat(wallet.available_balance.toString()), 
      hold_balance: parseFloat(wallet.hold_balance.toString()),
      pending_deposits: pending_deposits
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.createDeposit = async (req, res) => {
  try {
    const { amount, utr_number } = req.body;
    if (!amount || !utr_number) return res.status(400).json({ error: 'Amount and UTR required' });

    await Deposit.create({ user: req.user._id, amount, utr_number, status: 'pending' });
    return res.json({ message: 'Deposit submitted successfully' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.getDeposits = async (req, res) => {
  try {
    const deposits = await Deposit.find({ user: req.user._id }).sort({ created_at: -1 });
    return res.json(deposits);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.getTransactions = async (req, res) => {
  try {
    const txs = await Transaction.find({ user: req.user._id }).sort({ created_at: -1 }).limit(50);
    const formatted = txs.map(t => ({
      ...t.toObject(),
      amount: parseFloat(t.amount.toString())
    }));
    return res.json(formatted);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.saveBank = async (req, res) => {
  try {
    const { account_holder, bank_name, account_number, ifsc, upi } = req.body;
    if (!account_holder || !bank_name || !account_number || !ifsc) {
      return res.status(400).json({ error: "Missing required bank details" });
    }

    await SellerBankAccount.findOneAndUpdate(
      { user: req.user._id },
      { account_holder, bank_name, account_number, ifsc_code: ifsc, upi_id: upi },
      { upsert: true, new: true }
    );

    return res.json({ message: "Bank details saved successfully" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.depositHistory = async (req, res) => {
  try {
    const deposits = await Deposit.find({ user: req.user._id }).sort({ _id: -1 });
    return res.json(deposits);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.createStripeDeposit = async (req, res) => {
  try {
    const { amount } = req.body;
    if (!amount || isNaN(amount) || amount <= 0) {
      return res.status(400).json({ error: "Invalid amount" });
    }

    if (!process.env.STRIPE_SECRET_KEY) {
      return res.status(500).json({ error: "Stripe is not configured" });
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      customer_email: req.user.email,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: { name: "Wallet Deposit" },
            unit_amount: Math.round(parseFloat(amount) * 100),
          },
          quantity: 1,
        },
      ],
      success_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/success?session_id={CHECKOUT_SESSION_ID}&type=deposit`,
      cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/deposit`,
      metadata: {
        user_id: String(req.user._id),
        amount: String(amount),
        type: "deposit"
      },
    });

    return res.json({ checkout_url: session.url });
  } catch (err) {
    console.error("Stripe Deposit Error:", err);
    return res.status(500).json({ error: err.message });
  }
};

exports.verifyStripeDeposit = async (req, res) => {
  try {
    const { session_id } = req.body;
    if (!session_id) return res.status(400).json({ error: "Session ID missing" });

    const session = await stripe.checkout.sessions.retrieve(session_id);
    if (session.status !== "complete" || session.payment_status !== "paid") {
      return res.status(400).json({ error: "Payment not completed" });
    }

    const { user_id, amount } = session.metadata;
    const payment_intent = session.payment_intent || `stripe_${session.id}`;

    // Check if already processed
    const existingTx = await Transaction.findOne({ reference_id: payment_intent });
    if (existingTx) return res.json({ message: "Deposit already processed" });

    // Credit Wallet
    let wallet = await Wallet.findOne({ user: user_id });
    if (!wallet) wallet = await Wallet.create({ user: user_id });

    const oldBalance = parseFloat(wallet.available_balance.toString());
    const depositAmount = parseFloat(amount);
    const newBalance = oldBalance + depositAmount;

    wallet.available_balance = Decimal128.fromString(String(newBalance));
    await wallet.save();

    // Create Transaction Record
    await Transaction.create({
      user: user_id,
      transaction_type: "deposit",
      amount: Decimal128.fromString(String(depositAmount)),
      reference_id: payment_intent,
      description: "Wallet deposit via Stripe",
    });

    // Create Deposit Record
    await Deposit.create({
      user: user_id,
      amount: Decimal128.fromString(String(depositAmount)),
      utr_number: payment_intent,
      status: "approved",
    });

    return res.json({ message: "Deposit successful", balance: newBalance });
  } catch (err) {
    console.error("Stripe Verify Error:", err);
    return res.status(500).json({ error: err.message });
  }
};
