import fs from "node:fs";

const files = ["cc/index.html", "cc/room.js", "cc/live_partners.js"];
const text = Object.fromEntries(files.map((file) => [file, fs.readFileSync(file, "utf8")]));
const all = Object.values(text).join("\n");

const failures = [];
const requireMatch = (pattern, label) => {
  if (!pattern.test(all)) failures.push(`missing: ${label}`);
};

requireMatch(/room_donna/, "Donna human room seat");
requireMatch(/room_louis/, "Louis human room seat");
requireMatch(/room_nigel/, "Nigel human room seat");
requireMatch(/prefers-reduced-motion/, "reduced-motion support");

const forbiddenAsset = /(?:src|url|M\s*\()\s*[^\n]{0,80}(?:robot|android|mech)[-_./]/gi;
const forbiddenCopy = /(?:animated\s+robots?|robot\s+(?:partner|seat|character|avatar|mascot))/gi;
const sanitizedHtml = text["cc/index.html"].replace(/<meta\s+name=["']robots["'][^>]*>/gi, "");

if (forbiddenAsset.test(all)) failures.push("robot-themed partner asset reference found");
if (forbiddenCopy.test(sanitizedHtml + "\n" + text["cc/room.js"])) failures.push("robot-themed partner UI copy found");

if (failures.length) {
  console.error("FAIL — Command Center no-animated-robots gate");
  failures.forEach((failure) => console.error("- " + failure));
  process.exit(1);
}

console.log("PASS — Command Center no-animated-robots gate");
console.log("Verified three named human seats, no robot-themed partner assets/copy, and reduced-motion support.");
