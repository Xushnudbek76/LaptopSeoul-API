/** Helpers for tests that use the test database (see global-setup.ts). */
import bcrypt from "bcryptjs";
import { prisma } from "../src/libs/prisma";
import { MemberStatus, MemberType } from "../src/libs/enums/member.enum";
import { LaptopStatus } from "../src/libs/enums/item.enum";

/** Empties every table. Call it in beforeEach. */
export async function resetDb() {
  await prisma.$executeRawUnsafe(
    `TRUNCATE "order_items", "orders", "reviews", "wishlists", "views", "inquiries", "laptops", "members", "session" CASCADE`,
  );
}

let counter = 0;
const next = () => ++counter;

export async function makeMember(data: Partial<Parameters<typeof prisma.member.create>[0]["data"]> & { password?: string } = {}) {
  const n = next();
  const { password, ...rest } = data;
  return prisma.member.create({
    data: {
      memberType: MemberType.USER,
      memberStatus: MemberStatus.ACTIVE,
      memberNick: `member${n}`,
      memberPhone: `010-0000-${String(n).padStart(4, "0")}`,
      memberAddress: "서울 용산구 한강대로 1",
      memberPassword: await bcrypt.hash(password ?? "password1", 4),
      ...rest,
    },
  });
}

export async function makeLaptop(data: Partial<Parameters<typeof prisma.laptop.create>[0]["data"]> = {}) {
  const n = next();
  return prisma.laptop.create({
    data: {
      laptopStatus: LaptopStatus.PROCESS,
      laptopBrand: "APPLE",
      laptopCategory: "ULTRABOOK",
      laptopName: `Test Laptop ${n}`,
      laptopPrice: 1000,
      laptopLeftCount: 5,
      laptopRam: 16,
      laptopStorage: 512,
      laptopCpu: "M4",
      laptopDisplaySize: 13.6,
      laptopDesc: "Test",
      laptopImages: ["uploads/products/a.jpg"],
      ...data,
    },
  });
}

/** The Member shape the services get from the login token. */
export const asMember = (member: { id: string; memberNick: string; memberPhone: string; memberAddress: string }) =>
  ({ _id: member.id, memberNick: member.memberNick, memberPhone: member.memberPhone, memberAddress: member.memberAddress }) as never;

export { prisma };
