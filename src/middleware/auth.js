const jwt = require("jsonwebtoken");
const User = require("../models/user");

exports.requireAuth = async (req, res, next) => {
  try {
    const token =
      req.cookies.access_token ||
      (req.headers.authorization && req.headers.authorization.split(" ")[1]);

    if (!token) {
      return res.status(401).json({ error: "Unauthorized", reason: "No token provided" });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || "replace_this_with_a_strong_secret",
    );

    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({ error: "Unauthorized", reason: "User not found" });
    }

    if (!user.is_active) {
      return res.status(403).json({ error: "Account not approved yet", reason: "Account inactive" });
    }

    req.user = user;
    next();
  } catch (err) {
    console.error("AUTH ERROR:", err.message);
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

exports.requireAdmin = (req, res, next) => {
  if (!req.user || !req.user.is_staff) {
    return res.status(403).json({ error: "Admin required" });
  }
  next();
};
