require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("./models/user");
const UserProfile = require("./models/userProfile");
const Wallet = require("./models/wallet");
const SubscriptionPlan = require("./models/subscriptionPlan");
const AdminBank = require("./models/adminBank");
const Listing = require("./models/listing");
const ListingImage = require("./models/listingImage");
const Auction = require("./models/auction");

const seedData = async () => {
  const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/cayauctions";
  
  try {
    await mongoose.connect(uri);
    console.log("Connected to MongoDB for data seeding...");

    // 1. Seed Admin if not exists
    let admin = await User.findOne({ email: "admin@cayauctions.com" });
    if (!admin) {
      const hashedPassword = await bcrypt.hash("admin123", 10);
      admin = await User.create({
        username: "admin",
        email: "admin@cayauctions.com",
        password: hashedPassword,
        is_active: true,
        is_staff: true
      });
      await UserProfile.create({
        user: admin._id,
        status: "approved",
        role: "admin",
        is_seller: false
      });
      await Wallet.create({ user: admin._id });
      console.log("Admin created.");
    }

    // 2. Seed Subscription Plans
    const plansCount = await SubscriptionPlan.countDocuments();
    if (plansCount === 0) {
      await SubscriptionPlan.insertMany([
        { name: "Starter", price: 0, max_listings: 1, duration_days: 30, is_free: true },
        { name: "Professional", price: 99, max_listings: 10, duration_days: 30 },
        { name: "Elite", price: 299, max_listings: 50, duration_days: 90 }
      ]);
      console.log("Subscription plans seeded.");
    }

    // 3. Seed Admin Bank
    const bankCount = await AdminBank.countDocuments();
    if (bankCount === 0) {
      await AdminBank.create({
        account_holder: "CayAuctions Ltd",
        bank_name: "Reserve Bank of Excellence",
        account_number: "1234567890",
        ifsc_code: "EXCEL0001",
        upi_id: "cayauctions@upi"
      });
      console.log("Admin bank details seeded.");
    }

    // 4. Seed Sample Auctions
    const auctionCount = await Auction.countDocuments();
    if (auctionCount === 0) {
      // Create a dummy listing first
      const listing = await Listing.create({
        seller: admin._id,
        title: "2024 Lamborghini Revuelto",
        description: "Brand new hybrid hypercar from Lamborghini.",
        category: "cars",
        starting_price: 500000,
        status: "approved"
      });
      
      await ListingImage.create({ listing: listing._id, image: "https://images.unsplash.com/photo-1544636331-e26879cd4d9b" });

      // Live Auction
      await Auction.create({
        listing: listing._id,
        title: listing.title,
        description: listing.description,
        category: listing.category,
        seller: admin._id,
        starting_price: 500000,
        current_price: 550000,
        status: "live",
        start_time: new Date(),
        end_time: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h from now
        image: "https://images.unsplash.com/photo-1544636331-e26879cd4d9b"
      });

      // Upcoming Auction
      const listing2 = await Listing.create({
        seller: admin._id,
        title: "Oceanfront Luxury Villa",
        description: "5 Bedroom villa with private beach access.",
        category: "real-estate",
        starting_price: 2500000,
        status: "approved"
      });
      
      await Auction.create({
        listing: listing2._id,
        title: listing2.title,
        description: listing2.description,
        category: listing2.category,
        seller: admin._id,
        starting_price: 2500000,
        status: "upcoming",
        start_time: new Date(Date.now() + 48 * 60 * 60 * 1000), // 2 days from now
        end_time: new Date(Date.now() + 72 * 60 * 60 * 1000),
        image: "https://images.unsplash.com/photo-1613490493576-7fde63acd811"
      });

      console.log("Sample auctions seeded.");
    }

    console.log("Seeding completed successfully!");
    process.exit(0);
  } catch (err) {
    console.error("Error seeding data:", err);
    process.exit(1);
  }
};

seedData();
