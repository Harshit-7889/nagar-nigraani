import { credentials, field, requireInput } from "@nagar/runtime/utils/validation.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "@nagar/runtime/config/env.js";
import { User } from "@nagar/runtime/users/User.js";
import { ApiError, asyncHandler } from "@nagar/runtime/utils/apiError.js";

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export const registerCitizen = asyncHandler(async (req, res) => {
  const { email, password } = credentials(req.body, true);
  const name = field(req.body.name, "Name", 80);
  const mobile = field(req.body.mobile, "Mobile", 13);
  requireInput(/^(?:[+]91)?[0-9]{10}$/.test(mobile), "Enter a 10-digit mobile number");

  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, "User already exists with this email");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    mobile,
    passwordHash,
    role: "citizen",
  });

  const token = signToken(user);
  res.status(201).json({
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      points: user.points,
      rank: user.rank,
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = credentials(req.body);
  const user = await User.findOne({ email });
  if (!user || !user.isActive) {
    throw new ApiError(401, "Invalid credentials");
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, "Invalid credentials");
  }

  const token = signToken(user);

  res.status(200).json({
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      points: user.points,
      rank: user.rank,
    },
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select("-passwordHash");
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  res.status(200).json({ user });
});
