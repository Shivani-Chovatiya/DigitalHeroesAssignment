require("dotenv").config();
const connectDB = require("./config/db");
const User = require("./models/User");

(async () => {
  await connectDB();
  const email = "admin@digitalheroes.test";
  if (!(await User.findOne({ email }))) {
    await User.create({
      name: "Admin",
      email,
      password: "Admin@123",
      role: "admin",
    });
    console.log("Admin created:", email, "/ Admin@123");
  } else {
    console.log("Admin already exists");
  }
  process.exit(0);
})();
