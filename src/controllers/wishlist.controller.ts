import Errors, { HttpCode } from "@/libs/Errors";
import { T } from "@/libs/types/common";
import { ExtendedRequest } from "@/libs/types/members";
import WishlistService from "@/models/Wishlist.service";
import { Response } from "express";

const wishlistController: T = {};
const wishlistService = new WishlistService();

wishlistController.getMyWishlist = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    const result = await wishlistService.getMyWishlist(req.member);
    res.status(HttpCode.OK).json(result);
  } catch (error) {
    console.log("Error, getMyWishlist:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

wishlistController.toggleWishlist = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    const result = await wishlistService.toggleWishlist(
      req.member,
      req.body.itemId,
    );
    res.status(HttpCode.OK).json(result);
  } catch (error) {
    console.log("Error, toggleWishlist:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default wishlistController;
