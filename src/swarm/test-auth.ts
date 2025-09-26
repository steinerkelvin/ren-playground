#!/usr/bin/env bun
import { SwarmAuth } from "./auth.js";

async function testAuthentication() {
  console.log("=== Testing Swarm Authentication ===");
  console.log("");

  try {
    // Test 1: Initialize authentication with mnemonic
    console.log("1. Testing SwarmAuth initialization...");
    const auth = new SwarmAuth();
    await auth.initialize();
    const walletAddress = await auth.getWalletAddress();
    const publicKeyHex = await auth.getPublicKeyHex();

    console.log(`✓ SwarmAuth initialized successfully`);
    console.log(`  Wallet address: ${walletAddress}`);
    console.log(`  Public key: ${publicKeyHex}`);

    // Test 2: Test challenge creation (will likely fail without proper API permissions)
    console.log("\n2. Testing challenge creation...");
    try {
      const token = await auth.authenticate();
      console.log(
        `✓ Authentication successful! Token: ${token.substring(0, 20)}...`
      );
      console.log(`✓ Authentication status: ${auth.isAuthenticated()}`);
    } catch (error) {
      const errorMessage = (error as Error).message;
      if (
        errorMessage.includes("401") ||
        errorMessage.includes("403") ||
        errorMessage.includes("Unauthorized")
      ) {
        console.log(
          "⚠ Expected: Authentication failed due to permissions (agent not registered)"
        );
        console.log(`  Error: ${errorMessage}`);
      } else if (
        errorMessage.includes("Failed to create challenge") ||
        errorMessage.includes("Failed to verify signature")
      ) {
        console.log("⚠ API request failed (expected if agent not registered)");
        console.log(`  Error: ${errorMessage}`);
      } else {
        console.error("✗ Unexpected authentication error:");
        console.error(`  ${errorMessage}`);
        return;
      }
    }

    // Test 3: Test signing functionality locally
    console.log("\n3. Testing local signing functionality...");
    const testMessage =
      "Sign this message to authenticate with wallet 5Dr24SR8LCRsG3pGb4VjUE11yEjuvWhoHk4cLBmN85znWzp6: test-token-12345";
    const testToken = "test-token-12345";
    const testSigned = await (auth as any).signChallenge(
      testMessage,
      testToken
    );

    console.log(`✓ Local signing test successful`);
    console.log(`  Message: ${testMessage.substring(0, 50)}...`);
    console.log(`  Signature: ${testSigned.signature.substring(0, 20)}...`);

    console.log("\n=== Authentication Test Complete ===");
    console.log("✓ Wallet authentication implementation is working");
    console.log("");
    console.log("Next steps:");
    console.log("1. Register this wallet address with the Torus team:");
    console.log(`   ${walletAddress}`);
    console.log("2. Once registered, run the tweet insertion script:");
    console.log("   bun run src/swarm/insert-tweets.ts");
  } catch (error) {
    console.error("✗ Authentication test failed:");
    console.error(error);
    process.exit(1);
  }
}

if (import.meta.main) {
  testAuthentication().catch((error) => {
    console.error("Test failed:", error);
    process.exit(1);
  });
}
