import { NextFunction, Request, Response } from "express";
import MemberService from "../models/Member.service";
import { T } from "../libs/types/common";
import { ExtendedRequest, Member, MemberInput, MemberUpdateInput } from "@/libs/types/members";
import Errors, { HttpCode, Message } from "@/libs/Errors";
import AuthService from "@/models/Auth.service";
import { AUTH_TIMER } from "@/libs/config";

// The site and the API share one origin in production, so "lax" is enough;
// secure keeps the cookie on HTTPS only. httpOnly stays off because the
// frontend reads it to know whether someone is logged in.
const authCookieOptions = {
  httpOnly: false,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};

//React
const memberService = new MemberService();
const authService = new AuthService();
const memberController: T = {};

memberController.signup = async (req: Request, res: Response) => {
  try {
    console.log("processSignup");
    const input: MemberInput = req.body,
      result: Member = await memberService.signup(input),
      token = await authService.createToken(result);

    res.cookie("accessToken", token, {
      ...authCookieOptions,
      maxAge: AUTH_TIMER * 3600 * 1000,
    });

    res.status(HttpCode.CREATED).json({ member: result, accessToken: token });
  } catch (error) {
    console.log("Error, Signup:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

memberController.login = async (req: Request, res: Response) => {
  try {
    console.log("processLogin");
    const input: MemberInput = req.body,
      result: Member = await memberService.login(input),
      token = await authService.createToken(result);
    res.cookie("accessToken", token, {
      ...authCookieOptions,
      maxAge: AUTH_TIMER * 3600 * 1000,
    });

    res.status(HttpCode.OK).json({ member: result, accessToken: token });
  } catch (error) {
    console.log("Error, Login", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

memberController.logout = (req: ExtendedRequest, res: Response) => {
  try {
    console.log("logout");
    res.cookie("accessToken", null, { ...authCookieOptions, maxAge: 0 });
    res.status(HttpCode.OK).json({ logout: true });
  } catch (error) {
    console.log("Error, logout:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

memberController.getMemberDetail = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("getMemberDetail");
    const result = await memberService.getMemberDetail(req.member);

    res.status(HttpCode.OK).json(result);
  } catch (error) {
    console.log("Error, getMemberDetail:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

memberController.updateMember = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("updateMember");
    const input: MemberUpdateInput = req.body;
    if (req.file) input.memberImage = req.file.path.replace(/\\/, "/");
    const result = await memberService.updateMember(req.member, input);
    res.status(HttpCode.OK).json(result);
  } catch (error) {
    console.log("Error, updateMember:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

memberController.changePassword = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("changePassword");
    const { currentPassword, newPassword } = req.body ?? {};
    await memberService.changePassword(req.member, currentPassword, newPassword);
    res.status(HttpCode.OK).json({ changed: true });
  } catch (error) {
    console.log("Error, changePassword:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

memberController.getTopUsers = async (req: Request, res: Response) => {
  try {
    console.log("getTopUsers");
    const result = await memberService.getTopUsers();

    res.status(HttpCode.OK).json(result);
  } catch (error) {
    console.log("Error, getTopUsers:", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

memberController.verifyAuth = async (
  req: ExtendedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = req.cookies["accessToken"];
    if (token) req.member = await authService.checkAuth(token);

    if (!req.member)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
    // A blocked or deleted account loses access at once, not when its token expires.
    if (!(await memberService.isActive(req.member._id)))
      throw new Errors(HttpCode.FORBIDDEN, Message.BLOCKED_USER);
    next();
  } catch (error) {
    console.log("Error, verifyAuth:", error);

    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

memberController.retrieveAuth = async (
  req: ExtendedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = req.cookies["accessToken"];
    if (token) req.member = await authService.checkAuth(token);
    next();
  } catch (error) {
    console.log("Error, retrieveAuth:", error);
    next();
  }
};
export default memberController;
