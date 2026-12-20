import { OrderStatus } from "@/libs/enums/order.enum";
import Errors, { HttpCode, Message } from "@/libs/Errors";
import { T } from "@/libs/types/common";
import { AdminRequest, ExtendedRequest } from "@/libs/types/members";
import { AdminOrderUpdateInput, OrderUpdateInput } from "@/libs/types/order";
import OrderService, { ADMIN_ORDER_VIEWS } from "@/models/Order.service";
import { alertAndRedirect } from "@/libs/utils/ssr";
import { Response } from "express";

const BRANCH_NAMES: Record<string, string> = {
  yongsan: "Yongsan / 용산",
  gangnam: "Gangnam / 강남",
  seongsu: "Seongsu / 성수",
};

const orderController: T = {};
const orderService = new OrderService();

orderController.createOrder = async (req: ExtendedRequest, res: Response) => {
  try {
    const result = await orderService.createOrder(req.member, req.body);
    res.status(HttpCode.OK).json(result);
  } catch (error) {
    console.log("Error, createOrder:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

orderController.getMyOrders = async (req: ExtendedRequest, res: Response) => {
  try {
    const { page, limit, orderStatus } = req.query;
    const inquiry = {
      page: Number(page || 1),
      limit: Number(limit || 10),
      orderStatus: orderStatus as OrderStatus,
    };
    const result = await orderService.getMyOrders(req.member, inquiry);
    res.status(HttpCode.OK).json(result);
  } catch (error) {
    console.log("Error, getMyOrders", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

orderController.getMyOrder = async (req: ExtendedRequest, res: Response) => {
  try {
    const result = await orderService.getMyOrder(req.member, String(req.params.id));
    res.status(HttpCode.OK).json(result);
  } catch (error) {
    console.log("Error, getMyOrder:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

orderController.updateOrder = async (req: ExtendedRequest, res: Response) => {
  try {
    const input: OrderUpdateInput = req.body;
    const result = await orderService.updateOrder(req.member, input);
    res.status(HttpCode.OK).json(result);
  } catch (error) {
    console.log("Error, updateOrder:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

/** SSR Admin */
orderController.getAllOrdersForAdmin = async (
  req: AdminRequest,
  res: Response,
) => {
  try {
    const q = String(req.query.q ?? "").slice(0, 60);
    const view = String(req.query.view ?? "all");
    const result = await orderService.getOrdersForAdmin({ q, view, page: Number(req.query.page) || 1 });
    res.render("orders", {
      ...result,
      q,
      view: ADMIN_ORDER_VIEWS[view] ? view : "all",
      branchNames: BRANCH_NAMES,
    });
  } catch (error) {
    console.log("Error, getAllOrdersForAdmin:", error);
    res.redirect("/admin/login");
  }
};

orderController.updateOrderByAdmin = async (
  req: AdminRequest,
  res: Response,
) => {
  try {
    const input: AdminOrderUpdateInput = req.body;
    const result = await orderService.updateOrderByAdmin(input);
    res.status(HttpCode.OK).json({ data: result });
  } catch (error) {
    console.log("Error, updateOrderByAdmin:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

orderController.getOrderForAdmin = async (req: AdminRequest, res: Response) => {
  try {
    const order = await orderService.getOrderForAdmin(req.params.id);
    res.render("order-detail", { order, branchNames: BRANCH_NAMES });
  } catch (error) {
    console.log("Error, getOrderForAdmin:", error);
    alertAndRedirect(res, Message.NO_DATA_FOUND, "/admin/order/all");
  }
};

export default orderController;
