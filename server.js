require("dotenv").config();
const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const connectDB = require("./src/config/db");

const app = express();

// 🔥 CORS FIRST
const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
  : ["http://localhost:5173"];

app.use(
  cors({
    origin: corsOrigins,
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());

connectDB();

// Routes
app.use("/api/auth", require("./src/routes/auth"));
app.use("/api", require("./src/routes/auctions"));

app.get("/", (req, res) => res.send("CayAuction API is running"));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
