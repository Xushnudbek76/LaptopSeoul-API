import MemberService from "../models/Member.service";
import { MemberType } from "../libs/enums/member.enum";
import Errors, { HttpCode } from "../libs/Errors";
import { asMember, makeMember, prisma, resetDb } from "../../test/db";

beforeAll(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("MemberService account changes", () => {
  const service = new MemberService();
  beforeEach(resetDb);

  describe("updateMember", () => {
    it("only writes the editable profile fields", async () => {
      const member = await makeMember({ memberPoints: 3 });

      const result = await service.updateMember(asMember(member), {
        memberDesc: " hi ",
        memberType: MemberType.SHOP,
        memberPoints: 99999,
        memberPassword: "x",
        memberStatus: "BLOCK",
      } as never);

      expect(result.memberDesc).toBe("hi");
      const saved = await prisma.member.findUniqueOrThrow({ where: { id: member.id } });
      expect(saved).toMatchObject({ memberType: "USER", memberPoints: 3, memberStatus: "ACTIVE", memberDesc: "hi" });
    });

    it("rejects an empty nickname", async () => {
      const member = await makeMember();
      await expect(service.updateMember(asMember(member), { memberNick: "  " } as never)).rejects.toMatchObject({
        code: HttpCode.BAD_REQUEST,
      });
    });

    it("rejects a nickname another member already uses", async () => {
      await makeMember({ memberNick: "taken" });
      const member = await makeMember();
      await expect(service.updateMember(asMember(member), { memberNick: "taken" } as never)).rejects.toMatchObject({
        code: HttpCode.BAD_REQUEST,
      });
    });
  });

  describe("changePassword", () => {
    it("saves the new password when the current one matches", async () => {
      const member = await makeMember({ memberNick: "seoul", password: "oldpass" });
      await service.changePassword(asMember(member), "oldpass", "newpass1");

      const login = (memberPassword: string) =>
        service.login({ memberNick: "seoul", memberPassword } as never);
      await expect(login("newpass1")).resolves.toMatchObject({ memberNick: "seoul" });
      await expect(login("oldpass")).rejects.toMatchObject({ code: HttpCode.UNAUTHORIZED });
    });

    it("refuses a wrong current password", async () => {
      const member = await makeMember({ password: "oldpass" });
      await expect(service.changePassword(asMember(member), "wrong", "newpass1")).rejects.toMatchObject({
        code: HttpCode.UNAUTHORIZED,
      });
    });

    it.each([
      ["too short", "abc"],
      ["same as current", "oldpass"],
    ])("refuses a new password that is %s", async (_label, next) => {
      const member = await makeMember({ password: "oldpass" });
      await expect(service.changePassword(asMember(member), "oldpass", next)).rejects.toBeInstanceOf(Errors);
    });
  });
});
