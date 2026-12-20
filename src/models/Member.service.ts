import { MemberStatus, MemberType } from "@/libs/enums/member.enum";
import Errors, { HttpCode, Message } from "@/libs/Errors";
import { LoginInput, Member, MemberInput, MemberUpdateInput } from "@/libs/types/members";
import { contains, isId, isUniqueViolation, Prisma, prisma } from "@/libs/prisma";
import bcrypt from "bcryptjs";

const MEMBER_EDITABLE_FIELDS = [
  "memberNick",
  "memberPhone",
  "memberAddress",
  "memberDesc",
  "memberImage",
] as const;

const ADMIN_USERS_PAGE_SIZE = 30;

/** The digits of a search, when there are enough of them to look for a phone number. */
export function phoneDigits(q: string): string | null {
  const digits = q.replace(/\D/g, "");
  return digits.length >= 3 ? digits : null;
}

/**
 * Admin users search: nickname (case-insensitive), or phone digits typed with
 * or without dashes or spaces.
 */
export async function adminMemberSearch(raw?: string): Promise<Prisma.MemberWhereInput | null> {
  const q = String(raw ?? "").trim().slice(0, 40);
  if (!q) return null;
  const or: Prisma.MemberWhereInput[] = [{ memberNick: contains(q) }];
  const digits = phoneDigits(q);
  if (digits) {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM members
      WHERE regexp_replace("memberPhone", '\\D', '', 'g') LIKE '%' || ${digits} || '%'`;
    or.push({ id: { in: rows.map((row) => row.id) } });
  }
  return { OR: or };
}

const hashPassword = async (password: string) => bcrypt.hash(password, await bcrypt.genSalt());

class MemberService {
  /** SPA */
  public async getShop(): Promise<Member> {
    const result = await prisma.member.findFirst({ where: { memberType: MemberType.SHOP } });
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Member;
  }

  public async signup(input: MemberInput): Promise<Member> {
    try {
      const result = await prisma.member.create({
        data: {
          // Customers can only ever sign up as customers.
          memberType: MemberType.USER,
          memberNick: String(input.memberNick ?? "").trim(),
          memberPhone: String(input.memberPhone ?? "").trim(),
          memberAddress: typeof input.memberAddress === "string" ? input.memberAddress : "",
          memberDesc: typeof input.memberDesc === "string" ? input.memberDesc : "",
          memberImage: typeof input.memberImage === "string" ? input.memberImage : undefined,
          memberPassword: await hashPassword(String(input.memberPassword ?? "")),
        },
      });
      return { ...result, memberPassword: "" } as unknown as Member;
    } catch (error) {
      console.error("Error, model:signup:", error);
      throw new Errors(HttpCode.BAD_REQUEST, Message.USED_NICK_PHONE);
    }
  }

  public async login(input: MemberInput): Promise<Member> {
    const member = await prisma.member.findFirst({
      where: { memberNick: String(input.memberNick ?? ""), memberStatus: { not: MemberStatus.DELETE } },
      omit: { memberPassword: false },
    });

    if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);
    if (member.memberStatus === MemberStatus.BLOCK) {
      throw new Errors(HttpCode.FORBIDDEN, Message.BLOCKED_USER);
    }

    const isMatch = await bcrypt.compare(String(input.memberPassword ?? ""), member.memberPassword);
    if (!isMatch) throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);

    const { memberPassword, ...safe } = member;
    return safe as unknown as Member;
  }

  public async getMemberDetail(member: Member): Promise<Member> {
    const result = isId(member?._id)
      ? await prisma.member.findFirst({ where: { id: member._id, memberStatus: MemberStatus.ACTIVE } })
      : null;
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Member;
  }

  public async updateMember(member: Member, input: MemberUpdateInput): Promise<Member> {
    // Members may only edit their own profile fields: never their type,
    // status, points or password (those go through their own routes).
    const allowed: Record<string, string> = {};
    for (const key of MEMBER_EDITABLE_FIELDS) {
      const value = (input as unknown as Record<string, unknown>)[key];
      if (typeof value === "string") allowed[key] = value.trim();
    }
    if (allowed.memberNick === "" || allowed.memberPhone === "") {
      throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
    }
    if (!isId(member?._id)) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);
    try {
      return (await prisma.member.update({ where: { id: member._id }, data: allowed })) as unknown as Member;
    } catch (error) {
      if (isUniqueViolation(error)) throw new Errors(HttpCode.BAD_REQUEST, Message.USED_NICK_PHONE);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);
      }
      throw error;
    }
  }

  /** Change the logged-in member's password after checking the current one. */
  public async changePassword(member: Member, currentPassword: string, newPassword: string): Promise<void> {
    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      newPassword.length < 6 ||
      newPassword.length > 64 ||
      newPassword === currentPassword
    ) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.WEAK_PASSWORD);
    }
    const found = isId(member?._id)
      ? await prisma.member.findFirst({
          where: { id: member._id, memberStatus: { not: MemberStatus.DELETE } },
          omit: { memberPassword: false },
        })
      : null;
    if (!found) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    const isMatch = await bcrypt.compare(currentPassword, found.memberPassword);
    if (!isMatch) throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);

    await prisma.member.update({
      where: { id: found.id },
      data: { memberPassword: await hashPassword(newPassword) },
    });
  }

  public async getTopUsers(): Promise<Member[]> {
    const result = await prisma.member.findMany({
      where: { memberStatus: MemberStatus.ACTIVE, memberPoints: { gte: 1 } },
      orderBy: [{ memberPoints: "desc" }, { createdAt: "asc" }],
      take: 4,
      // Public endpoint: never send password hashes or private details.
      select: {
        id: true,
        _id: true,
        memberNick: true,
        memberImage: true,
        memberPoints: true,
        memberDesc: true,
        memberType: true,
      },
    });
    return result as unknown as Member[];
  }

  public async addUserPoint(member: Pick<Member, "_id">, point: number) {
    if (!isId(member?._id)) return;
    await prisma.member.updateMany({
      where: { id: member._id, memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE },
      data: { memberPoints: { increment: point } },
    });
  }

  /** SSR */
  /** processSignup: creates the one shop (admin) account. */
  public async processSignup(input: MemberInput): Promise<Member> {
    const exist = await prisma.member.findFirst({ where: { memberType: MemberType.SHOP } });
    if (exist) throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);

    try {
      const result = await prisma.member.create({
        data: {
          memberType: MemberType.SHOP,
          memberNick: String(input.memberNick ?? "").trim(),
          memberPhone: String(input.memberPhone ?? "").trim(),
          memberAddress: typeof input.memberAddress === "string" ? input.memberAddress : "",
          memberDesc: typeof input.memberDesc === "string" ? input.memberDesc : "",
          memberImage: input.memberImage,
          memberPassword: await hashPassword(String(input.memberPassword ?? "")),
        },
      });
      return { ...result, memberPassword: "" } as unknown as Member;
    } catch (error) {
      console.log(error);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  /** processLogin: only shop (admin) accounts can sign in to the admin. */
  public async processLogin(input: LoginInput): Promise<Member> {
    const member = await prisma.member.findFirst({
      where: {
        memberNick: String(input.memberNick ?? ""),
        memberType: MemberType.SHOP,
        memberStatus: { not: MemberStatus.DELETE },
      },
      select: { id: true, memberNick: true, memberType: true, memberPassword: true },
    });
    if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);

    const isMatch = await bcrypt.compare(String(input.memberPassword ?? ""), member.memberPassword);
    if (!isMatch) throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);

    // Kept in the admin session.
    return {
      _id: member.id,
      memberNick: member.memberNick,
      memberType: member.memberType,
      memberPassword: "",
    } as unknown as Member;
  }

  public async getUsers(): Promise<Member[]> {
    return (await prisma.member.findMany({ where: { memberType: MemberType.USER } })) as unknown as Member[];
  }

  /** Admin users list: search, status tab, 30 per page, with order count and spend. */
  public async getUsersForAdmin(inquiry: { q?: string; status?: string; page?: number } = {}) {
    const status = Object.values(MemberStatus).includes(inquiry.status as MemberStatus)
      ? (inquiry.status as MemberStatus)
      : undefined;
    const base: Prisma.MemberWhereInput = (await adminMemberSearch(inquiry.q)) ?? {};
    const where: Prisma.MemberWhereInput = status ? { AND: [base, { memberStatus: status }] } : base;
    const page = Math.max(1, Math.floor(Number(inquiry.page) || 1));

    const [members, total, countRows] = await Promise.all([
      prisma.member.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * ADMIN_USERS_PAGE_SIZE,
        take: ADMIN_USERS_PAGE_SIZE,
      }),
      prisma.member.count({ where }),
      prisma.member.groupBy({ by: ["memberStatus"], where: base, _count: { _all: true } }),
    ]);

    // Order count and spend per member, split by currency (old orders were in USD).
    const statRows = members.length
      ? await prisma.order.groupBy({
          by: ["memberId", "orderCurrency"],
          where: { memberId: { in: members.map((m) => m.id) }, orderStatus: { not: "DELETE" } },
          _count: { _all: true },
          _sum: { orderTotal: true },
        })
      : [];
    const stats = new Map<string, { count: number; spentKrw: number; spentUsd: number }>();
    for (const row of statRows) {
      const entry = stats.get(row.memberId) ?? { count: 0, spentKrw: 0, spentUsd: 0 };
      entry.count += row._count._all;
      if (row.orderCurrency === "KRW") entry.spentKrw += row._sum.orderTotal ?? 0;
      else entry.spentUsd += row._sum.orderTotal ?? 0;
      stats.set(row.memberId, entry);
    }
    const users = members.map((member) => ({ ...member, orderStats: stats.get(member.id) }));

    const counts: Record<string, number> = Object.fromEntries(
      countRows.map((row) => [row.memberStatus, row._count._all]),
    );
    counts.ALL = Object.values(counts).reduce((sum, n) => sum + n, 0);
    return {
      users,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / ADMIN_USERS_PAGE_SIZE)),
      counts,
      status: status ?? "",
    };
  }

  public async getUserForAdmin(id: string): Promise<Member> {
    const result = isId(id) ? await prisma.member.findUnique({ where: { id } }) : null;
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Member;
  }

  /**
   * Admin: change a customer's status. Only memberStatus can change here, an
   * admin can't change their own account, and shop (admin) accounts can't be blocked.
   */
  public async updateChosenUser(input: { _id?: unknown; memberStatus?: unknown }, adminId?: unknown): Promise<Member> {
    const id = input?._id;
    if (!isId(id)) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    if (!Object.values(MemberStatus).includes(input.memberStatus as MemberStatus)) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
    }
    if (adminId && String(adminId) === id) {
      throw new Errors(HttpCode.FORBIDDEN, Message.NOT_ALLOWED);
    }

    const { count } = await prisma.member.updateMany({
      where: { id, memberType: { not: MemberType.SHOP } },
      data: { memberStatus: input.memberStatus as MemberStatus },
    });
    if (!count) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return (await prisma.member.findUnique({ where: { id } })) as unknown as Member;
  }

  /** True while the account may use the shop (not blocked or deleted). */
  public async isActive(memberId: unknown): Promise<boolean> {
    if (!isId(memberId)) return false;
    const found = await prisma.member.findUnique({ where: { id: memberId }, select: { memberStatus: true } });
    return found?.memberStatus === MemberStatus.ACTIVE;
  }
}

export default MemberService;
