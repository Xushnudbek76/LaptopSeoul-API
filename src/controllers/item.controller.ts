import { T } from "@/libs/types/common";
import {
  ItemInquiry,
  LaptopInput,
  LaptopUpdateInput,
} from "../libs/types/item";
import { Request, Response } from "express";
import { AdminRequest, ExtendedRequest } from "@/libs/types/members";
import Errors, { HttpCode, Message } from "@/libs/Errors";
import ItemService from "../models/Item.service";
import {
  LaptopBrand,
  LaptopCategory,
  LaptopCondition,
} from "@/libs/enums/item.enum";
import { alertAndRedirect } from "@/libs/utils/ssr";
import { KRW_PER_USD } from "@/libs/store.config";
import { isLaptopStatus, MAX_LAPTOP_IMAGES, parseLaptopForm } from "@/libs/utils/laptopInput";

/** Admin views: stored photo path (uploads/... or a full URL) -> <img src>. */
const imageUrl = (path?: string) => (!path ? "/img/no-photo.svg" : /^https?:\/\//.test(path) ? path : `/${path}`);

const itemService = new ItemService();
const itemController: T = {};

/** SPA */
itemController.getItems = async (req: Request, res: Response) => {
  try {
    console.log("getItems");
    const {
      page,
      limit,
      order,
      laptopBrand,
      laptopCategory,
      laptopCondition,
      laptopRam,
      laptopStorage,
      minPrice,
      maxPrice,
      inStock,
      search,
    } = req.query;

    const inquiry: ItemInquiry = {
      order: String(order || "createdAt"),
      page: Number(page || 1),
      limit: Number(limit || 8),
      search: "",
    };

    if (laptopBrand) inquiry.laptopBrand = laptopBrand as LaptopBrand;
    if (laptopCategory)
      inquiry.laptopCategory = laptopCategory as LaptopCategory;
    if (laptopCondition)
      inquiry.laptopCondition = laptopCondition as LaptopCondition;

    if (laptopRam !== undefined) inquiry.laptopRam = Number(laptopRam);
    if (laptopStorage !== undefined)
      inquiry.laptopStorage = Number(laptopStorage);
    if (minPrice !== undefined && minPrice !== "")
      inquiry.minPrice = Number(minPrice);
    if (maxPrice !== undefined && maxPrice !== "")
      inquiry.maxPrice = Number(maxPrice);

    if (inStock === "true") inquiry.inStock = true;

    if (search) inquiry.search = String(search);

    const result = await itemService.getItems(inquiry);
    res.status(HttpCode.OK).json(result);
  } catch (error) {
    console.log("Error, getItems:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

itemController.getItem = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("getItem");
    const { id } = req.params;
    const memberId = req.member?._id ?? null,
    // @ts-ignore
      result = await itemService.getItem(memberId, id);

    res.status(HttpCode.OK).json(result);
  } catch (error) {
    console.log("Error, getItem:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};
/** SSR  */

itemController.getAllItems = async (req: AdminRequest, res: Response) => {
  try {
    console.log("getAllProducts");
    const requested = String(req.query.status ?? "");
    const status = isLaptopStatus(requested) ? requested : undefined;
    const [data, counts] = await Promise.all([
      itemService.getAllProducts(status),
      itemService.countByStatus(),
    ]);
    res.render("items", {
      laptops: data,
      krwPerUsd: KRW_PER_USD,
      statusFilter: status ?? "",
      counts,
      imageUrl,
    });
  } catch (error) {
    console.log("Error, getAllProducts:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

itemController.createNewItem = async (req: AdminRequest, res: Response) => {
  try {
    console.log("createNewProduct");
    if (!req.files?.length)
      throw new Errors(HttpCode.INTERNAL_SERVER_ERROR, Message.CREATE_FAILED);

    const data: LaptopInput = {
      ...parseLaptopForm(req.body),
      laptopImages: (req.files as Express.Multer.File[])
        .slice(0, MAX_LAPTOP_IMAGES)
        .map((ele) => ele.path.replace(/\\/g, "/")),
    };
    await itemService.createNewItem(data);
    alertAndRedirect(res, "Successfully added", "/admin/item/all");
  } catch (error) {
    console.log("Error, createNewProduct:", error);
    const message =
      error instanceof Errors ? error.message : Message.SOMETHING_WENT_WRONG;
    alertAndRedirect(res, message, "/admin/item/all");
  }
};

itemController.updateChosenItem = async (req: Request, res: Response) => {
  try {
    console.log("updateChosenProduct");
    const { _id, laptopStatus } = req.body;
    const input: LaptopUpdateInput = { laptopStatus };
    const result = await itemService.updateChosenItem(_id, input);
    res.json({ data: result });
  } catch (error) {
    console.log("Error, updateChosenProduct:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};
itemController.getEditItem = async (req: AdminRequest, res: Response) => {
  try {
    console.log("getEditItem");
    const laptop = await itemService.getItemForAdmin(req.params.id);
    res.render("item-edit", {
      laptop,
      krwPerUsd: KRW_PER_USD,
      maxImages: MAX_LAPTOP_IMAGES,
      imageUrl,
    });
  } catch (error) {
    console.log("Error, getEditItem:", error);
    alertAndRedirect(res, Message.NO_DATA_FOUND, "/admin/item/all");
  }
};

itemController.updateItemDetails = async (req: AdminRequest, res: Response) => {
  const back = `/admin/item/edit/${encodeURIComponent(req.params.id)}`;
  try {
    console.log("updateItemDetails");
    const input = parseLaptopForm(req.body);
    const keep = ([] as unknown[]).concat(req.body.keepImages ?? []).map(String);
    const added = ((req.files as Express.Multer.File[] | undefined) ?? []).map((file) =>
      file.path.replace(/\\/g, "/"),
    );
    await itemService.updateItemDetails(req.params.id, input, keep, added);
    alertAndRedirect(res, "Saved · 저장했습니다", "/admin/item/all");
  } catch (error) {
    console.log("Error, updateItemDetails:", error);
    const message = error instanceof Errors ? error.message : Message.SOMETHING_WENT_WRONG;
    alertAndRedirect(res, message, back);
  }
};

export default itemController;
