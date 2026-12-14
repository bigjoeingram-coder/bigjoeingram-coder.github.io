import fs from "node:fs";

const files = ["cc/index.html", "cc/room.js", "cc/live_partners.js"];
const text = Object.fromEntries(files.map((file) => [file, fs.readFileSync(file, "utf8")]));
const all = Object.values(text).join("\n");
const room = text["cc/room.js"];

const failures = [];
const requireMatch = (pattern, source, label) => {
  if (!pattern.test(source)) failures.push(`missing: ${label}`);
};

requireMatch(/people\s*:\s*\{[\s\S]*?donna\s*:/, room, "Donna named human seat");
requireMatch(/people\s*:\s*\{[\s\S]*?louis\s*:/, room, "Louis named human seat");
requireMatch(/people\s*:\s*\{[\s\S]*?nigel\s*:/, room, "Nigel named human seat");
requireMatch(/M\[['"]room_['"]\s*\+\s*n\]/, room, "human room portrait asset routing");
requireMatch(/prefers-reduced-motion/, all, "reduced-motion support");

const forbiddenAsset = /(?:src|url|M\s*\()\s*[^\n]{0,80}(?:robot|android|mech)[-_./]/gi;
const forbiddenCopy = /(?:animated\s+robots?|robot\s+(?:partner|seat|character|avatar|mascot))/gi;
const sanitizedHtml = text["cc/index.html"].replace(/<meta\s+name=["']robots["'][^>]*>/gi, "");

if (forbiddenAsset.test(all)) failures.push("robot-themed partner asset reference found");
if (forbiddenCopy.test(sanitizedHtml + "\n" + room)) failures.push("robot-themed partner UI copy found");

if (failures.length) {
  console.error("FAIL — Command Center no-animated-robots gate");
  failures.forEach((failure) => console.error("- " + failure));
  process.exit(1);
}

console.log("PASS — Command Center no-animated-robots gate");
console.log("Verified Donna, Louis, and Nigel as named human seats, no robot-themed partner assets/copy, and reduced-motion support.");
