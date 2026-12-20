import { prisma } from "@/libs/prisma";
import { ViewInput } from "../libs/types/view";

class ViewService {
  /**
   * Records that a member looked at something. Returns true only the first
   * time, so a laptop's view count goes up once per member.
   */
  public async recordView(input: ViewInput): Promise<boolean> {
    const result = await prisma.view.createMany({
      data: [{ memberId: input.memberId, viewRefId: input.viewRefId, viewGroup: input.viewGroup }],
      skipDuplicates: true,
    });
    return result.count === 1;
  }
}

export default ViewService;
