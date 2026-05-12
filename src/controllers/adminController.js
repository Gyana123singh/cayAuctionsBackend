const Listing = require("../models/listing");
const Auction = require("../models/auction");
const ListingImage = require("../models/listingImage");
const User = require("../models/user");
const UserProfile = require("../models/userProfile");
const Deposit = require("../models/deposit");
const Settlement = require("../models/settlement");
const SubscriptionPlan = require("../models/subscriptionPlan");
const SellerSubscription = require("../models/sellerSubscription");
const AdminBank = require("../models/adminBank");
const SellerBankAccount = require("../models/sellerBankAccount");
const SubscriptionPayment = require("../models/subscriptionPayment");
const SellerBalance = require("../models/sellerBalance");
const Wallet = require("../models/wallet");
const Transaction = require("../models/transaction");
const { Decimal128 } = require("mongoose").Types;

exports.adminListings = async (req, res) => {
  try {
    const listings = await Listing.find()
      .populate("seller")
      .sort({ created_at: -1 });
    const data = [];
    for (const listing of listings) {
      const auction = await Auction.findOne({ listing: listing._id });
      const imgs = await ListingImage.find({ listing: listing._id });
      const image_url = imgs.length ? imgs[0].image : null;
      const now = new Date();
      let final_price = null;
      if (auction && auction.end_time < now) {
        final_price = parseFloat(auction.current_price.toString());
      }

      data.push({
        id: listing._id,
        title: listing.title,
        description: listing.description,
        starting_price: parseFloat(listing.starting_price.toString()),
        category: listing.category,
        status: listing.status,
        seller: listing.seller.username,
        seller_email: listing.seller.email,
        video: listing.video,
        price: final_price || parseFloat(listing.starting_price.toString()),
        final_price,
        images: imgs.map((i) => i.image),
        duration_hours: listing.end_time_duration_hours || 24,
        admin_updated_price:
          auction && auction.admin_price
            ? parseFloat(auction.admin_price.toString())
            : null,
        admin_commission:
          auction && auction.admin_commission
            ? parseFloat(auction.admin_commission.toString())
            : 0,
        admin_duration_hours:
          auction && auction.admin_duration_hours
            ? auction.admin_duration_hours
            : 0,
        increment:
          auction && auction.admin_increment
            ? parseFloat(auction.admin_increment.toString())
            : 0,
        current_price:
          auction && auction.current_price
            ? parseFloat(auction.current_price.toString())
            : parseFloat(listing.starting_price.toString()),
      });
    }
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.approveListing = async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.listing_id).populate(
      "seller",
    );
    if (!listing) return res.status(404).json({ error: "Listing not found" });

    const reserve_price = parseFloat(
      req.body.reserve_price || listing.starting_price,
    );
    const commission = parseFloat(req.body.commission || 10);
    const duration = parseInt(
      req.body.duration_hours || listing.end_time_duration_hours || 24,
    );
    const increment = parseFloat(req.body.increment || 100);
    const start_delay = parseInt(req.body.start_delay || 0);
    const delay_type = req.body.delay_type || "hours";

    let start_time = new Date();
    if (delay_type === "minutes")
      start_time = new Date(start_time.getTime() + start_delay * 60000);
    else if (delay_type === "hours")
      start_time = new Date(start_time.getTime() + start_delay * 3600000);
    else if (delay_type === "days")
      start_time = new Date(start_time.getTime() + start_delay * 86400000);

    const status = start_time > new Date() ? "upcoming" : "live";

    listing.status = "approved";
    await listing.save();

    const firstImage = await ListingImage.findOne({ listing: listing._id });
    const image_url = firstImage ? firstImage.image : null;

    const auction = await Auction.create({
      listing: listing._id,
      title: listing.title,
      description: listing.description,
      category: listing.category,
      seller: listing.seller._id,
      starting_price: Decimal128.fromString(String(listing.starting_price)),
      current_price: Decimal128.fromString(String(reserve_price)),
      reserve_price: Decimal128.fromString(String(reserve_price)),
      admin_price: Decimal128.fromString(String(reserve_price)),
      admin_increment: Decimal128.fromString(String(increment)),
      admin_commission: Decimal128.fromString(String(commission)),
      admin_duration_hours: duration,
      increment: Decimal128.fromString(String(increment)),
      commission_rate: Decimal128.fromString(String(commission)),
      image: image_url,
      start_time: start_time,
      end_time: new Date(start_time.getTime() + duration * 3600000),
      status,
    });

    return res.json({
      message: `Auction scheduled (${status})`,
      auction_id: auction._id,
      start_time,
      end_time: auction.end_time,
    });
  } catch (err) {
    console.error("approveListing error", err);
    return res.status(500).json({ error: err.message });
  }
};

exports.adminUsers = async (req, res) => {
  try {
    const profiles = await UserProfile.find()
      .populate("user")
      .sort({ "user.date_joined": -1 });
    const data = profiles.map((u) => {
      const user = u.user;
      let status = "approved";
      if (!user.is_active)
        status = u.status === "rejected" ? "rejected" : "pending";
      return {
        id: user._id,
        username: user.username,
        email: user.email,
        status,
        joined: user.date_joined,
        phone: u.phone || null,
        role: u.role || "user",
      };
    });
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.approveUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.user_id);
    if (!user) return res.status(404).json({ error: "User not found" });
    user.is_active = true;
    await user.save();
    const profile = await UserProfile.findOne({ user: user._id });
    if (profile) {
      profile.status = "approved";
      await profile.save();
    }
    return res.json({ message: "User approved" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.rejectUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.user_id);
    if (!user) return res.status(404).json({ error: "User not found" });
    user.is_active = false;
    await user.save();
    const profile = await UserProfile.findOne({ user: user._id });
    if (profile) {
      profile.status = "rejected";
      await profile.save();
    }
    return res.json({ message: "User rejected" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.adminDeposits = async (req, res) => {
  try {
    const deposits = await Deposit.find()
      .populate("user")
      .sort({ created_at: -1 });
    const data = deposits.map((d) => ({
      id: d._id,
      amount: parseFloat(d.amount.toString()),
      utr_number: d.utr_number,
      status: d.status,
      created_at: d.created_at,
      user_name: d.user.username,
      user_email: d.user.email,
      user_id: d.user._id,
    }));
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.approveDeposit = async (req, res) => {
  try {
    const deposit = await Deposit.findById(req.params.deposit_id);
    if (!deposit) return res.status(404).json({ error: "Deposit not found" });
    deposit.status = "approved";
    await deposit.save();

    // credit wallet
    const Wallet = require("../models/wallet");
    let wallet = await Wallet.findOne({ user: deposit.user });
    if (!wallet) wallet = await Wallet.create({ user: deposit.user });
    wallet.available_balance = Decimal128.fromString(
      String(
        parseFloat(wallet.available_balance.toString()) +
          parseFloat(deposit.amount.toString()),
      ),
    );
    await wallet.save();

    return res.json({ message: "Deposit approved" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.rejectDeposit = async (req, res) => {
  try {
    const deposit = await Deposit.findById(req.params.deposit_id);
    if (!deposit) return res.status(404).json({ error: "Deposit not found" });
    deposit.status = "rejected";
    await deposit.save();
    return res.json({ message: "Deposit rejected" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.adminSettlements = async (req, res) => {
  try {
    const settlements = await Settlement.find()
      .populate("auction")
      .populate("buyer");
    const data = settlements.map((s) => ({
      id: s._id,
      buyer: s.buyer ? s.buyer.username : null,
      winning_amount: parseFloat(s.winning_amount.toString()),
      commission: parseFloat(s.commission.toString()),
      seller_amount: parseFloat(s.seller_amount.toString()),
      created_at: s.created_at,
    }));
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.createPlan = async (req, res) => {
  try {
    const { name, price, max_listings, duration_days, free_trial_days } =
      req.body;
    if (!name || !price || !max_listings || !duration_days)
      return res.status(400).json({ error: "All required fields missing" });
    const plan = await SubscriptionPlan.create({
      name,
      price: Decimal128.fromString(String(price)),
      max_listings: parseInt(max_listings),
      duration_days: parseInt(duration_days),
      free_trial_days: parseInt(free_trial_days || 0),
      is_free: parseFloat(price) === 0,
    });
    return res.json({
      message: "Plan created successfully",
      plan_id: plan._id,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.getPlans = async (req, res) => {
  try {
    const plans = await SubscriptionPlan.find({ is_active: true });
    const data = plans.map((p) => ({
      id: p._id,
      name: p.name,
      price: parseFloat(p.price.toString()),
      max_listings: p.max_listings,
      duration_days: p.duration_days,
      free_trial_days: p.free_trial_days,
      is_free: p.is_free,
    }));
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.rejectListing = async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.listing_id);
    if (!listing) return res.status(404).json({ error: "Listing not found" });

    if (listing.status === "rejected") {
      return res.status(400).json({ error: "Already rejected" });
    }

    // Delete associated auctions
    await Auction.deleteMany({ listing: listing._id });

    listing.status = "rejected";
    await listing.save();

    return res.json({ message: "Listing rejected and auction removed" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.revenueChart = async (req, res) => {
  try {
    const settlements = await Settlement.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$created_at" } },
          revenue: { $sum: { $toDouble: "$commission" } },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const subscriptionRevenue = await SubscriptionPayment.aggregate([
      { $match: { status: "completed" } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$created_at" } },
          revenue: { $sum: { $toDouble: "$amount" } },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const revenueMap = {};
    settlements.forEach((s) => (revenueMap[s._id] = (revenueMap[s._id] || 0) + s.revenue));
    subscriptionRevenue.forEach((s) => (revenueMap[s._id] = (revenueMap[s._id] || 0) + s.revenue));

    const result = Object.keys(revenueMap)
      .sort()
      .map((key) => ({
        month: new Date(key + "-01").toLocaleString("en-us", { month: "short" }),
        revenue: revenueMap[key],
      }));

    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.chatStats = async (req, res) => {
  try {
    const users = await User.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$date_joined" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const result = users.map((u) => ({
      month: new Date(u._id + "-01").toLocaleString("en-us", { month: "short" }),
      new_users: u.count,
      users: u.count,
    }));

    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.adminRevenue = async (req, res) => {
  try {
    const auctionRes = await Settlement.aggregate([
      { $group: { _id: null, total: { $sum: { $toDouble: "$commission" } } } },
    ]);
    const subRes = await SubscriptionPayment.aggregate([
      { $match: { status: "completed" } },
      { $group: { _id: null, total: { $sum: { $toDouble: "$amount" } } } },
    ]);

    const auction_revenue = auctionRes.length ? auctionRes[0].total : 0;
    const subscription_revenue = subRes.length ? subRes[0].total : 0;
    const total_revenue = auction_revenue + subscription_revenue;

    return res.json({
      total_revenue,
      auction_revenue,
      subscription_revenue,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.adminBank = async (req, res) => {
  try {
    let bank = await AdminBank.findOne();
    if (!bank) bank = await AdminBank.create({});

    if (req.method === "GET") {
      return res.json({
        account_holder: bank.account_holder,
        bank_name: bank.bank_name,
        account_number: bank.account_number,
        ifsc: bank.ifsc_code,
        upi: bank.upi_id,
      });
    }

    if (req.method === "POST") {
      bank.account_holder = req.body.account_holder;
      bank.bank_name = req.body.bank_name;
      bank.account_number = req.body.account_number;
      bank.ifsc_code = req.body.ifsc;
      bank.upi_id = req.body.upi;
      await bank.save();
      return res.json({ message: "Saved successfully" });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.adminSellerBanks = async (req, res) => {
  try {
    const banks = await SellerBankAccount.find().populate("user");
    const data = banks.map((b) => ({
      id: b._id,
      user: b.user ? b.user.username : "Unknown",
      email: b.user ? b.user.email : "Unknown",
      account_holder: b.account_holder,
      bank_name: b.bank_name,
      account_number: b.account_number,
      ifsc: b.ifsc_code,
      upi: b.upi_id,
      is_verified: b.is_verified,
    }));
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.deletePlan = async (req, res) => {
  try {
    const plan = await SubscriptionPlan.findByIdAndDelete(req.params.plan_id);
    if (!plan) return res.status(404).json({ error: "Not found" });
    return res.json({ message: "Deleted" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.updatePlan = async (req, res) => {
  try {
    const { name, price, max_listings, duration_days, free_trial_days } = req.body;
    const update = {};
    if (name !== undefined) update.name = name;
    if (price !== undefined) update.price = Decimal128.fromString(String(price));
    if (max_listings !== undefined) update.max_listings = parseInt(max_listings);
    if (duration_days !== undefined) update.duration_days = parseInt(duration_days);
    if (free_trial_days !== undefined) update.free_trial_days = parseInt(free_trial_days);

    const plan = await SubscriptionPlan.findByIdAndUpdate(req.params.plan_id, update, { new: true });
    if (!plan) return res.status(404).json({ error: "Not found" });
    return res.json({ message: "Updated" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.adminAuctions = async (req, res) => {
  try {
    const auctions = await Auction.find().populate("seller").sort({ created_at: -1 });
    const data = auctions.map((a) => ({
      id: a._id,
      title: a.title,
      seller: a.seller ? a.seller.username : "Unknown",
      current_price: parseFloat(a.current_price.toString()),
      highest_bid: parseFloat(a.current_price.toString()),
      status: a.status,
      end_time: a.end_time,
      winner: null,
    }));
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.verifyBank = async (req, res) => {
  try {
    const bank = await SellerBankAccount.findById(req.params.id);
    if (!bank) return res.status(404).json({ error: "Bank not found" });
    bank.is_verified = true;
    await bank.save();
    return res.json({ message: "Verified" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.paySeller = async (req, res) => {
  const session = await User.startSession();
  session.startTransaction();
  try {
    const bank = await SellerBankAccount.findById(req.params.id).session(session);
    if (!bank) throw new Error("Bank not found");
    const seller = bank.user;

    const settlements = await Settlement.find({
      seller: seller,
      status: "pending",
    }).session(session);

    if (!settlements.length) throw new Error("No pending payouts");

    let totalAmount = 0;
    for (const s of settlements) {
      totalAmount += parseFloat(s.seller_amount.toString());
      s.status = "paid";
      await s.save({ session });
    }

    let balance = await SellerBalance.findOne({ seller }).session(session);
    if (!balance) balance = await SellerBalance.create([{ seller }], { session });
    else {
      balance.pending_payout = Decimal128.fromString(
        String(parseFloat(balance.pending_payout.toString()) - totalAmount),
      );
      await balance.save({ session });
    }

    let wallet = await Wallet.findOne({ user: seller }).session(session);
    if (!wallet) wallet = await Wallet.create([{ user: seller }], { session });
    else {
      wallet.available_balance = Decimal128.fromString(
        String(parseFloat(wallet.available_balance.toString()) + totalAmount),
      );
      await wallet.save({ session });
    }

    await Transaction.create(
      [
        {
          user: seller,
          transaction_type: "seller_credit",
          amount: Decimal128.fromString(String(totalAmount)),
          description: "Auction payout credited",
        },
      ],
      { session },
    );

    await session.commitTransaction();
    session.endSession();
    return res.json({ message: `₹${totalAmount} credited to seller wallet` });
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    return res.status(500).json({ error: err.message });
  }
};
