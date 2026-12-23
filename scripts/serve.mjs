/* Starts Next.js on every network card and prints the addresses a phone on the
   same Wi-Fi can open, so there is no need to look the IP up with ipconfig. */
import { spawn } from "node:child_process";
import os from "node:os";
import { fileURLToPath } from "node:url";

const PORT = process.env.PORT || "3004";
const MODE = process.argv[2] === "dev" ? "dev" : "start";
const NEXT_BIN = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));

/* Every IPv4 address that is not loopback and not a 169.254 link-local address.
   Wi-Fi and Ethernet names are listed first so the useful one is at the top. */
function networkAddresses() {
  const found = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const addr of addrs ?? []) {
      if (addr.family !== "IPv4" || addr.internal || addr.address.startsWith("169.254.")) continue;
      const preferred = /wi-?fi|wlan|wireless|ethernet|eth|en\d/i.test(name);
      found.push({ name, address: addr.address, preferred });
    }
  }
  return found.sort((a, b) => Number(b.preferred) - Number(a.preferred));
}

const addrs = networkAddresses();
const line = "─".repeat(58);
console.log(`\n  SSC Election System · ${MODE === "dev" ? "development" : "production"}`);
console.log(`  ${line}`);
console.log(`  On this computer :  http://localhost:${PORT}`);
if (addrs.length === 0) {
  console.log("  On your phone    :  no network connection found");
} else {
  addrs.forEach((a, i) => {
    const label = i === 0 ? "On your phone    :" : "                   ";
    console.log(`  ${label}  http://${a.address}:${PORT}   (${a.name})`);
  });
  console.log(`  ${line}`);
  console.log("  Open the phone address above on a device connected to the same Wi-Fi.\n");
}

const child = spawn(process.execPath, [NEXT_BIN, MODE, "-H", "0.0.0.0", "-p", PORT], {
  stdio: "inherit",
  env: process.env,
});
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
