import { isLaptopStatus, MAX_LAPTOP_IMAGES } from "@/libs/utils/laptopInput";
import {
  LaptopBrand,
  LaptopCategory,
  LaptopCondition,
  LaptopStatus,
} from "@/libs/enums/item.enum";
import Errors, { HttpCode, Message } from "@/libs/Errors";
import { ItemInquiry, Laptop, LaptopInput, LaptopUpdateInput } from "@/libs/types/item";
import { contains, isId, isUniqueViolation, Prisma, prisma } from "@/libs/prisma";
import ViewService from "./View.service";
import { ViewGroup } from "@/libs/enums/view.enum";

const isOneOf = (value: unknown, values: object) => Object.values(values).includes(value);

/** Shop list sort options (`order` query parameter). Anything else sorts newest first. */
const ITEM_ORDERS: Record<string, Prisma.LaptopOrderByWithRelationInput> = {
  createdAt: { createdAt: "desc" },
  updatedAt: { updatedAt: "desc" },
  laptopViews: { laptopViews: "desc" },
  laptopPrice: { laptopPrice: "asc" },
  laptopPriceDesc: { laptopPrice: "desc" },
  laptopLeftCount: { laptopLeftCount: "desc" },
};

class ItemService {
  public viewService = new ViewService();

  public async getItems(inquiry: ItemInquiry): Promise<Laptop[]> {
    const where: Prisma.LaptopWhereInput = { laptopStatus: LaptopStatus.PROCESS };

    // An unknown brand, category or condition simply matches nothing.
    const enumFilters: [keyof ItemInquiry, object][] = [
      ["laptopBrand", LaptopBrand],
      ["laptopCategory", LaptopCategory],
      ["laptopCondition", LaptopCondition],
    ];
    for (const [key, values] of enumFilters) {
      const value = inquiry[key];
      if (value === undefined) continue;
      if (!isOneOf(value, values)) return [];
      (where as Record<string, unknown>)[key] = value;
    }

    if (inquiry.laptopRam !== undefined) where.laptopRam = Number(inquiry.laptopRam);
    if (inquiry.laptopStorage !== undefined) where.laptopStorage = Number(inquiry.laptopStorage);

    if (inquiry.minPrice !== undefined || inquiry.maxPrice !== undefined) {
      where.laptopPrice = {};
      if (inquiry.minPrice !== undefined) where.laptopPrice.gte = Number(inquiry.minPrice);
      if (inquiry.maxPrice !== undefined) where.laptopPrice.lte = Number(inquiry.maxPrice);
    }

    if (inquiry.inStock) where.laptopLeftCount = { gt: 0 };
    if (inquiry.search) where.laptopName = contains(inquiry.search);

    for (const value of [where.laptopRam, where.laptopStorage]) {
      if (value !== undefined && !Number.isFinite(value)) return [];
    }

    const page = Math.max(1, Math.floor(Number(inquiry.page) || 1));
    const limit = Math.min(100, Math.max(1, Math.floor(Number(inquiry.limit) || 8)));

    return prisma.laptop.findMany({
      where,
      orderBy: [ITEM_ORDERS[inquiry.order] ?? ITEM_ORDERS.createdAt, { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }) as Promise<Laptop[]>;
  }

  public async getItem(memberId: string | null, id: string): Promise<Laptop> {
    if (!isId(id)) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    const result = await prisma.laptop.findFirst({
      where: { id, laptopStatus: LaptopStatus.PROCESS },
    });
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    if (memberId) {
      const firstView = await this.viewService.recordView({
        memberId,
        viewRefId: id,
        viewGroup: ViewGroup.LAPTOP,
      });
      if (firstView) {
        return (await prisma.laptop.update({
          where: { id },
          data: { laptopViews: { increment: 1 } },
        })) as Laptop;
      }
    }

    return result as Laptop;
  }

  public async getAllProducts(status?: LaptopStatus): Promise<Laptop[]> {
    // Deleted laptops are only listed when asked for explicitly.
    const where: Prisma.LaptopWhereInput = isOneOf(status, LaptopStatus)
      ? { laptopStatus: status }
      : { laptopStatus: { not: LaptopStatus.DELETE } };
    return prisma.laptop.findMany({ where, orderBy: { createdAt: "desc" } }) as Promise<Laptop[]>;
  }

  public async countByStatus(): Promise<Record<string, number>> {
    const rows = await prisma.laptop.groupBy({ by: ["laptopStatus"], _count: { _all: true } });
    return Object.fromEntries(rows.map((row) => [row.laptopStatus, row._count._all]));
  }

  public async getItemForAdmin(id: string): Promise<Laptop & { _id: string }> {
    if (!isId(id)) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    const result = await prisma.laptop.findUnique({ where: { id } });
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as Laptop & { _id: string };
  }

  /**
   * Admin edit: replaces the laptop's details and photos.
   * `keepImages` must be photos the laptop already has (in the order to show them);
   * `newImages` are freshly uploaded paths appended after them. 1–5 photos in total.
   */
  public async updateItemDetails(
    id: string,
    input: Omit<LaptopInput, "laptopImages" | "laptopViews">,
    keepImages: string[],
    newImages: string[],
  ): Promise<Laptop> {
    const current = await this.getItemForAdmin(id);
    const owned = new Set(current.laptopImages ?? []);
    const kept = keepImages.filter((image, index) => owned.has(image) && keepImages.indexOf(image) === index);
    const laptopImages = [...kept, ...newImages];
    if (laptopImages.length < 1 || laptopImages.length > MAX_LAPTOP_IMAGES) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.IMAGE_COUNT);
    }
    try {
      return (await prisma.laptop.update({
        where: { id },
        data: { ...input, laptopImages },
      })) as Laptop;
    } catch (error) {
      if (isUniqueViolation(error)) throw new Errors(HttpCode.BAD_REQUEST, Message.DUPLICATE_LAPTOP);
      throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
    }
  }

  public async createNewItem(input: LaptopInput): Promise<Laptop> {
    try {
      return (await prisma.laptop.create({ data: input })) as Laptop;
    } catch (error) {
      console.log("Error, model:createNewItem:", error);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  public async updateChosenItem(id: string, input: LaptopUpdateInput): Promise<Laptop> {
    if (!isLaptopStatus(input.laptopStatus)) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
    }
    if (!isId(id)) throw new Errors(HttpCode.NOT_FOUND, Message.UPDATE_FAILED);
    const { count } = await prisma.laptop.updateMany({
      where: { id },
      data: { laptopStatus: input.laptopStatus },
    });
    if (!count) throw new Errors(HttpCode.NOT_FOUND, Message.UPDATE_FAILED);
    return (await prisma.laptop.findUnique({ where: { id } })) as Laptop;
  }
}

export default ItemService;
