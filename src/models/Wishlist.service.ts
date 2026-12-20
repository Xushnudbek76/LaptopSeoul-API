import Errors, { HttpCode, Message } from "@/libs/Errors";
import { LaptopStatus } from "@/libs/enums/item.enum";
import { Member } from "@/libs/types/members";
import { isId, prisma } from "@/libs/prisma";

class WishlistService {
  /** The member's saved laptops that are still on sale, most recently saved first. */
  public async getMyWishlist(member: Member) {
    if (!isId(member?._id)) return [];
    const rows = await prisma.wishlist.findMany({
      where: { memberId: member._id, laptop: { laptopStatus: LaptopStatus.PROCESS } },
      orderBy: { createdAt: "desc" },
      include: { laptop: true },
    });
    return rows.map((row) => row.laptop);
  }

  public async toggleWishlist(member: Member, itemIdRaw: string) {
    const memberId = member?._id;
    if (!isId(memberId) || !isId(itemIdRaw)) throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
    const itemId = itemIdRaw;

    const removed = await prisma.wishlist.deleteMany({ where: { memberId, itemId } });
    let saved = false;
    if (!removed.count) {
      try {
        await prisma.wishlist.create({ data: { memberId, itemId } });
        saved = true;
      } catch {
        // The laptop doesn't exist (or a double click already saved it).
        throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
      }
    }

    const all = await prisma.wishlist.findMany({
      where: { memberId },
      orderBy: { createdAt: "desc" },
      select: { itemId: true },
    });
    return { saved, itemIds: all.map((entry) => entry.itemId) };
  }
}

export default WishlistService;
