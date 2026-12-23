require("dotenv").config();
const express = require("express");
const maintenanceMode = require("./middleware/maintenanceMode");
const createBooksRouter = require("./routes/books.routes");

function createApp(options = {}) {
  const app = express();
  app.use(express.json());
  app.use(maintenanceMode(options.maintenanceOptions));

  app.get("/health", (_req, res) => {
    return res.status(200).json({ success: true, status: "OK" });
  });

  app.use("/api/books", createBooksRouter(options.authenticate));

  app.use((err, _req, res, _next) => {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message
      });
    }

    console.error(err);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  });

  return app;
}

module.exports = createApp;
