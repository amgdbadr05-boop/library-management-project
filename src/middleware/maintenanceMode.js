function maintenanceMode(options = {}) {
  const retryAfter = options.retryAfter ?? 3600;

  return (req, res, next) => {
    if (req.method === "GET" && req.path === "/health") {
      return next();
    }

    if (process.env.MAINTENANCE !== "true") {
      return next();
    }

    res.set("Retry-After", String(retryAfter));
    return res.status(503).json({
      success: false,
      message: "Service is temporarily unavailable due to maintenance."
    });
  };
}

module.exports = maintenanceMode;
