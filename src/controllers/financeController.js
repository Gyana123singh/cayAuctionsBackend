const Wallet = require('../models/wallet');
const Deposit = require('../models/deposit');
const Transaction = require('../models/transaction');
const SellerBankAccount = require('../models/sellerBankAccount');

exports.getWallet = async (req, res) => {
  try {
    let wallet = await Wallet.findOne({ user: req.user._id });
    if (!wallet) {
      wallet = await Wallet.create({ user: req.user._id });
    }

    return res.json({ available_balance: parseFloat(wallet.available_balance.toString()), hold_balance: parseFloat(wallet.hold_balance.toString()) });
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
