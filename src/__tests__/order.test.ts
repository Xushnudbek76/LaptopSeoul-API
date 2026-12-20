import OrderService from "../models/Order.service";
import { FulfillmentType, OrderStatus, PaymentMethod, PaymentStatus } from "../libs/enums/order.enum";
import { asMember, makeLaptop, makeMember, prisma, resetDb } from "../../test/db";

beforeAll(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
});

const stockOf = async (id: string) => (await prisma.laptop.findUniqueOrThrow({ where: { id } })).laptopLeftCount;

describe("OrderService", () => {
  const orderService = new OrderService();
  let member: ReturnType<typeof asMember>;
  let memberId: string;

  beforeEach(async () => {
    await resetDb();
    const row = await makeMember({ memberNick: "seoulbuyer", memberPhone: "010-1234-5678" });
    member = asMember(row);
    memberId = row.id;
  });

  it("creates a store pickup order with zero delivery and PAY_AT_STORE status", async () => {
    const laptop = await makeLaptop({ laptopPrice: 1350 }); // USD in the catalogue -> ₩1,890,000

    const order = await orderService.createOrder(member, {
      items: [{ itemId: laptop.id, itemQuantity: 1, itemPrice: 1 }], // price ignored in favor of DB price
      paymentMethod: PaymentMethod.STORE_PICKUP,
      fulfillmentType: FulfillmentType.PICKUP,
      pickupBranch: "yongsan",
      pickupSchedule: "Tomorrow · 14:00 – 18:00",
    });

    expect(order.orderCode).toMatch(/^LS-\d{6}-\d{4}$/);
    expect(order.orderTotal).toBe(1890000);
    expect(order.orderDelivery).toBe(0);
    expect(order.orderCurrency).toBe("KRW");
    expect(order.paymentStatus).toBe(PaymentStatus.PAY_AT_STORE);
    expect(order.orderStatus).toBe(OrderStatus.PAUSE);
    expect(order.customerName).toBe("seoulbuyer");
    expect(await stockOf(laptop.id)).toBe(4);

    const lines = await prisma.orderItem.findMany({ where: { orderId: order._id } });
    expect(lines).toMatchObject([{ itemId: laptop.id, itemQuantity: 1, itemPrice: 1890000 }]);
  });

  it("rejects an order when stock is short, without reserving any of it", async () => {
    const plenty = await makeLaptop({ laptopLeftCount: 5 });
    const short = await makeLaptop({ laptopLeftCount: 1 });

    await expect(
      orderService.createOrder(member, {
        items: [
          { itemId: plenty.id, itemQuantity: 2, itemPrice: 1 },
          { itemId: short.id, itemQuantity: 2, itemPrice: 1 },
        ],
        shippingAddress: "서울",
      }),
    ).rejects.toMatchObject({ code: 400 });
    expect(await stockOf(plenty.id)).toBe(5);
    expect(await stockOf(short.id)).toBe(1);
    expect(await prisma.order.count()).toBe(0);
  });

  it("restores stock when a pending order is cancelled", async () => {
    const laptop = await makeLaptop({ laptopLeftCount: 5 });
    const order = await orderService.createOrder(member, {
      items: [{ itemId: laptop.id, itemQuantity: 2, itemPrice: 1 }],
      shippingAddress: "서울",
    });
    expect(await stockOf(laptop.id)).toBe(3);

    const updated = await orderService.updateOrder(member, { orderId: order._id, orderStatus: OrderStatus.DELETE });

    expect(await stockOf(laptop.id)).toBe(5);
    expect(updated.orderStatus).toBe(OrderStatus.DELETE);
    expect(updated.paymentStatus).toBe(PaymentStatus.CANCELLED);
    expect(updated.statusHistory).toHaveLength(2);
    await expect(
      orderService.updateOrder(member, { orderId: order._id, orderStatus: OrderStatus.DELETE }),
    ).rejects.toMatchObject({ code: 400 });
  });

  it("charges delivery below the free-delivery threshold and keeps the depositor name", async () => {
    const laptop = await makeLaptop({ laptopPrice: 300 }); // ₩420,000

    const order = await orderService.createOrder(member, {
      items: [{ itemId: laptop.id, itemQuantity: 1, itemPrice: 1 }],
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      shippingAddress: "서울 용산구 한강대로 1",
      depositorName: "김서울",
    });

    expect(order.orderTotal).toBe(425000);
    expect(order.orderDelivery).toBe(5000);
    expect(order.depositorName).toBe("김서울");
    expect(order.paymentStatus).toBe(PaymentStatus.AWAITING_DEPOSIT);
  });

  it("rejects a pickup order for an unknown branch without touching stock", async () => {
    const laptop = await makeLaptop({ laptopLeftCount: 5 });
    await expect(
      orderService.createOrder(member, {
        items: [{ itemId: laptop.id, itemQuantity: 1, itemPrice: 1 }],
        paymentMethod: PaymentMethod.STORE_PICKUP,
        pickupBranch: "busan",
      }),
    ).rejects.toThrow();
    expect(await stockOf(laptop.id)).toBe(5);
  });

  it("does not let a customer mark their own order as paid, or touch someone else's", async () => {
    const laptop = await makeLaptop();
    const order = await orderService.createOrder(member, {
      items: [{ itemId: laptop.id, itemQuantity: 1, itemPrice: 1 }],
      shippingAddress: "서울",
    });

    await expect(
      orderService.updateOrder(member, { orderId: order._id, orderStatus: OrderStatus.PROCESS }),
    ).rejects.toMatchObject({ code: 403 });

    const stranger = asMember(await makeMember());
    await expect(
      orderService.updateOrder(stranger, { orderId: order._id, orderStatus: OrderStatus.DELETE }),
    ).rejects.toMatchObject({ code: 404 });
    await expect(orderService.getMyOrder(stranger, order._id)).rejects.toMatchObject({ code: 404 });
  });

  it("moves an order to PROCESS when the admin confirms the deposit, and gives a point when it finishes", async () => {
    const laptop = await makeLaptop();
    const order = await orderService.createOrder(member, {
      items: [{ itemId: laptop.id, itemQuantity: 1, itemPrice: 1 }],
      shippingAddress: "서울",
    });

    const paid = await orderService.updateOrderByAdmin({ orderId: order._id, paymentStatus: PaymentStatus.PAID });
    expect(paid.paymentStatus).toBe(PaymentStatus.PAID);
    expect(paid.orderStatus).toBe(OrderStatus.PROCESS);
    expect((paid.statusHistory ?? []).at(-1)).toMatchObject({
      orderStatus: OrderStatus.PROCESS,
      paymentStatus: PaymentStatus.PAID,
      actor: "admin",
    });

    await orderService.updateOrder(member, { orderId: order._id, orderStatus: OrderStatus.FINISH });
    expect((await prisma.member.findUniqueOrThrow({ where: { id: memberId } })).memberPoints).toBe(1);
  });

  it("returns the customer's orders with their lines and laptops", async () => {
    const a = await makeLaptop();
    const b = await makeLaptop();
    const order = await orderService.createOrder(member, {
      items: [
        { itemId: a.id, itemQuantity: 1, itemPrice: 1 },
        { itemId: b.id, itemQuantity: 2, itemPrice: 1 },
        { itemId: a.id, itemQuantity: 1, itemPrice: 1 },
      ],
      shippingAddress: "서울",
    });

    const [listed] = await orderService.getMyOrders(member, { page: 1, limit: 10, orderStatus: OrderStatus.PAUSE });
    expect(listed._id).toBe(order._id);
    expect(listed.orderItems).toHaveLength(2);
    expect(listed.itemData!.map((l: { _id: string }) => l._id).sort()).toEqual([a.id, b.id].sort());
    expect(listed.orderItems.find((line) => line.itemId === a.id)!.itemQuantity).toBe(2);

    expect(await orderService.getMyOrders(member, { page: 1, limit: 10, orderStatus: OrderStatus.FINISH })).toEqual([]);
    expect((await orderService.getMyOrder(member, order._id)).orderCode).toBe(order.orderCode);
  });
});
