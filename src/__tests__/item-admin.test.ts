import ItemService from "../models/Item.service";
import { LaptopStatus } from "../libs/enums/item.enum";
import { HttpCode } from "../libs/Errors";
import { parseLaptopForm } from "../libs/utils/laptopInput";
import { makeLaptop, prisma, resetDb } from "../../test/db";

const form = {
  laptopName: " MacBook Air ",
  laptopBrand: "APPLE",
  laptopCategory: "ULTRABOOK",
  laptopCondition: "NEW",
  laptopStatus: "PROCESS",
  laptopPrice: "1000",
  laptopLeftCount: "7",
  laptopRam: "16",
  laptopStorage: "512",
  laptopCpu: "M3",
  laptopGpu: "",
  laptopDisplaySize: "13.6",
  laptopDesc: "Light",
};

describe("parseLaptopForm", () => {
  it("normalises a valid form", () => {
    expect(parseLaptopForm(form)).toMatchObject({
      laptopName: "MacBook Air",
      laptopPrice: 1000,
      laptopLeftCount: 7,
      laptopRam: 16,
      laptopStorage: 512,
      laptopStatus: LaptopStatus.PROCESS,
    });
  });

  it.each([
    ["an unknown brand", { laptopBrand: "NOKIA" }],
    ["a negative stock", { laptopLeftCount: "-1" }],
    ["a fractional stock", { laptopLeftCount: "1.5" }],
    ["a zero price", { laptopPrice: "0" }],
    ["an unsupported RAM size", { laptopRam: "12" }],
    ["a missing name", { laptopName: "  " }],
    ["an unknown status", { laptopStatus: "SOLD" }],
  ])("rejects %s", (_label, change) => {
    expect(() => parseLaptopForm({ ...form, ...change })).toThrow();
  });
});

describe("ItemService admin editing", () => {
  const service = new ItemService();
  beforeEach(resetDb);

  it("keeps only the laptop's own photos, in order, and appends new ones", async () => {
    const laptop = await makeLaptop({ laptopImages: ["uploads/products/a.jpg", "uploads/products/b.jpg"] });

    await service.updateItemDetails(
      laptop.id,
      parseLaptopForm(form),
      ["uploads/products/b.jpg", "uploads/products/evil.jpg", "uploads/products/b.jpg"],
      ["uploads/products/new.jpg"],
    );

    const saved = await prisma.laptop.findUniqueOrThrow({ where: { id: laptop.id } });
    expect(saved.laptopImages).toEqual(["uploads/products/b.jpg", "uploads/products/new.jpg"]);
    expect(saved.laptopLeftCount).toBe(7);
    expect(saved.laptopName).toBe("MacBook Air");
  });

  it("refuses to leave a laptop without photos", async () => {
    const laptop = await makeLaptop({ laptopImages: ["uploads/products/a.jpg"] });
    await expect(service.updateItemDetails(laptop.id, parseLaptopForm(form), [], [])).rejects.toMatchObject({
      code: HttpCode.BAD_REQUEST,
    });
    expect((await prisma.laptop.findUniqueOrThrow({ where: { id: laptop.id } })).laptopImages).toEqual([
      "uploads/products/a.jpg",
    ]);
  });

  it("refuses more than five photos", async () => {
    const laptop = await makeLaptop({ laptopImages: ["1", "2", "3", "4", "5"] });
    await expect(
      service.updateItemDetails(laptop.id, parseLaptopForm(form), ["1", "2", "3", "4", "5"], ["6"]),
    ).rejects.toMatchObject({ code: HttpCode.BAD_REQUEST });
  });

  it("refuses a name, brand, RAM and storage another laptop already has", async () => {
    await makeLaptop({ laptopName: "MacBook Air", laptopRam: 16, laptopStorage: 512 });
    const laptop = await makeLaptop();
    await expect(
      service.updateItemDetails(laptop.id, parseLaptopForm(form), laptop.laptopImages, []),
    ).rejects.toMatchObject({ code: HttpCode.BAD_REQUEST, message: "A laptop with this name, brand, RAM and storage already exists" });
  });

  it("returns 404 for a malformed or missing id", async () => {
    await expect(service.getItemForAdmin("nope")).rejects.toMatchObject({ code: HttpCode.NOT_FOUND });
    await expect(service.getItemForAdmin("64f1a2b3c4d5e6f7a8b9c0d1")).rejects.toMatchObject({ code: HttpCode.NOT_FOUND });
  });

  it("only accepts known statuses for the quick status change", async () => {
    const laptop = await makeLaptop();
    await expect(service.updateChosenItem(laptop.id, { laptopStatus: "SOLD" as LaptopStatus })).rejects.toMatchObject({
      code: HttpCode.BAD_REQUEST,
    });
    const paused = await service.updateChosenItem(laptop.id, { laptopStatus: LaptopStatus.PAUSE });
    expect(paused.laptopStatus).toBe(LaptopStatus.PAUSE);
  });
});
