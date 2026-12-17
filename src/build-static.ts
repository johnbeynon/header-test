// Writes the static site's files to ./public. Render's static site build runs this.
import { mkdirSync, writeFileSync } from "node:fs";
import { STATIC_PAGE_HTML } from "./static-page.js";

mkdirSync("public", { recursive: true });
writeFileSync("public/index.html", STATIC_PAGE_HTML);
console.log("Wrote public/index.html");
