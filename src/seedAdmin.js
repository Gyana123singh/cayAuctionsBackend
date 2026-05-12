require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("./models/user");
const UserProfile = require("./models/userProfile");
const Wallet = require("./models/wallet");

const seedAdmin = async () => {
  const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/cayauctions";
  
  try {
    console.log(`Attempting to connect to: ${uri.split('@')[1] || uri}`);
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log("Connected to MongoDB...");

    const adminEmail = "admin@cayauctions.com";
    const adminPassword = "admin123";
    const adminUsername = "admin";

    // Check if exists
    const exists = await User.findOne({ email: adminEmail });
    if (exists) {
      console.log("Admin user already exists.");
      process.exit(0);
    }

    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    
    const user = await User.create({
      username: adminUsername,
      email: adminEmail,
      password: hashedPassword,
      is_active: true,
      is_staff: true
    });

    await UserProfile.create({
      user: user._id,
      status: "approved",
      role: "admin",
      is_seller: false
    });

    await Wallet.create({
      user: user._id,
      available_balance: 0
    });

    console.log("==========================================");
    console.log("Admin User Created Successfully!");
    console.log(`Email: ${adminEmail}`);
    console.log(`Password: ${adminPassword}`);
    console.log("==========================================");

    process.exit(0);
  } catch (err) {
    console.error("Error seeding admin:", err);
    process.exit(1);
  }
};

seedAdmin();
