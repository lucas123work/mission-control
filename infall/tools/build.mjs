/* build.mjs: copies web/ to www/ and writes the service worker with the list of files. No bundler: what you read is what runs. */
import { cpSync, rmSync, readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), ".."), web = join(root, "web"), out = join(root, "www");
rmSync(out, { recursive: true, force: true }); cpSync(web, out, { recursive: true });
const walk = (d, p = "") => readdirSync(d).sort().flatMap(f => statSync(join(d, f)).isDirectory() ? walk(join(d, f), p + f + "/") : [p + f]);
const files = walk(out), hash = createHash("sha256"); for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
const id = hash.digest("hex").slice(0, 12), sw = readFileSync(join(root, "tools", "sw.template.js"), "utf8").replace("__HASH__", id).replace("__FILES__", JSON.stringify(files));
writeFileSync(join(out, "sw.js"), sw); console.log(`www/ is ready: ${files.length} files, version ${id}`);
