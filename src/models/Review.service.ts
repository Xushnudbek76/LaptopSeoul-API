import { OrderStatus } from "@/libs/enums/order.enum";
import Errors, { HttpCode, Message } from "@/libs/Errors";
import { Member } from "@/libs/types/members";
import { isId, prisma } from "@/libs/prisma";

export interface ReviewInput {
  itemId: string;
  rating: number;
  comment: string;
}

/** What other shoppers may see about a reviewer. */
const publicMember = {
  id: true,
  _id: true,
  memberNick: true,
  memberImage: true,
  memberType: true,
  memberDesc: true,
  memberPoints: true,
} as const;

class ReviewService {
  /** Admin user page: the member's reviews with the laptop name, newest first. */
  public async getMemberReviews(memberIdRaw: string) {
    if (!isId(memberIdRaw)) return [];
    return prisma.review.findMany({
      where: { memberId: memberIdRaw },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        _id: true,
        rating: true,
        comment: true,
        verifiedPurchase: true,
        createdAt: true,
        laptop: { select: { id: true, _id: true, laptopName: true } },
      },
    });
  }

  public async getItemReviews(itemIdRaw: string) {
    const rows = isId(itemIdRaw)
      ? await prisma.review.findMany({
          where: { itemId: itemIdRaw },
          orderBy: { updatedAt: "desc" },
          include: { member: { select: publicMember } },
        })
      : [];
    const reviews = rows.map(({ member, ...review }) => ({ ...review, memberData: member }));

    const totalReviews = reviews.length;
    const averageRating =
      totalReviews > 0
        ? Number((reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / totalReviews).toFixed(1))
        : 0;

    return { reviews, totalReviews, averageRating };
  }

  public async upsertReview(member: Member, input: ReviewInput) {
    const memberId = member?._id;
    const itemId = input?.itemId;
    const rating = Math.min(5, Math.max(1, Math.round(Number(input?.rating) || 5)));
    const comment = String(input?.comment ?? "").trim().slice(0, 1000);

    if (!comment || !isId(memberId) || !isId(itemId)) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }

    const verifiedPurchase = await this.checkVerifiedPurchase(memberId, itemId);

    try {
      return await prisma.review.upsert({
        where: { itemId_memberId: { itemId, memberId } },
        update: { rating, comment, verifiedPurchase },
        create: { itemId, memberId, rating, comment, verifiedPurchase },
      });
    } catch (error) {
      // P2003: the laptop (or member) doesn't exist.
      console.log("Error, model: upsertReview", error);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  /** True once the member has a paid (being prepared or completed) order with this laptop. */
  private async checkVerifiedPurchase(memberId: string, itemId: string): Promise<boolean> {
    const line = await prisma.orderItem.findFirst({
      where: {
        itemId,
        order: { memberId, orderStatus: { in: [OrderStatus.PROCESS, OrderStatus.FINISH] } },
      },
      select: { id: true },
    });
    return Boolean(line);
  }
}

export default ReviewService;
