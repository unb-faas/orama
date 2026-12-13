const serviceName = "backend"
const dirLogFiles = process.env.LOGDIR || "/tmp/logs"
const path = require("path");
const express = require("express");
const morgan = require("morgan");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const rateLimit = require("express-rate-limit");
const bodyParser = require("body-parser");

const rfs = require("rotating-file-stream");
const logStream = rfs.createStream(`${dirLogFiles}/${serviceName}.log`, {
  size: "50M", // rotate every 50 MegaBytes written
  interval: "1d", // rotate daily
  compress: "gzip", // compress rotated files
});

const limiter = rateLimit({
  windowMs: 1 * 5 * 1000, // 5 seconds
  limit: 10000, // 10000 requests
});

module.exports = (app) => {
  // log all in "combined" format (like Apache) - in file
  app.use(morgan('combined', { 
    stream: logStream 
  }))
  // log only 4xx and 5xx responses in "dev" format - in file
  app.use(morgan('dev', {
    stream: logStream,
    skip: function (req, res) { return res.statusCode < 400 }
  }))
  // log all in "combined" format (like Apache) - on console 
  app.use(morgan('combined'))
  // log only 4xx and 5xx responses in "dev" format - on console
  app.use(morgan('dev',{
    skip: function (req, res) { return res.statusCode < 400 }
  }))
  app.use(bodyParser.json());
  app.use(bodyParser.urlencoded({ extended: true }));
  const buildCorsOptions = () => {
    const raw = (process.env.CORS_ORIGIN || "").trim();
    const frontendPort = process.env.FRONTEND_PORT || "3000";
    if (!raw) {
      if (process.env.DOMAIN) {
        const cleanDomain = process.env.DOMAIN.replace(/^https?:\/\//, "").replace(/\/.*$/, "").trim();
        const allowed = new Set([
          `https://${cleanDomain}`,
          `http://${cleanDomain}`,
          `http://localhost:${frontendPort}`,
          `http://127.0.0.1:${frontendPort}`,
          "http://localhost:3000",
          "http://127.0.0.1:3000"
        ]);
        return {
          origin: (origin, cb) => {
            if (!origin || allowed.has(origin)) return cb(null, true);
            return cb(new Error("Not allowed by CORS"));
          }
        };
      }
      return { origin: "*" };
    }
    const allowedOrigins = new Set(raw.split(",").map((o) => o.trim()).filter(Boolean));
    return {
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.has(origin)) return cb(null, true);
        return cb(new Error("Not allowed by CORS"));
      }
    };
  };
  app.use(cors(buildCorsOptions()));
  app.use(compression());
  app.use(helmet());
  app.use(limiter);
  app.use(
    "/public",
    express.static(
      path.resolve(__dirname, "..", "..", "assets", "images", "uploads")
    )
  );
};
