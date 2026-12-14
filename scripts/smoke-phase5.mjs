import { readFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
const txt = readFileSync("docs/INITIAL-CREDENTIALS-DEV.txt", "utf8");
const re = /Login\s+:\s+(\S+)\s*\n\s*Password:\s+(\S+)/g;
let m;
const out = {};
while ((m = re.exec(txt)) !== null) out[m[1]] = m[2];

const jar = {};
async function jarFetch(url, opts = {}, jar) {
  const headers = { ...(opts.headers || {}) };
  if (jar?.cookie) headers.cookie = jar.cookie;
  if (opts.body && !headers["content-type"]) headers["content-type"] = "application/json";
  return fetch(BASE + url, { ...opts, headers, redirect: "manual" }).then(async (res) => {
    const setc = res.headers.getSetCookie?.() ?? [];
    for (const c of setc) {
      const [pair] = c.split(";");
      const [k, v] = pair.split("=");
      if (jar) jar.cookie = `${k}=${v}`;
    }
    return res;
  });
}

await jarFetch("/api/auth/login", {
  method: "POST",
  body: JSON.stringify({ identifier: "superadmin@siphi-dev.local", password: out["superadmin@siphi-dev.local"] }),
}, jar);
const dm = {};
await jarFetch("/api/auth/login", {
  method: "POST",
  body: JSON.stringify({ identifier: "anggota.demo@siphi-dev.local", password: out["anggota.demo@siphi-dev.local"] }),
}, dm);

const checks = [
  ["/", "public home", jar, "IPHI"],
  ["/agenda", "agenda publik", jar, "Agenda"],
  ["/admin", "dashboard admin", jar, "Dashboard"],
  ["/admin/keuangan", "admin keuangan", jar, "Keuangan"],
  ["/admin/kegiatan", "admin kegiatan", jar, "Kegiatan"],
  ["/portal", "portal anggota", dm, "Portal"],
  ["/portal/iuran", "portal iuran", dm, "Iuran Saya"],
  ["/portal/kegiatan", "portal kegiatan", dm, "Kegiatan"],
];
let fail = 0;
for (const [path, label, j, must] of checks) {
  const res = await jarFetch(path, {}, j);
  const html = await res.text();
  const pass = res.status === 200 && html.includes(must);
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"}  GET ${path} (${label}) → ${res.status}`);
}
console.log(fail === 0 ? "SMOKE OK" : `SMOKE FAIL: ${fail}`);
process.exit(fail === 0 ? 0 : 1);
