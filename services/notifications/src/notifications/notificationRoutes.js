import { Router } from "express";
import {
  deleteNotification,
  deleteReadNotifications,
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./notificationController.js";
import { authenticate, authorize } from "@nagar/runtime/auth/auth.js";

const router = Router();

router.get("/mine", authenticate, authorize("citizen", "official"), listMyNotifications);
router.patch("/:id/read", authenticate, authorize("citizen", "official"), markNotificationRead);
router.patch("/read-all", authenticate, authorize("citizen", "official"), markAllNotificationsRead);
router.delete("/:id", authenticate, authorize("citizen", "official"), deleteNotification);
router.delete("/mine/read", authenticate, authorize("citizen", "official"), deleteReadNotifications);

export default router;
