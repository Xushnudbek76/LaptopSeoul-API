// Builds the LaptopSeoul frontend and copies it into ./client, which this
// server serves (see src/app.ts). Run it before committing a deploy:
//
//   npm run bundle:frontend            # uses ../X-laptop-frontend
//   FRONTEND_DIR=/path/to/frontend npm run bundle:frontend
//
// The frontend is built with VITE_API_URL=/api so it calls this same app.
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const frontendDir = path.resolve(process.env.FRONTEND_DIR || path.join(root, "..", "X-laptop-frontend"));
const clientDir = path.join(root, "client");
// Files in the frontend's public/ folder that should not ship.
const SKIP = new Set([path.join("video", "x-laptop.old.mp4"), path.join("video", "README.md")]);

if (!fs.existsSync(path.join(frontendDir, "package.json"))) {
  console.error(`Frontend not found at ${frontendDir}. Set FRONTEND_DIR.`);
  process.exit(1);
}

console.log(`Building frontend in ${frontendDir} ...`);
execSync("yarn build", {
  cwd: frontendDir,
  stdio: "inherit",
  env: { ...process.env, VITE_API_URL: "/api" },
});

const distDir = path.join(frontendDir, "dist");
fs.rmSync(clientDir, { recursive: true, force: true });
fs.cpSync(distDir, clientDir, {
  recursive: true,
  filter: (src) => !SKIP.has(path.relative(distDir, src)),
});
console.log(`Copied ${distDir} -> ${clientDir}`);
