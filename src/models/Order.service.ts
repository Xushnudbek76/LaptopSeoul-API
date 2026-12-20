import { randomInt } from "crypto";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { Member } from "../libs/types/members";
import {
  AdminOrderInquiry,
  AdminOrderUpdateInput,
  CreateOrderInput,
  Order,
  OrderInquiry,
  OrderItemInput,
  OrderStatusEvent,
  OrderUpdateInput,
} from "../libs/types/order";
import { FulfillmentType, OrderStatus, PaymentMethod, PaymentStatus } from "../libs/enums/order.enum";
import { LaptopStatus } from "@/libs/enums/item.enum";
import { ORDER_CURRENCY, PICKUP_BRANCHES, deliveryFeeKrw, usdToKrw } from "@/libs/store.config";
import { contains, Db, isId, isUniqueViolation, Prisma, prisma } from "@/libs/prisma";
import MemberService, { phoneDigits } from "./Member.service";

/** The parts of a transaction client that restoreOrderStock uses. */
type Tx = Pick<Db, "orderItem" | "laptop">;

export function generateOrderCode(now: Date = new Date()): string {
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `LS-${yy}${mm}${dd}-${randomInt(1000, 10000)}`;
}

const clean = (value: unknown, max = 200): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** Thrown inside a transaction to roll it back when a laptop is out of stock. */
class OutOfStock extends Error {}

/** Order lines and the laptops they refer to, attached to every order the API returns. */
const orderDetail = { orderItems: { include: { laptop: true } } } satisfies Prisma.OrderInclude;
const adminOrderDetail = { ...orderDetail, member: true } satisfies Prisma.OrderInclude;

type OrderWithDetail = Prisma.OrderGetPayload<{ include: typeof orderDetail }> & {
  member?: unknown;
};

/**
 * Shapes an order like the old MongoDB aggregation did: `orderItems` (the
 * lines), `itemData` (each laptop once) and, for the admin, `memberData`.
 */
function toApiOrder({ orderItems, member, ...order }: OrderWithDetail): Order {
  const itemData = new Map<string, unknown>();
  const lines = orderItems.map(({ laptop, ...line }) => {
    itemData.set(laptop.id, laptop);
    return line;
  });
  return {
    ...order,
    orderItems: lines,
    itemData: [...itemData.values()],
    ...(member !== undefined && { memberData: member }),
  } as unknown as Order;
}

const ADMIN_PAGE_SIZE = 50;

/** Admin order tabs: name -> filter. */
export const ADMIN_ORDER_VIEWS: Record<string, Prisma.OrderWhereInput> = {
  all: {},
  awaiting: { orderStatus: OrderStatus.PAUSE, paymentStatus: PaymentStatus.AWAITING_DEPOSIT },
  store: { orderStatus: OrderStatus.PAUSE, paymentStatus: PaymentStatus.PAY_AT_STORE },
  preparing: { orderStatus: OrderStatus.PROCESS },
  completed: { orderStatus: OrderStatus.FINISH },
  cancelled: { orderStatus: OrderStatus.DELETE },
};

/** Search by order code, customer name, depositor, address or phone (digits match with or without dashes). */
export async function adminOrderSearch(raw?: string): Promise<Prisma.OrderWhereInput | null> {
  const q = String(raw ?? "").trim().slice(0, 60);
  if (!q) return null;
  const or: Prisma.OrderWhereInput[] = [
    { orderCode: contains(q) },
    { customerName: contains(q) },
    { depositorName: contains(q) },
    { shippingAddress: contains(q) },
  ];
  const digits = phoneDigits(q);
  if (digits) {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM orders
      WHERE regexp_replace("customerPhone", '\\D', '', 'g') LIKE '%' || ${digits} || '%'
         OR regexp_replace("cashReceiptPhone", '\\D', '', 'g') LIKE '%' || ${digits} || '%'`;
    or.push({ id: { in: rows.map((row) => row.id) } });
  }
  return { OR: or };
}

const historyEntry = (
  orderStatus: OrderStatus,
  paymentStatus: PaymentStatus,
  actor: OrderStatusEvent["actor"],
): OrderStatusEvent => ({ orderStatus, paymentStatus, actor, at: new Date() });

class OrderService {
  private readonly memberService = new MemberService();

  public async createOrder(member: Member, rawInput: OrderItemInput[] | CreateOrderInput): Promise<Order> {
    if (!isId(member?._id)) throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    const payload: CreateOrderInput = Array.isArray(rawInput) ? { items: rawInput } : rawInput ?? { items: [] };

    const items = Array.isArray(payload.items) ? payload.items : [];
    if (!items.length || items.length > 20) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }

    const paymentMethod = Object.values(PaymentMethod).includes(payload.paymentMethod as PaymentMethod)
      ? (payload.paymentMethod as PaymentMethod)
      : PaymentMethod.BANK_TRANSFER;
    const fulfillmentType =
      paymentMethod === PaymentMethod.STORE_PICKUP || payload.fulfillmentType === FulfillmentType.PICKUP
        ? FulfillmentType.PICKUP
        : FulfillmentType.DELIVERY;
    const pickup = fulfillmentType === FulfillmentType.PICKUP;

    const details = {
      pickupBranch: pickup ? clean(payload.pickupBranch, 40) : "",
      pickupSchedule: pickup ? clean(payload.pickupSchedule, 80) : "",
      customerName: clean(payload.customerName, 60) || member.memberNick || "",
      customerPhone: clean(payload.customerPhone, 30) || member.memberPhone || "",
      shippingAddress: pickup ? "" : clean(payload.shippingAddress, 300) || member.memberAddress || "",
      depositorName: paymentMethod === PaymentMethod.STORE_PICKUP ? "" : clean(payload.depositorName, 60),
      cashReceiptPhone: clean(payload.cashReceiptPhone, 30),
      orderNote: clean(payload.orderNote, 500),
    };

    if (!details.customerName || !details.customerPhone) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
    if (pickup && !PICKUP_BRANCHES.includes(details.pickupBranch)) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
    if (!pickup && !details.shippingAddress) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
    if (paymentMethod !== PaymentMethod.STORE_PICKUP && !details.depositorName) {
      details.depositorName = details.customerName;
    }

    // Merge duplicate lines so one laptop is reserved in one step.
    const quantities = new Map<string, number>();
    for (const entry of items) {
      const qty = Number(entry?.itemQuantity);
      const itemId = String(entry?.itemId);
      if (!Number.isInteger(qty) || qty < 1 || qty > 10 || !isId(itemId)) {
        throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
      }
      quantities.set(itemId, (quantities.get(itemId) ?? 0) + qty);
    }

    const paymentStatus =
      paymentMethod === PaymentMethod.STORE_PICKUP ? PaymentStatus.PAY_AT_STORE : PaymentStatus.AWAITING_DEPOSIT;

    // Stock is reserved and the order written in one transaction: if any
    // laptop is short, nothing is reserved. A clashing order code (rare)
    // retries the whole transaction with a new code.
    for (let attempt = 0; ; attempt++) {
      try {
        const order = await prisma.$transaction(async (tx) => {
          const lines: { itemId: string; itemQuantity: number; itemPrice: number }[] = [];
          for (const [itemId, qty] of quantities) {
            const { count } = await tx.laptop.updateMany({
              where: { id: itemId, laptopStatus: LaptopStatus.PROCESS, laptopLeftCount: { gte: qty } },
              data: { laptopLeftCount: { decrement: qty } },
            });
            if (!count) throw new OutOfStock();
            const laptop = await tx.laptop.findUniqueOrThrow({ where: { id: itemId }, select: { laptopPrice: true } });
            lines.push({ itemId, itemQuantity: qty, itemPrice: usdToKrw(laptop.laptopPrice) });
          }

          const subtotal = lines.reduce((sum, line) => sum + line.itemPrice * line.itemQuantity, 0);
          const delivery = deliveryFeeKrw(subtotal, pickup);

          return tx.order.create({
            data: {
              orderCode: generateOrderCode(),
              orderTotal: subtotal + delivery,
              orderDelivery: delivery,
              orderCurrency: ORDER_CURRENCY,
              orderStatus: OrderStatus.PAUSE,
              paymentMethod,
              paymentStatus,
              fulfillmentType,
              ...details,
              memberId: member._id,
              statusHistory: [historyEntry(OrderStatus.PAUSE, paymentStatus, "customer")] as unknown as Prisma.InputJsonValue,
              orderItems: { create: lines },
            },
          });
        });
        return order as unknown as Order;
      } catch (error) {
        if (isUniqueViolation(error) && attempt < 4) continue;
        if (!(error instanceof OutOfStock)) console.log("Error, model: createOrder", error);
        throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
      }
    }
  }

  public async getMyOrders(member: Member, inquiry: OrderInquiry): Promise<Order[]> {
    if (!isId(member?._id)) return [];
    const where: Prisma.OrderWhereInput = { memberId: member._id };
    if (inquiry.orderStatus !== undefined) {
      if (!Object.values(OrderStatus).includes(inquiry.orderStatus)) return [];
      where.orderStatus = inquiry.orderStatus;
    }
    const page = Math.max(1, Math.floor(Number(inquiry.page) || 1));
    const limit = Math.min(100, Math.max(1, Math.floor(Number(inquiry.limit) || 10)));

    const orders = await prisma.order.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: orderDetail,
    });
    return orders.map(toApiOrder);
  }

  public async getMyOrder(member: Member, orderIdRaw: string): Promise<Order> {
    const order =
      isId(member?._id) && isId(orderIdRaw)
        ? await prisma.order.findFirst({ where: { id: orderIdRaw, memberId: member._id }, include: orderDetail })
        : null;
    if (!order) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return toApiOrder(order);
  }

  /**
   * What a customer may do to their own order: cancel it before payment is
   * confirmed, or confirm receipt once it is being processed. Moving an
   * order to PROCESS (payment confirmed) is for the admin only.
   */
  public async updateOrder(member: Member, input: OrderUpdateInput): Promise<Order> {
    const memberId = member?._id;
    const orderId = input?.orderId;
    const nextStatus = input?.orderStatus;

    const existing =
      isId(memberId) && isId(orderId) ? await prisma.order.findFirst({ where: { id: orderId, memberId } }) : null;
    if (!existing) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    const changes: { orderStatus: OrderStatus; paymentStatus?: PaymentStatus } = { orderStatus: nextStatus };
    if (nextStatus === OrderStatus.DELETE) {
      if (existing.orderStatus !== OrderStatus.PAUSE) {
        throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
      }
      changes.paymentStatus = PaymentStatus.CANCELLED;
    } else if (nextStatus === OrderStatus.FINISH) {
      if (existing.orderStatus !== OrderStatus.PROCESS) {
        throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
      }
    } else {
      throw new Errors(HttpCode.FORBIDDEN, Message.UPDATE_FAILED);
    }

    const result = await this.moveOrder(existing, changes, "customer", nextStatus === OrderStatus.DELETE);

    if (nextStatus === OrderStatus.FINISH) await this.memberService.addUserPoint(member, 1);
    return result;
  }

  public async getOrdersForAdmin(inquiry: AdminOrderInquiry = {}): Promise<{
    orders: Order[];
    total: number;
    page: number;
    pages: number;
    counts: Record<string, number>;
  }> {
    const view = inquiry.view && ADMIN_ORDER_VIEWS[inquiry.view] ? inquiry.view : "all";
    const search = await adminOrderSearch(inquiry.q);
    const withSearch = (filter: Prisma.OrderWhereInput): Prisma.OrderWhereInput =>
      search ? { AND: [filter, search] } : filter;
    const where = withSearch(ADMIN_ORDER_VIEWS[view]);
    const page = Math.max(1, Math.floor(Number(inquiry.page) || 1));

    const [orders, total, countRows] = await Promise.all([
      this.adminOrders(where, (page - 1) * ADMIN_PAGE_SIZE, ADMIN_PAGE_SIZE),
      prisma.order.count({ where }),
      Promise.all(
        Object.entries(ADMIN_ORDER_VIEWS).map(
          async ([name, filter]) => [name, await prisma.order.count({ where: withSearch(filter) })] as const,
        ),
      ),
    ]);
    return {
      orders,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
      counts: Object.fromEntries(countRows),
    };
  }

  public async getOrderForAdmin(orderIdRaw: string): Promise<Order> {
    if (!isId(orderIdRaw)) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    const [order] = await this.adminOrders({ id: orderIdRaw }, 0, 1);
    if (!order) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return order;
  }

  /** Admin user page: a member's latest orders. */
  public async getOrdersOfMember(memberIdRaw: string): Promise<Order[]> {
    if (!isId(memberIdRaw)) return [];
    return this.adminOrders({ memberId: memberIdRaw }, 0, 50);
  }

  public async getAllOrdersForAdmin(): Promise<Order[]> {
    return this.adminOrders({}, 0, 500);
  }

  private async adminOrders(where: Prisma.OrderWhereInput, skip: number, take: number): Promise<Order[]> {
    const orders = await prisma.order.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take,
      // The member's password hash is never loaded (see src/libs/prisma.ts).
      include: adminOrderDetail,
    });
    return orders.map(toApiOrder);
  }

  public async updateOrderByAdmin(input: AdminOrderUpdateInput): Promise<Order> {
    const existing = isId(input?.orderId) ? await prisma.order.findUnique({ where: { id: input.orderId } }) : null;
    if (!existing) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    const orderStatus =
      input.orderStatus && Object.values(OrderStatus).includes(input.orderStatus) ? input.orderStatus : undefined;
    const paymentStatus =
      input.paymentStatus && Object.values(PaymentStatus).includes(input.paymentStatus)
        ? input.paymentStatus
        : undefined;

    // A cancelled order is final: its stock has already been put back.
    if (existing.orderStatus === OrderStatus.DELETE) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
    }

    const changes: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus } = {};
    if (orderStatus) changes.orderStatus = orderStatus;
    if (paymentStatus) changes.paymentStatus = paymentStatus;

    const cancelling = orderStatus === OrderStatus.DELETE || paymentStatus === PaymentStatus.CANCELLED;
    if (cancelling) {
      changes.orderStatus = OrderStatus.DELETE;
      changes.paymentStatus = PaymentStatus.CANCELLED;
    } else if (
      paymentStatus === PaymentStatus.PAID &&
      existing.orderStatus === OrderStatus.PAUSE &&
      !orderStatus
    ) {
      // Deposit confirmed (입금 확인): start preparing the order.
      changes.orderStatus = OrderStatus.PROCESS;
    }

    const result = await this.moveOrder(existing, changes, "admin", cancelling);

    if (result.orderStatus === OrderStatus.FINISH && existing.orderStatus !== OrderStatus.FINISH) {
      await this.memberService.addUserPoint({ _id: existing.memberId }, 1);
    }
    return result;
  }

  /**
   * Applies a status change in one transaction: only if the order is still in
   * the state that was checked, with a statusHistory entry, and (when
   * cancelling) with the order's stock put back.
   */
  private async moveOrder(
    existing: { id: string; orderStatus: string; paymentStatus: string },
    changes: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus },
    actor: OrderStatusEvent["actor"],
    restoreStock: boolean,
  ): Promise<Order> {
    try {
      return await prisma.$transaction(async (tx) => {
        const { count } = await tx.order.updateMany({
          where: { id: existing.id, orderStatus: existing.orderStatus as OrderStatus },
          data: changes,
        });
        if (!count) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);

        // The row is locked by the update above until this transaction ends.
        const order = await tx.order.findUniqueOrThrow({ where: { id: existing.id } });
        const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
        const updated = await tx.order.update({
          where: { id: existing.id },
          data: {
            statusHistory: [
              ...history,
              historyEntry(order.orderStatus as OrderStatus, order.paymentStatus as PaymentStatus, actor),
            ] as unknown as Prisma.InputJsonValue,
          },
        });

        if (restoreStock) await this.restoreOrderStock(tx, existing.id);
        return updated as unknown as Order;
      });
    } catch (error) {
      if (error instanceof Errors) throw error;
      console.log("Error, model: moveOrder", error);
      throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
    }
  }

  private async restoreOrderStock(tx: Tx, orderId: string): Promise<void> {
    const orderItems = await tx.orderItem.findMany({ where: { orderId } });
    for (const line of orderItems) {
      await tx.laptop.update({
        where: { id: line.itemId },
        data: { laptopLeftCount: { increment: line.itemQuantity } },
      });
    }
  }
}

export default OrderService;
