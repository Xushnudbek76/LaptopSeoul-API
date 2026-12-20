import express = require("express");
const router = express.Router();
import memberController from "./controllers/member.controller";
import uploader from "./libs/utils/uploader";
import itemController from "./controllers/item.controller";
import orderController from "./controllers/order.controller";
import reviewController from "./controllers/review.controller";
import wishlistController from "./controllers/wishlist.controller";
import inquiryController from "./controllers/inquiry.controller";
import { rateLimit } from "./libs/utils/rateLimit";

// Help page contact form: 5 messages per 10 minutes from one address.
const inquiryLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  message: "Too many messages, please try again later",
});

// Contact form
router.post(
  "/inquiry/create",
  inquiryLimit,
  memberController.retrieveAuth,
  inquiryController.createInquiry,
);

// Member
router.post("/member/login", memberController.login);
router.post("/member/signup", memberController.signup);
router.post(
  "/member/logout",
  memberController.verifyAuth,
  memberController.logout,
);
router.get(
  "/member/detail",
  memberController.verifyAuth,
  memberController.getMemberDetail,
);

router.post(
  "/member/update",
  memberController.verifyAuth,
  uploader("members").single("memberImage"),
  memberController.updateMember,
);

router.post(
  "/member/password",
  memberController.verifyAuth,
  memberController.changePassword,
);

router.get("/member/top-users", memberController.getTopUsers);
router.get("/member/", memberController.verifyAuth);

// Items
router.get("/item/all", itemController.getItems);
router.get("/item/:id", memberController.retrieveAuth, itemController.getItem);

// Order
router.post(
  "/order/create",
  memberController.verifyAuth,
  orderController.createOrder,
);
router.get(
  "/order/all",
  memberController.verifyAuth,
  orderController.getMyOrders,
);
router.post(
  "/order/update",
  memberController.verifyAuth,
  orderController.updateOrder,
);

router.get(
  "/order/detail/:id",
  memberController.verifyAuth,
  orderController.getMyOrder,
);

// Reviews
router.get("/review/item/:itemId", reviewController.getItemReviews);
router.post(
  "/review/create",
  memberController.verifyAuth,
  reviewController.createReview,
);

// Wishlist
router.get(
  "/wishlist/my",
  memberController.verifyAuth,
  wishlistController.getMyWishlist,
);
router.post(
  "/wishlist/toggle",
  memberController.verifyAuth,
  wishlistController.toggleWishlist,
);

export default router;
