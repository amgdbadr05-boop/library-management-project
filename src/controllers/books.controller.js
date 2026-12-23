const booksService = require("../services/books.service");

async function borrowBook(req, res, next) {
  try {
    const loan = await booksService.borrowBook(req.params.id, req.user.id);
    return res.status(201).json({
      success: true,
      message: "Book borrowed successfully.",
      data: loan
    });
  } catch (error) {
    return next(error);
  }
}

async function returnBook(req, res, next) {
  try {
    const loan = await booksService.returnBook(req.params.id, req.user);
    return res.status(200).json({
      success: true,
      message: "Book returned successfully.",
      data: loan
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { borrowBook, returnBook };
