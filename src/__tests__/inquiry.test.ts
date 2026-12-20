import InquiryService, { parseInquiry } from "../models/Inquiry.service";
import { InquiryStatus, InquiryTopic } from "../libs/enums/inquiry.enum";
import { HttpCode } from "../libs/Errors";
import { rateLimit } from "../libs/utils/rateLimit";
import inquiryController from "../controllers/inquiry.controller";
import { makeMember, prisma, resetDb } from "../../test/db";

beforeAll(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
});

const valid = {
  name: " 김민수 ",
  email: "Buyer@Example.com",
  phone: "",
  topic: "ORDER",
  orderCode: "ls-261217-3185",
  message: "입금했는데 확인 부탁드립니다.",
  lang: "ko",
};

const mockRes = () => {
  const res: any = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  res.setHeader = jest.fn();
  return res;
};

describe("parseInquiry", () => {
  it("trims and normalises a valid message", () => {
    expect(parseInquiry(valid)).toEqual({
      name: "김민수",
      email: "buyer@example.com",
      phone: "",
      topic: InquiryTopic.ORDER,
      orderCode: "LS-261217-3185",
      message: "입금했는데 확인 부탁드립니다.",
      lang: "ko",
    });
  });

  it("accepts a phone number instead of an email", () => {
    expect(parseInquiry({ ...valid, email: "", phone: "010-1234-5678" }).phone).toBe("010-1234-5678");
  });

  it("falls back to OTHER for an unknown topic", () => {
    expect(parseInquiry({ ...valid, topic: "HACK" }).topic).toBe(InquiryTopic.OTHER);
  });

  it.each([
    ["no way to reply", { email: "", phone: "" }],
    ["a malformed email", { email: "nope@" }],
    ["a malformed phone", { email: "", phone: "abc" }],
    ["a missing name", { name: "   " }],
    ["a too-short message", { message: "hi" }],
    ["a too-long message", { message: "x".repeat(2001) }],
    ["a malformed order code", { orderCode: "12345" }],
    ["a non-string message", { message: { $gt: "" } }],
  ])("rejects %s", (_label, change) => {
    expect(() => parseInquiry({ ...valid, ...change })).toThrow();
  });
});

describe("inquiryController.createInquiry", () => {
  beforeEach(resetDb);

  it("saves the message with the logged-in member and answers 201", async () => {
    const member = await makeMember();
    const res = mockRes();

    await inquiryController.createInquiry({ body: valid, member: { _id: member.id } }, res);

    expect(res.status).toHaveBeenCalledWith(HttpCode.CREATED);
    expect(await prisma.inquiry.findMany()).toMatchObject([
      { name: "김민수", memberId: member.id, orderCode: "LS-261217-3185", status: "NEW" },
    ]);
  });

  it("quietly drops bot submissions that fill the hidden field", async () => {
    const res = mockRes();
    await inquiryController.createInquiry({ body: { ...valid, website: "http://spam" } }, res);
    expect(res.status).toHaveBeenCalledWith(HttpCode.CREATED);
    expect(await prisma.inquiry.count()).toBe(0);
  });

  it("answers 400 for an invalid form", async () => {
    const res = mockRes();
    await inquiryController.createInquiry({ body: { ...valid, email: "", phone: "" } }, res);
    expect(res.status).toHaveBeenCalledWith(HttpCode.BAD_REQUEST);
  });
});

describe("InquiryService", () => {
  const service = new InquiryService();
  beforeEach(resetDb);

  it("marks a message handled, keeps a note, and counts by status", async () => {
    const { _id } = await service.createInquiry(parseInquiry(valid));
    await service.createInquiry(parseInquiry(valid));

    const done = await service.updateInquiry(_id, "DONE", " called back ");
    expect(done).toMatchObject({ status: InquiryStatus.DONE, adminNote: "called back" });

    const { inquiries, counts } = await service.getInquiries();
    expect(inquiries).toHaveLength(2);
    expect(counts).toEqual({ NEW: 1, DONE: 1 });
    expect(await service.countNew()).toBe(1);
    expect((await service.getInquiries("DONE")).inquiries).toHaveLength(1);
  });

  it("rejects unknown statuses, empty updates and bad ids", async () => {
    const { _id } = await service.createInquiry(parseInquiry(valid));
    await expect(service.updateInquiry(_id, "SPAM", undefined)).rejects.toMatchObject({ code: HttpCode.BAD_REQUEST });
    await expect(service.updateInquiry(_id, undefined, undefined)).rejects.toMatchObject({ code: HttpCode.BAD_REQUEST });
    await expect(service.updateInquiry("nope", "DONE", undefined)).rejects.toMatchObject({ code: HttpCode.NOT_FOUND });
    await expect(service.updateInquiry("64f1a2b3c4d5e6f7a8b9c0d1", "DONE", undefined)).rejects.toMatchObject({
      code: HttpCode.NOT_FOUND,
    });
  });
});

describe("rateLimit", () => {
  it("allows `max` requests per window per IP, then answers 429", () => {
    const limit = rateLimit({ windowMs: 60_000, max: 2, message: "slow down" });
    const next = jest.fn();
    const req: any = { ip: "1.2.3.4", socket: {} };
    const other: any = { ip: "5.6.7.8", socket: {} };

    limit(req, mockRes(), next);
    limit(req, mockRes(), next);
    const blocked = mockRes();
    limit(req, blocked, next);
    limit(other, mockRes(), next);

    expect(next).toHaveBeenCalledTimes(3);
    expect(blocked.status).toHaveBeenCalledWith(429);
    expect(blocked.setHeader).toHaveBeenCalledWith("Retry-After", expect.any(Number));
  });
});
