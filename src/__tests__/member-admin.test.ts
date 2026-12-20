import MemberService, { adminMemberSearch } from "../models/Member.service";
import { MemberStatus, MemberType } from "../libs/enums/member.enum";
import { HttpCode } from "../libs/Errors";
import { makeLaptop, makeMember, prisma, resetDb } from "../../test/db";

describe("MemberService admin user management", () => {
  const service = new MemberService();
  beforeEach(resetDb);

  it("finds members by nickname or by phone digits typed with or without dashes", async () => {
    const dashed = await makeMember({ memberNick: "lsTest(1", memberPhone: "010-9217-1217" });
    const spaced = await makeMember({ memberNick: "other", memberPhone: "010 5555 1217" });
    await makeMember({ memberNick: "nobody", memberPhone: "010-1111-2222" });

    const find = async (q: string) =>
      (await prisma.member.findMany({ where: (await adminMemberSearch(q)) ?? {} })).map((m) => m.id).sort();

    expect(await find("01092171217")).toEqual([dashed.id]);
    expect(await find("1217")).toEqual([dashed.id, spaced.id].sort());
    expect(await find("lstest(")).toEqual([dashed.id]);
    expect(await adminMemberSearch("  ")).toBeNull();
  });

  it("only changes memberStatus, and never for shop accounts", async () => {
    const admin = await makeMember({ memberType: MemberType.SHOP });
    const user = await makeMember({ memberPoints: 2 });

    await service.updateChosenUser(
      { _id: user.id, memberStatus: "BLOCK", memberType: "SHOP", memberPoints: 999 } as never,
      admin.id,
    );
    expect(await prisma.member.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
      memberStatus: "BLOCK",
      memberType: "USER",
      memberPoints: 2,
    });

    const otherShop = await makeMember({ memberType: MemberType.SHOP });
    await expect(service.updateChosenUser({ _id: otherShop.id, memberStatus: "BLOCK" }, admin.id)).rejects.toMatchObject({
      code: HttpCode.NOT_FOUND,
    });
  });

  it("stops an admin from changing their own account", async () => {
    const admin = await makeMember({ memberType: MemberType.SHOP });
    await expect(service.updateChosenUser({ _id: admin.id, memberStatus: "BLOCK" }, admin.id)).rejects.toMatchObject({
      code: HttpCode.FORBIDDEN,
    });
  });

  it("rejects unknown statuses and malformed ids", async () => {
    const user = await makeMember();
    await expect(service.updateChosenUser({ _id: user.id, memberStatus: "ADMIN" }, "x")).rejects.toMatchObject({
      code: HttpCode.BAD_REQUEST,
    });
    await expect(service.updateChosenUser({ _id: "x", memberStatus: "BLOCK" }, "y")).rejects.toMatchObject({
      code: HttpCode.NOT_FOUND,
    });
  });

  it("treats blocked, deleted and missing accounts as inactive", async () => {
    const active = await makeMember();
    const blocked = await makeMember({ memberStatus: MemberStatus.BLOCK });
    const deleted = await makeMember({ memberStatus: MemberStatus.DELETE });
    expect(await service.isActive(active.id)).toBe(true);
    expect(await service.isActive(blocked.id)).toBe(false);
    expect(await service.isActive(deleted.id)).toBe(false);
    expect(await service.isActive("64f1a2b3c4d5e6f7a8b9c0d1")).toBe(false);
    expect(await service.isActive("nope")).toBe(false);
  });

  it("only lets shop accounts sign in to the admin", async () => {
    await makeMember({ memberNick: "customer", password: "pw123456" });
    await makeMember({ memberNick: "shop", password: "pw123456", memberType: MemberType.SHOP });

    await expect(service.processLogin({ memberNick: "customer", memberPassword: "pw123456" })).rejects.toMatchObject({
      code: HttpCode.NOT_FOUND,
    });
    const admin = await service.processLogin({ memberNick: "shop", memberPassword: "pw123456" });
    expect(admin).toMatchObject({ memberNick: "shop", memberType: "SHOP", memberPassword: "" });
  });

  it("lists users 30 per page with status counts and order stats, never password hashes", async () => {
    for (let i = 0; i < 32; i++) await makeMember({ memberNick: `kim${i}` });
    const blocked = await makeMember({ memberNick: "kimBlocked", memberStatus: MemberStatus.BLOCK });
    const laptop = await makeLaptop();
    await prisma.order.create({
      data: {
        memberId: blocked.id,
        orderTotal: 1405000,
        orderDelivery: 5000,
        orderCurrency: "KRW",
        orderItems: { create: [{ itemId: laptop.id, itemQuantity: 1, itemPrice: 1400000 }] },
      },
    });

    const page2 = await service.getUsersForAdmin({ q: "kim", page: 2 });
    expect(page2).toMatchObject({ total: 33, page: 2, pages: 2 });
    expect(page2.users).toHaveLength(3);
    expect(page2.counts).toMatchObject({ ACTIVE: 32, BLOCK: 1, ALL: 33 });

    const onlyBlocked = await service.getUsersForAdmin({ q: "kim", status: "BLOCK" });
    expect(onlyBlocked.users).toHaveLength(1);
    expect(onlyBlocked.users[0].orderStats).toEqual({ count: 1, spentKrw: 1405000, spentUsd: 0 });
    for (const user of [...page2.users, ...onlyBlocked.users]) expect(user).not.toHaveProperty("memberPassword");
  });
});
