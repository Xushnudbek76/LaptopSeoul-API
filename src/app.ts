import express = require("express");
import path from "path";
import fs from "fs";
import routerAdmin from "./router-admin";
import router from "./router";
import morgan = require("morgan");
import { MORGAN_FORMAT } from "./libs/config";
import session = require("express-session");
import connectPgSimple = require("connect-pg-simple");
import { T } from "./libs/types/common";
import { pool } from "./libs/prisma";
import cors = require("cors");

import dotenv from "dotenv";
import cookieParser = require("cookie-parser");
dotenv.config();

const isProduction = process.env.NODE_ENV === "production";

if (isProduction && !process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET must be set in production");
}

// Optional extra origins allowed to call the API with cookies (comma-separated).
// Not needed when the frontend is served by this app (same origin).
const allowedOrigins = (process.env.FRONTEND_URL ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// Built frontend (copied in by `npm run bundle:frontend`), served when present.
const clientDir = path.resolve(process.env.CLIENT_DIST ?? path.join(process.cwd(), "client"));
const clientIndex = path.join(clientDir, "index.html");
const hasClient = fs.existsSync(clientIndex);

// Admin sessions live in the "session" table (created by the Prisma migrations).
const PgSession = connectPgSimple(session);
const store = new PgSession({ pool, tableName: "session" });

/** 1-ENTRANCE **/
const app = express();
// Heroku (and Nginx) terminate HTTPS in front of the app.
app.set("trust proxy", 1);
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static("./uploads"));
app.use(express.json());
app.use(
  cors({
    credentials: true,
    // Development: reflect any origin (Vite on :5173). Production: same origin,
    // plus anything listed in FRONTEND_URL.
    origin: isProduction ? (allowedOrigins.length ? allowedOrigins : false) : true,
  }),
);
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
if (process.env.NODE_ENV !== "test") app.use(morgan(MORGAN_FORMAT));

/** 2-SESSIONS **/
app.use(
  session({
    secret: String(process.env.SESSION_SECRET),
    cookie: {
      maxAge: 1000 * 3600 * 3,
      sameSite: "lax",
      secure: isProduction,
    },
    store: store,
    resave: true,
    saveUninitialized: false,
  }),
);

app.use(function (req, res, next) {
  const sessionsInstance = req.session as T;
  res.locals.member = sessionsInstance.member;
  next();
});

/** 3-VIEWS **/
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

/** 4-ROUTERS **/
app.get("/health", (_req, res) => {
  res.status(200).send("ok");
});

app.use("/admin", routerAdmin);
// The shop API answers both under /api (production, same origin as the site)
// and at the root (local development with VITE_API_URL=http://localhost:3003).
app.use("/api", router);

if (hasClient) {
  app.use(
    express.static(clientDir, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      },
    }),
  );
}

app.use("/", router);

if (hasClient) {
  // Single-page app: any other GET for a page returns index.html.
  app.get("*", (req, res, next) => {
    if (/^\/(api|admin|uploads)(\/|$)/.test(req.path) || !req.accepts("html")) return next();
    res.sendFile(clientIndex);
  });
}

export default app;
