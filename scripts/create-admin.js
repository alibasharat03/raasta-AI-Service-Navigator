import mongoose from "mongoose";
import argon2 from "argon2";
import { config } from "../server/config.js";
import { User, Audit } from "../server/models.js";
const email = process.env.ADMIN_EMAIL?.toLowerCase(),
  password = process.env.ADMIN_PASSWORD,
  name = process.env.ADMIN_NAME || "Knowledge administrator";
if (
  !email ||
  !/^\S+@\S+\.\S+$/.test(email) ||
  !password ||
  password.length < 12 ||
  password.length > 128
)
  throw new Error(
    "Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) in your environment; never pass passwords as command arguments.",
  );
await mongoose.connect(config.mongo);
try {
  if (await User.exists({ email }))
    throw new Error(
      "Account already exists. This command will not promote or overwrite an existing account.",
    );
  const u = await User.create({
    name,
    email,
    passwordHash: await argon2.hash(password),
    role: "admin",
  });
  await Audit.create({
    actor: "bootstrap-cli",
    action: "administrator-created",
    target: String(u._id),
  });
  console.log(
    "Administrator created. Remove ADMIN_PASSWORD from your environment now.",
  );
} finally {
  await mongoose.disconnect();
}
