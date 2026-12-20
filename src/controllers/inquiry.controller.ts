import { Request, Response } from "express";
import Errors, { HttpCode } from "@/libs/Errors";
import { T } from "@/libs/types/common";
import { AdminRequest, ExtendedRequest } from "@/libs/types/members";
import InquiryService, { parseInquiry } from "@/models/Inquiry.service";

const inquiryController: T = {};
const inquiryService = new InquiryService();

const sendError = (res: Response, error: unknown) => {
  if (error instanceof Errors) res.status(error.code).json(error);
  else res.status(Errors.standard.code).json(Errors.standard);
};

/** Public: the Help page's contact form. */
inquiryController.createInquiry = async (req: ExtendedRequest, res: Response) => {
  try {
    // Hidden field that people never fill in; bots that do get a quiet "ok".
    if (typeof req.body?.website === "string" && req.body.website.trim()) {
      res.status(HttpCode.CREATED).json({ ok: true });
      return;
    }
    const input = parseInquiry(req.body ?? {});
    if (req.member?._id) input.memberId = String(req.member._id);
    const result = await inquiryService.createInquiry(input);
    res.status(HttpCode.CREATED).json({ ok: true, ...result });
  } catch (error) {
    console.log("Error, createInquiry:", error);
    sendError(res, error);
  }
};

/** Admin: list of messages. */
inquiryController.getInquiries = async (req: AdminRequest, res: Response) => {
  try {
    const status = String(req.query.status ?? "");
    const { inquiries, counts } = await inquiryService.getInquiries(status);
    res.render("inquiries", { inquiries, counts, statusFilter: ["NEW", "DONE"].includes(status) ? status : "" });
  } catch (error) {
    console.log("Error, getInquiries:", error);
    res.redirect("/admin/login");
  }
};

/** Admin: mark handled / reopen, or save a note. */
inquiryController.updateInquiry = async (req: Request, res: Response) => {
  try {
    const result = await inquiryService.updateInquiry(req.body?.id, req.body?.status, req.body?.adminNote);
    res.status(HttpCode.OK).json({ data: result });
  } catch (error) {
    console.log("Error, updateInquiry:", error);
    sendError(res, error);
  }
};

export default inquiryController;
