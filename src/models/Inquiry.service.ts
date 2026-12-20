import Errors, { HttpCode, Message } from "@/libs/Errors";
import { InquiryStatus, InquiryTopic } from "@/libs/enums/inquiry.enum";
import { Inquiry, InquiryInput } from "@/libs/types/inquiry";
import { isId, prisma } from "@/libs/prisma";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[0-9+\-\s()]{9,20}$/;
const ORDER_CODE = /^LS-\d{6}-\d{4}$/i;

const bad = (): never => {
  throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
};

const text = (value: unknown, max: number): string => {
  const out = typeof value === "string" ? value.trim() : "";
  if (out.length > max) bad();
  return out;
};

/** Checks the public contact form. Either an email or a phone number is needed so we can reply. */
export function parseInquiry(body: Record<string, unknown>): InquiryInput {
  const name = text(body.name, 60);
  const email = text(body.email, 120).toLowerCase();
  const phone = text(body.phone, 20);
  const message = text(body.message, 2000);
  const orderCode = text(body.orderCode, 20).toUpperCase();
  const topic = Object.values(InquiryTopic).includes(body.topic as InquiryTopic)
    ? (body.topic as InquiryTopic)
    : InquiryTopic.OTHER;

  if (!name || message.length < 5) bad();
  if (!email && !phone) bad();
  if (email && !EMAIL.test(email)) bad();
  if (phone && !PHONE.test(phone)) bad();
  if (orderCode && !ORDER_CODE.test(orderCode)) bad();

  return { name, email, phone, topic, orderCode, message, lang: body.lang === "en" ? "en" : "ko" };
}

class InquiryService {
  public async createInquiry(input: InquiryInput): Promise<{ _id: string; createdAt: Date }> {
    try {
      const result = await prisma.inquiry.create({
        data: { ...input, memberId: isId(input.memberId) ? input.memberId : null },
      });
      return { _id: result.id, createdAt: result.createdAt };
    } catch (error) {
      console.log("Error, model: createInquiry", error);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  public async getInquiries(status?: string): Promise<{ inquiries: Inquiry[]; counts: Record<string, number> }> {
    const where = Object.values(InquiryStatus).includes(status as InquiryStatus)
      ? { status: status as InquiryStatus }
      : {};
    const [inquiries, rows] = await Promise.all([
      prisma.inquiry.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 300,
        include: { member: { select: { id: true, _id: true, memberNick: true, memberPhone: true } } },
      }),
      prisma.inquiry.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    const counts: Record<string, number> = Object.fromEntries(rows.map((row) => [row.status, row._count._all]));
    return { inquiries: inquiries as unknown as Inquiry[], counts };
  }

  public async updateInquiry(id: unknown, statusRaw: unknown, noteRaw: unknown): Promise<Inquiry> {
    if (!isId(id)) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    const update: { status?: InquiryStatus; adminNote?: string } = {};
    if (statusRaw !== undefined) {
      if (!Object.values(InquiryStatus).includes(statusRaw as InquiryStatus)) bad();
      update.status = statusRaw as InquiryStatus;
    }
    if (noteRaw !== undefined) update.adminNote = text(noteRaw, 1000);
    if (!Object.keys(update).length) bad();

    const { count } = await prisma.inquiry.updateMany({ where: { id }, data: update });
    if (!count) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return (await prisma.inquiry.findUnique({ where: { id } })) as unknown as Inquiry;
  }

  public async countNew(): Promise<number> {
    return prisma.inquiry.count({ where: { status: InquiryStatus.NEW } });
  }
}

export default InquiryService;
