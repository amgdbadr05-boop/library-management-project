const prisma = require("../prisma/client");

class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
  }
}

const isValidObjectId = (id) => /^[a-fA-F0-9]{24}$/.test(String(id));

async function borrowBook(bookId, memberId) {
  if (!isValidObjectId(bookId)) {
    throw new AppError("Book not found.", 404);
  }

  const normalizedMemberId = String(memberId);

  return prisma.$transaction(async (tx) => {
    // Business rule: a member may have at most 3 active loans.
    const activeLoans = await tx.loan.count({
      where: {
        memberId: normalizedMemberId,
        returnedAt: null
      }
    });

    if (activeLoans >= 3) {
      throw new AppError("You cannot borrow more than 3 books.", 409);
    }

    const book = await tx.book.findUnique({ where: { id: bookId } });
    if (!book) {
      throw new AppError("Book not found.", 404);
    }

    if (book.stock <= 0) {
      throw new AppError("Book is out of stock.", 409);
    }

    // Conditional update prevents stock from becoming negative.
    const stockUpdate = await tx.book.updateMany({
      where: { id: bookId, stock: { gt: 0 } },
      data: { stock: { decrement: 1 } }
    });

    if (stockUpdate.count !== 1) {
      throw new AppError("Book is out of stock.", 409);
    }

    return tx.loan.create({
      data: { bookId, memberId: normalizedMemberId }
    });
  });
}

async function returnBook(bookId, user) {
  if (!isValidObjectId(bookId)) {
    throw new AppError("Book not found.", 404);
  }

  return prisma.$transaction(async (tx) => {
    const book = await tx.book.findUnique({ where: { id: bookId } });
    if (!book) {
      throw new AppError("Book not found.", 404);
    }

    const loan = await tx.loan.findFirst({
      where: {
        bookId,
        returnedAt: null,
        ...(user.role === "LIBRARIAN" ? {} : { memberId: String(user.id) })
      },
      orderBy: { borrowedAt: "asc" }
    });

    if (!loan) {
      if (user.role !== "LIBRARIAN") {
        const anotherMemberLoan = await tx.loan.findFirst({
          where: {
            bookId,
            returnedAt: null,
            memberId: { not: String(user.id) }
          }
        });

        if (anotherMemberLoan) {
          throw new AppError("You cannot return another member's book.", 403);
        }
      }

      throw new AppError("No active loan found.", 404);
    }

    // Both writes are in one transaction: either both commit or neither commits.
    const updatedLoan = await tx.loan.update({
      where: { id: loan.id },
      data: { returnedAt: new Date() }
    });

    await tx.book.update({
      where: { id: bookId },
      data: { stock: { increment: 1 } }
    });

    return updatedLoan;
  });
}

module.exports = { borrowBook, returnBook, AppError };
