import ItemService from "../models/Item.service";
import { LaptopStatus } from "../libs/enums/item.enum";
import Errors from "../libs/Errors";
import { makeLaptop, makeMember, resetDb } from "../../test/db";

beforeAll(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
});

const inquiry = (extra: Record<string, unknown> = {}) =>
  ({ order: "createdAt", page: 1, limit: 10, search: "", ...extra }) as never;

describe("ItemService", () => {
  const itemService = new ItemService();
  beforeEach(resetDb);

  describe("getItems", () => {
    it("lists laptops on sale with their _id, and nothing else", async () => {
      await makeLaptop({ laptopName: "MacBook Pro" });
      await makeLaptop({ laptopStatus: LaptopStatus.PAUSE });
      await makeLaptop({ laptopStatus: LaptopStatus.DELETE });

      const result = await itemService.getItems(inquiry());
      expect(result).toHaveLength(1);
      expect(result[0].laptopName).toBe("MacBook Pro");
      expect((result[0] as unknown as { _id: string })._id).toMatch(/^[a-f\d]{24}$/);
    });

    it("returns an empty list when nothing matches", async () => {
      expect(await itemService.getItems(inquiry())).toEqual([]);
    });

    it("filters by brand, RAM, storage, price, stock and name", async () => {
      await makeLaptop({ laptopName: "MacBook Air", laptopRam: 16, laptopStorage: 512, laptopPrice: 1000 });
      await makeLaptop({ laptopBrand: "DELL", laptopName: "XPS 13", laptopRam: 32, laptopStorage: 1000, laptopPrice: 2000 });
      await makeLaptop({ laptopBrand: "DELL", laptopName: "XPS Sold out", laptopLeftCount: 0, laptopRam: 8 });

      const names = async (extra: Record<string, unknown>) =>
        (await itemService.getItems(inquiry(extra))).map((l) => l.laptopName).sort();

      expect(await names({ laptopBrand: "DELL" })).toEqual(["XPS 13", "XPS Sold out"]);
      expect(await names({ laptopRam: 16, laptopStorage: 512 })).toEqual(["MacBook Air"]);
      expect(await names({ minPrice: 1500 })).toEqual(["XPS 13"]);
      expect(await names({ laptopBrand: "DELL", inStock: true })).toEqual(["XPS 13"]);
      expect(await names({ search: "xps 1" })).toEqual(["XPS 13"]);
      expect(await names({ search: "a.*(" })).toEqual([]);
      expect(await names({ laptopBrand: "NOKIA" })).toEqual([]);
    });

    it("sorts by price and views, and pages", async () => {
      await makeLaptop({ laptopName: "cheap", laptopPrice: 500, laptopViews: 9 });
      await makeLaptop({ laptopName: "dear", laptopPrice: 3000, laptopViews: 1 });
      await makeLaptop({ laptopName: "mid", laptopPrice: 1500, laptopViews: 5 });

      const names = async (extra: Record<string, unknown>) =>
        (await itemService.getItems(inquiry(extra))).map((l) => l.laptopName);

      expect(await names({ order: "laptopPrice" })).toEqual(["cheap", "mid", "dear"]);
      expect(await names({ order: "laptopPriceDesc" })).toEqual(["dear", "mid", "cheap"]);
      expect(await names({ order: "laptopViews" })).toEqual(["cheap", "mid", "dear"]);
      expect(await names({ order: "laptopPrice", page: 2, limit: 2 })).toEqual(["dear"]);
    });
  });

  describe("getItem", () => {
    it("counts one view per logged-in member", async () => {
      const laptop = await makeLaptop({ laptopViews: 10 });
      const member = await makeMember();

      expect((await itemService.getItem(member.id, laptop.id)).laptopViews).toBe(11);
      expect((await itemService.getItem(member.id, laptop.id)).laptopViews).toBe(11);
      expect((await itemService.getItem(null, laptop.id)).laptopViews).toBe(11);
    });

    it("answers 404 for a hidden, missing or malformed id", async () => {
      const hidden = await makeLaptop({ laptopStatus: LaptopStatus.PAUSE });
      await expect(itemService.getItem(null, hidden.id)).rejects.toMatchObject({ code: 404 });
      await expect(itemService.getItem(null, "64f1a2b3c4d5e6f7a8b9c0d1")).rejects.toMatchObject({ code: 404 });
      await expect(itemService.getItem(null, "nope")).rejects.toMatchObject({ code: 404 });
    });
  });

  describe("createNewItem", () => {
    const input = {
      laptopName: "MacBook Pro",
      laptopBrand: "APPLE",
      laptopCategory: "BUSINESS",
      laptopPrice: 2000,
      laptopRam: 16,
      laptopStorage: 512,
      laptopCondition: "NEW",
      laptopCpu: "M3",
      laptopDisplaySize: 14,
      laptopLeftCount: 5,
      laptopDesc: "Great laptop",
      laptopImages: [],
    } as never;

    it("creates and returns a new laptop", async () => {
      const result = await itemService.createNewItem(input);
      expect(result.laptopName).toBe("MacBook Pro");
      expect(result.laptopPrice).toBe(2000);
      expect(result.laptopStatus).toBe(LaptopStatus.PAUSE);
    });

    it("throws for a duplicate or an incomplete laptop", async () => {
      await itemService.createNewItem(input);
      await expect(itemService.createNewItem(input)).rejects.toThrow(Errors);
      await expect(itemService.createNewItem({} as never)).rejects.toThrow(Errors);
    });
  });

  describe("getAllProducts", () => {
    it("lists every laptop except deleted ones, unless asked for", async () => {
      await makeLaptop();
      await makeLaptop({ laptopStatus: LaptopStatus.PAUSE });
      await makeLaptop({ laptopStatus: LaptopStatus.DELETE });

      expect(await itemService.getAllProducts()).toHaveLength(2);
      expect(await itemService.getAllProducts(LaptopStatus.DELETE)).toHaveLength(1);
      expect(await itemService.countByStatus()).toEqual({ PROCESS: 1, PAUSE: 1, DELETE: 1 });
    });
  });
});
