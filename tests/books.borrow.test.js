require("dotenv").config();

const request = require("supertest");
const { PrismaClient } = require("@prisma/client");
const createApp = require("../src/app");

const prisma = new PrismaClient();

// Test-only authentication. Production requests use JWT authenticate middleware.
function testAuthenticate(req, res, next) {
  const userId = req.headers["x-user-id"];
  const role = req.headers["x-user-role"];

  if (!userId || !role) {
    return res.status(401).json({
      success: false,
      message: "Authentication required."
    });
  }

  req.user = { id: String(userId), role };
  return next();
}

process.env.MAINTENANCE = "false";
const app = createApp({ authenticate: testAuthenticate });

beforeAll(async () => {
  // Fail early if the test database is not configured/reachable.
  await prisma.$connect();
});

beforeEach(async () => {
  // IMPORTANT: DATABASE_URL must point to a dedicated test database.
  await prisma.loan.deleteMany();
  await prisma.book.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/books/:id/borrow", () => {
  let book;

  beforeEach(async () => {
    book = await prisma.book.create({
      data: { title: "Test Book", stock: 5 }
    });
  });

  test("201 - successful borrowing", async () => {
    const response = await request(app)
      .post(`/api/books/${book.id}/borrow`)
      .set("x-user-id", "member-1")
      .set("x-user-role", "MEMBER");

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.memberId).toBe("member-1");

    const updatedBook = await prisma.book.findUnique({ where: { id: book.id } });
    expect(updatedBook.stock).toBe(4);
  });

  test("401 - unauthenticated user", async () => {
    const response = await request(app)
      .post(`/api/books/${book.id}/borrow`);

    expect(response.status).toBe(401);
  });

  test("403 - role is not allowed to borrow", async () => {
    const response = await request(app)
      .post(`/api/books/${book.id}/borrow`)
      .set("x-user-id", "librarian-1")
      .set("x-user-role", "LIBRARIAN");

    expect(response.status).toBe(403);
  });

  test("404 - book does not exist", async () => {
    const response = await request(app)
      .post("/api/books/000000000000000000000099/borrow")
      .set("x-user-id", "member-1")
      .set("x-user-role", "MEMBER");

    expect(response.status).toBe(404);
  });

  test("409 - member already has three active loans", async () => {
    const existingBooks = await Promise.all([
      prisma.book.create({ data: { title: "Existing 1", stock: 5 } }),
      prisma.book.create({ data: { title: "Existing 2", stock: 5 } }),
      prisma.book.create({ data: { title: "Existing 3", stock: 5 } })
    ]);

    // Use individual creates for predictable MongoDB test behavior.
    for (const existingBook of existingBooks) {
      await prisma.loan.create({
        data: {
          bookId: existingBook.id,
          memberId: "member-1",
          returnedAt: null
        }
      });
    }

    const count = await prisma.loan.count({
      where: { memberId: "member-1", returnedAt: null }
    });
    expect(count).toBe(3);

    const response = await request(app)
      .post(`/api/books/${book.id}/borrow`)
      .set("x-user-id", "member-1")
      .set("x-user-role", "MEMBER");

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("You cannot borrow more than 3 books.");
  });
});
