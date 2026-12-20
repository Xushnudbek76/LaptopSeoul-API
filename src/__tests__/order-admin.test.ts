import OrderService, { ADMIN_ORDER_VIEWS, adminOrderSearch } from "../models/Order.service";
import { OrderStatus, PaymentStatus } from "../libs/enums/order.enum";
import { HttpCode } from "../libs/Errors";
import { makeLaptop, makeMember, prisma, resetDb } from "../../test/db";

async function makeOrder(memberId: string, itemId: string, data: Record<string, unknown> = {}) {
  return prisma.order.create({
    data: {
      memberId,
      orderTotal: 1405000,
      orderDelivery: 5000,
      orderCurrency: "KRW",
      orderItems: { create: [{ itemId, itemQuantity: 1, itemPrice: 1400000 }] },
      ...data,
    },
  });
}

describe("OrderService admin", () => {
  const service = new OrderService();
  let memberId: string;
  let itemId: string;

  beforeEach(async () => {
    await resetDb();
    memberId = (await makeMember({ memberNick: "kim" })).id;
    itemId = (await makeLaptop()).id;
  });

  describe("adminOrderSearch", () => {
    const find = async (q: string) =>
      (await prisma.order.findMany({ where: (await adminOrderSearch(q)) ?? {} })).map((o) => o.orderCode);

    it("returns no filter for an empty query", async () => {
      expect(await adminOrderSearch("  ")).toBeNull();
    });

    it("matches a phone number typed with or without dashes", async () => {
      await makeOrder(memberId, itemId, { orderCode: "LS-261217-0001", customerPhone: "010-1234-5678" });
      await makeOrder(memberId, itemId, { orderCode: "LS-261217-0002", customerPhone: "010-9999-0000" });
      expect(await find("01012345678")).toEqual(["LS-261217-0001"]);
      expect(await find("010-1234")).toEqual(["LS-261217-0001"]);
    });

    it("matches order codes and names case-insensitively, with regex characters taken literally", async () => {
      await makeOrder(memberId, itemId, { orderCode: "LS-261217-3185", customerName: "Kim Seoul" });
      expect(await find("ls-261217")).toEqual(["LS-261217-3185"]);
      expect(await find("kim seo")).toEqual(["LS-261217-3185"]);
      expect(await find("a.*(")).toEqual([]);
    });
  });

  describe("listing", () => {
    it("filters by tab and search, pages 50 at a time, and counts every tab", async () => {
      for (let i = 0; i < 55; i++) await makeOrder(memberId, itemId, { customerPhone: "010-1234-0000" });
      await makeOrder(memberId, itemId, { customerPhone: "010-1234-0000", orderStatus: OrderStatus.PROCESS, paymentStatus: PaymentStatus.PAID });
      await makeOrder(memberId, itemId, { customerPhone: "010-7777-0000" });

      const result = await service.getOrdersForAdmin({ view: "awaiting", q: "010-1234", page: 2 });
      expect(result.total).toBe(55);
      expect(result.pages).toBe(2);
      expect(result.orders).toHaveLength(5);
      expect(Object.keys(result.counts)).toEqual(Object.keys(ADMIN_ORDER_VIEWS));
      expect(result.counts).toMatchObject({ all: 56, awaiting: 55, preparing: 1, cancelled: 0 });
    });

    it("falls back to all orders for an unknown tab and page", async () => {
      await makeOrder(memberId, itemId, { orderStatus: OrderStatus.FINISH });
      const result = await service.getOrdersForAdmin({ view: "nope", page: -4 });
      expect(result).toMatchObject({ total: 1, page: 1 });
    });

    it("attaches lines, laptops and the member, never the member's password", async () => {
      await makeOrder(memberId, itemId);
      const [order] = (await service.getOrdersForAdmin()).orders;
      expect(order.orderItems).toHaveLength(1);
      expect(order.itemData![0]._id).toBe(itemId);
      expect(order.memberData).toMatchObject({ _id: memberId, memberNick: "kim" });
      expect(order.memberData).not.toHaveProperty("memberPassword");
    });

    it("returns 404 for a malformed or missing order id", async () => {
      await expect(service.getOrderForAdmin("abc")).rejects.toMatchObject({ code: HttpCode.NOT_FOUND });
      await expect(service.getOrderForAdmin("64f1a2b3c4d5e6f7a8b9c0d3")).rejects.toMatchObject({
        code: HttpCode.NOT_FOUND,
      });
    });
  });

  it("refuses to change a cancelled order", async () => {
    const order = await makeOrder(memberId, itemId, {
      orderStatus: OrderStatus.DELETE,
      paymentStatus: PaymentStatus.CANCELLED,
    });
    await expect(
      service.updateOrderByAdmin({ orderId: order.id, paymentStatus: PaymentStatus.PAID }),
    ).rejects.toMatchObject({ code: HttpCode.BAD_REQUEST });
  });
});
