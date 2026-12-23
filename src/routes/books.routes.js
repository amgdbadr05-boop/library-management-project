const express = require("express");
const authorize = require("../middleware/authorize");
const defaultAuthenticate = require("../middleware/authenticate");
const controller = require("../controllers/books.controller");

function createBooksRouter(authenticate = defaultAuthenticate) {
  const router = express.Router();

  router.post(
    "/:id/borrow",
    authenticate,
    authorize("MEMBER"),
    controller.borrowBook
  );

  router.post(
    "/:id/return",
    authenticate,
    authorize("MEMBER", "LIBRARIAN"),
    controller.returnBook
  );

  return router;
}

module.exports = createBooksRouter;
