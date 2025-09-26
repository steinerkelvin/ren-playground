import ky from "ky";
import * as TorusSDK from "@torus-network/sdk";

async function main() {
  console.log("Bun version:", Bun.version);
  console.log("ky available:", typeof ky === "function");
  // console.log("Torus SDK keys:", Object.keys(TorusSDK).join(", "));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
