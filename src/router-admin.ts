import express = require("express");
const routerAdmin = express.Router();
import shopController from "./controllers/shop.controller";
import makeUploader from "./libs/utils/uploader";
import productController from "./controllers/item.controller";
import orderController from "./controllers/order.controller";
import inquiryController from "./controllers/inquiry.controller";

/** Shop Auth */
routerAdmin.get("/", shopController.goHome);
routerAdmin
  .get("/login", shopController.getLogin)
  .post("/login", shopController.processLogin);
routerAdmin
  .get("/signup", shopController.getSignup)
  .post(
    "/signup",
    makeUploader("members").single("memberImage"),
    shopController.processSignup,
  );
routerAdmin.get("/logout", shopController.logout);

/** Product */
routerAdmin.get(
  "/item/all",
  shopController.verifyShop,
  productController.getAllItems,
);
routerAdmin.post(
  "/item/create",
  shopController.verifyShop,
  makeUploader("products").array("laptopImages", 5),
  productController.createNewItem,
);
routerAdmin.get(
  "/item/edit/:id",
  shopController.verifyShop,
  productController.getEditItem,
);
routerAdmin.post(
  "/item/edit/:id",
  shopController.verifyShop,
  makeUploader("products").array("laptopImages", 5),
  productController.updateItemDetails,
);
routerAdmin.post(
  "/item/update",
  shopController.verifyShop,
  productController.updateChosenItem,
);

/** Orders */
routerAdmin.get(
  "/order/all",
  shopController.verifyShop,
  orderController.getAllOrdersForAdmin,
);
routerAdmin.get(
  "/order/:id",
  shopController.verifyShop,
  orderController.getOrderForAdmin,
);
routerAdmin.post(
  "/order/update",
  shopController.verifyShop,
  orderController.updateOrderByAdmin,
);

/** User */
routerAdmin.get(
  "/user/all",
  shopController.verifyShop,
  shopController.getUsers,
);
routerAdmin.get(
  "/user/:id",
  shopController.verifyShop,
  shopController.getUser,
);
routerAdmin.post(
  "/user/update",
  shopController.verifyShop,
  shopController.updateChosenUser,
);

/** Contact form messages */
routerAdmin.get(
  "/inquiry/all",
  shopController.verifyShop,
  inquiryController.getInquiries,
);
routerAdmin.post(
  "/inquiry/update",
  shopController.verifyShop,
  inquiryController.updateInquiry,
);

export default routerAdmin;
