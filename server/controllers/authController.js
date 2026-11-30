const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const generateToken = require("../utils/generateToken");

// const send = (res, user, status = 200) =>
//   res.status(status).json({
//     token: generateToken(user),
//     user: { id: user._id, name: user.name, email: user.email, role: user.role },
//   });
const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  phone: u.phone,
  company: u.company,
  createdAt: u.createdAt,
});

const send = (res, user, status = 200) =>
  res
    .status(status)
    .json({ token: generateToken(user), user: publicUser(user) });

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res
      .status(400)
      .json({ message: "Name, email and password are required" });
  }
  if (password.length < 6) {
    return res
      .status(400)
      .json({ message: "Password must be at least 6 characters" });
  }
  if (await User.findOne({ email })) {
    return res.status(409).json({ message: "Email already registered" });
  }
  // Role is ALWAYS customer here; never trust the client for role
  const user = await User.create({ name, email, password });
  send(res, user, 201);
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select("+password");
  if (!user || !(await user.matchPassword(password))) {
    return res.status(401).json({ message: "Invalid email or password" });
  }
  if (user.disabled)
    return res.status(403).json({ message: "This account has been disabled" });
  send(res, user);
});

// exports.me = asyncHandler(async (req, res) => {
//   const u = req.user;
//   res.json({ user: { id: u._id, name: u.name, email: u.email, role: u.role } });
// });

exports.me = asyncHandler(async (req, res) =>
  res.json({ user: publicUser(req.user) }),
);

exports.updateProfile = asyncHandler(async (req, res) => {
  const name = String(req.body.name ?? "").trim();
  const phone = String(req.body.phone ?? "").trim();
  const company = String(req.body.company ?? "").trim();
  if (!name || name.length > 80)
    return res
      .status(400)
      .json({ message: "Enter your name (max 80 characters)" });
  if (phone && !/^[0-9+()\-\s]{6,20}$/.test(phone))
    return res.status(400).json({ message: "Enter a valid phone number" });
  if (company.length > 80)
    return res.status(400).json({ message: "Company name is too long" });

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { name, phone, company },
    { new: true, runValidators: true },
  );
  res.json({ user: publicUser(user) });
});
