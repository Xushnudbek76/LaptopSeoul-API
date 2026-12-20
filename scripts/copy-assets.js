// tsc only emits .js: copy the EJS views and admin static files next to it.
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
for (const dir of ["views", "public"]) {
  fs.cpSync(path.join(root, "src", dir), path.join(root, "dist", dir), { recursive: true });
}
console.log("Copied src/views and src/public into dist/");
