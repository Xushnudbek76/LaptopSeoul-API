import { InquiryStatus, InquiryTopic } from "../enums/inquiry.enum";

export interface InquiryInput {
  name: string;
  email: string;
  phone: string;
  topic: InquiryTopic;
  orderCode: string;
  message: string;
  lang: "ko" | "en";
  /** Set when the sender was logged in. */
  memberId?: string;
}

export interface Inquiry extends InquiryInput {
  _id: string;
  status: InquiryStatus;
  adminNote: string;
  createdAt: Date;
  updatedAt: Date;
}
