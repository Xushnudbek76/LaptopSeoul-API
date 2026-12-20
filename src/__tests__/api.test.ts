/**
 * End-to-end checks through HTTP: the responses keep the shape the frontend
 * was built for (`_id` on every record, cookie login), now on PostgreSQL.
 */
import request from "supertest";
import app from "../app";
import { makeLaptop, makeMember, resetDb } from "../../test/db";

beforeAll(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

beforeEach(resetDb);

const ID = /^[a-f\d]{24}$/;

it("runs a customer's shopping flow with the response shapes the frontend reads", async () => {
  const laptop = await makeLaptop({ laptopPrice: 1000 });
  const agent = request.agent(app);

  const signup = await agent
    .post("/member/signup")
    .send({ memberNick: "buyer", memberPhone: "010-2222-3333", memberPassword: "secret12", memberType: "USER" })
    .expect(201);
  expect(signup.body.member._id).toMatch(ID);
  expect(signup.body.member.memberPassword).toBe("");
  expect(signup.headers["set-cookie"].join(";")).toMatch(/accessToken=/);

  const list = await agent.get("/api/item/all?order=createdAt&page=1&limit=8").expect(200);
  expect(list.body).toHaveLength(1);
  expect(list.body[0]._id).toBe(laptop.id);

  const detail = await agent.get(`/item/${laptop.id}`).expect(200);
  expect(detail.body.laptopViews).toBe(1);

  const wish = await agent.post("/wishlist/toggle").send({ itemId: laptop.id }).expect(200);
  expect(wish.body).toEqual({ saved: true, itemIds: [laptop.id] });
  expect((await agent.get("/wishlist/my").expect(200)).body[0]._id).toBe(laptop.id);

  const created = await agent
    .post("/order/create")
    .send({ items: [{ itemId: laptop.id, itemQuantity: 1, itemPrice: 1 }], shippingAddress: "서울 용산구" })
    .expect(200);
  expect(created.body._id).toMatch(ID);
  expect(created.body.orderTotal).toBe(1400000);

  const orders = await agent.get("/order/all?page=1&limit=5&orderStatus=PAUSE").expect(200);
  expect(orders.body[0]).toMatchObject({ _id: created.body._id, orderCode: created.body.orderCode });
  expect(orders.body[0].orderItems[0]).toMatchObject({ itemId: laptop.id, itemQuantity: 1 });
  expect(orders.body[0].itemData[0]._id).toBe(laptop.id);

  await agent.get(`/order/detail/${created.body._id}`).expect(200);
  await agent.post("/order/update").send({ orderId: created.body._id, orderStatus: "DELETE" }).expect(200);

  const review = await agent.post("/review/create").send({ itemId: laptop.id, rating: 4, comment: "좋아요" }).expect(200);
  expect(review.body).toMatchObject({ rating: 4, verifiedPurchase: false });
  const reviews = await request(app).get(`/review/item/${laptop.id}`).expect(200);
  expect(reviews.body).toMatchObject({ totalReviews: 1, averageRating: 4 });
  expect(reviews.body.reviews[0].memberData).toMatchObject({ memberNick: "buyer" });
  expect(reviews.body.reviews[0].memberData).not.toHaveProperty("memberPhone");
});

it("refuses requests without a login and from blocked accounts", async () => {
  await request(app).get("/member/detail").expect(401);

  await makeMember({ memberNick: "blocked", password: "secret12", memberStatus: "BLOCK" });
  await request(app).post("/member/login").send({ memberNick: "blocked", memberPassword: "secret12" }).expect(403);
});

it("keeps the admin logged in with a session stored in PostgreSQL", async () => {
  await makeMember({ memberNick: "shop", password: "adminpw1", memberType: "SHOP" });
  const admin = request.agent(app);

  await admin.get("/admin/item/all").expect(200).expect(/login/);
  await admin.post("/admin/login").type("form").send({ memberNick: "shop", memberPassword: "adminpw1" }).expect(302);
  const page = await admin.get("/admin/item/all").expect(200);
  expect(page.text).not.toMatch(/You are not authenticated/);
});
