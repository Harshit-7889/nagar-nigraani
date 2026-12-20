import { Router } from "express";
import {
	getLeaderboard,
	getMyGamificationSummary,
	getMyPointsLedger,
	getUserById,
	listUsers,
} from "./userController.js";
import { authenticate, authorize } from "@nagar/runtime/auth/auth.js";

const router = Router();

router.get("/", authenticate, authorize("official"), listUsers);
router.get("/leaderboard", authenticate, authorize("citizen", "official"), getLeaderboard);
router.get("/me/gamification-summary", authenticate, authorize("citizen", "official"), getMyGamificationSummary);
router.get("/me/points-ledger", authenticate, authorize("citizen", "official"), getMyPointsLedger);
router.get("/:id", authenticate, authorize("citizen", "official"), getUserById);

export default router;
