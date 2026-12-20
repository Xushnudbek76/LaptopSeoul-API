import Errors, { HttpCode } from "@/libs/Errors";
import { T } from "@/libs/types/common";
import { ExtendedRequest } from "@/libs/types/members";
import ReviewService from "@/models/Review.service";
import { Request, Response } from "express";

const reviewController: T = {};
const reviewService = new ReviewService();

reviewController.getItemReviews = async (req: Request, res: Response) => {
  try {
    const itemId = String(req.params.itemId);
    const result = await reviewService.getItemReviews(itemId);
    res.status(HttpCode.OK).json(result);
  } catch (error) {
    console.log("Error, getItemReviews:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

reviewController.createReview = async (req: ExtendedRequest, res: Response) => {
  try {
    const result = await reviewService.upsertReview(req.member, req.body);
    res.status(HttpCode.OK).json(result);
  } catch (error) {
    console.log("Error, createReview:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default reviewController;
