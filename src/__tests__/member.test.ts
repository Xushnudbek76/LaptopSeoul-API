import MemberService from "../models/Member.service";
import { MemberStatus, MemberType } from "../libs/enums/member.enum";
import Errors, { HttpCode } from "../libs/Errors";
import bcrypt from "bcryptjs";
import { makeMember, prisma, resetDb } from "../../test/db";

beforeAll(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("MemberService", () => {
  const memberService = new MemberService();
  beforeEach(resetDb);

  const signupInput = {
    memberNick: "Xushnudbek",
    memberPhone: "010-1234-5678",
    memberPassword: "password123",
    memberType: MemberType.USER,
    memberAddress: "",
  };

  describe("signup", () => {
    it("creates a member with a hashed password and returns it without the password", async () => {
      const result = await memberService.signup({ ...signupInput });

      expect(result._id).toMatch(/^[a-f\d]{24}$/);
      expect(result.memberPassword).toBe("");
      const saved = await prisma.member.findUniqueOrThrow({
        where: { id: result._id },
        omit: { memberPassword: false },
      });
      expect(saved.memberPassword).not.toBe("password123");
      expect(await bcrypt.compare("password123", saved.memberPassword)).toBe(true);
    });

    it("always creates a customer, even if the form asks for a shop account", async () => {
      const result = await memberService.signup({ ...signupInput, memberType: MemberType.SHOP });
      expect(result.memberType).toBe(MemberType.USER);
    });

    it("refuses a nickname or phone number that is already used", async () => {
      await memberService.signup({ ...signupInput });
      await expect(memberService.signup({ ...signupInput, memberPhone: "010-0000-0001" })).rejects.toMatchObject({
        code: HttpCode.BAD_REQUEST,
      });
      await expect(memberService.signup({ ...signupInput, memberNick: "other" })).rejects.toThrow(Errors);
    });
  });

  describe("login", () => {
    const login = (memberNick: string, memberPassword: string) =>
      memberService.login({ ...signupInput, memberNick, memberPassword });

    it("returns the member without the password hash", async () => {
      await makeMember({ memberNick: "seoul", password: "rightpass" });
      const result = await login("seoul", "rightpass");
      expect(result.memberNick).toBe("seoul");
      expect(result).not.toHaveProperty("memberPassword");
      expect(result._id).toMatch(/^[a-f\d]{24}$/);
    });

    it("answers 404 for an unknown nickname", async () => {
      await expect(login("unknown", "password")).rejects.toMatchObject({ code: HttpCode.NOT_FOUND });
    });

    it("answers 401 for a wrong password", async () => {
      await makeMember({ memberNick: "seoul", password: "rightpass" });
      await expect(login("seoul", "wrongpass")).rejects.toMatchObject({ code: HttpCode.UNAUTHORIZED });
    });

    it("answers 403 for a blocked member and 404 for a deleted one", async () => {
      await makeMember({ memberNick: "blocked", password: "rightpass", memberStatus: MemberStatus.BLOCK });
      await makeMember({ memberNick: "gone", password: "rightpass", memberStatus: MemberStatus.DELETE });
      await expect(login("blocked", "rightpass")).rejects.toMatchObject({ code: HttpCode.FORBIDDEN });
      await expect(login("gone", "rightpass")).rejects.toMatchObject({ code: HttpCode.NOT_FOUND });
    });
  });

  describe("getTopUsers", () => {
    it("returns up to 4 active members with points, highest first, with public fields only", async () => {
      await makeMember({ memberPoints: 5 });
      await makeMember({ memberPoints: 10 });
      await makeMember({ memberPoints: 0 });
      await makeMember({ memberPoints: 50, memberStatus: MemberStatus.BLOCK });
      for (let i = 0; i < 4; i++) await makeMember({ memberPoints: 1 });

      const result = await memberService.getTopUsers();
      expect(result).toHaveLength(4);
      expect(result.map((m) => m.memberPoints)).toEqual([10, 5, 1, 1]);
      for (const member of result) {
        expect(member).not.toHaveProperty("memberPassword");
        expect(member).not.toHaveProperty("memberPhone");
        expect(member).not.toHaveProperty("memberAddress");
        expect(member._id).toBeDefined();
      }
    });
  });
});
