const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 8000;

// --- Middleware ---
app.use(cors());
app.use(bodyParser.json());

// --- Mock Parent Database ---
let parents = [
  {
    id: 1,
    username: "manswab123",
    password: bcrypt.hashSync("123", 10),
    fullName: "Shamim Wanjiru",
    studentName: "Manswab Juma",
  },
  {
    id: 2,
    username: "parent2",
    password: bcrypt.hashSync("parent456", 10),
    fullName: "Mary Smith",
    studentName: "Bob Smith",
  },
];

// --- Store refresh tokens ---
let refreshTokens = [];

// --- Test route ---
app.get("/", (req, res) => {
  res.send("Parent backend running ✅");
});

// --- Parent login with refresh token ---
app.post("/parent/login", async (req, res) => {
  const { username, password } = req.body;
  const parent = parents.find((p) => p.username === username);
  if (!parent) return res.status(401).json({ message: "Invalid username or password" });

  const validPassword = await bcrypt.compare(password, parent.password);
  if (!validPassword) return res.status(401).json({ message: "Invalid username or password" });

  // Generate access token (short-lived)
  const accessToken = jwt.sign(
    { id: parent.id, username: parent.username, studentName: parent.studentName },
    process.env.JWT_SECRET,
    { expiresIn: "2h" }
  );

  // Generate refresh token (long-lived)
  const refreshToken = uuidv4();
  refreshTokens.push({ token: refreshToken, userId: parent.id });

  res.json({
    message: "Parent login successful",
    accessToken,
    refreshToken,
    parent: {
      id: parent.id,
      username: parent.username,
      fullName: parent.fullName,
      studentName: parent.studentName,
    },
  });
});

// --- Refresh token route ---
app.post("/parent/refresh-token", (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(401).json({ message: "No refresh token provided" });

  const stored = refreshTokens.find(rt => rt.token === refreshToken);
  if (!stored) return res.status(403).json({ message: "Invalid refresh token" });

  const parent = parents.find(p => p.id === stored.userId);
  if (!parent) return res.status(403).json({ message: "Parent not found" });

  // Issue new access token
  const newAccessToken = jwt.sign(
    { id: parent.id, username: parent.username, studentName: parent.studentName },
    process.env.JWT_SECRET,
    { expiresIn: "2h" }
  );

  res.json({ accessToken: newAccessToken });
});

// --- Protected route example ---
app.get("/parent/dashboard", (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: "No token provided" });

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    res.json({ message: `Welcome ${decoded.username}, student: ${decoded.studentName}` });
  } catch (err) {
    res.status(401).json({ message: "Invalid or expired token" });
  }
});

// --- Optional: logout to remove refresh token ---
app.post("/parent/logout", (req, res) => {
  const { refreshToken } = req.body;
  refreshTokens = refreshTokens.filter(rt => rt.token !== refreshToken);
  res.json({ message: "Logged out successfully" });
});

// --- Start server ---
app.listen(PORT, () => {
  console.log(`Parent backend running on http://localhost:${PORT}`);
});
