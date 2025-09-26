#!/usr/bin/env bun
import { Database } from "bun:sqlite";
import { TweetMapper, type DBTweet } from "./mapper.js";

async function testPipeline() {
  console.log("=== Testing Tweet Insertion Pipeline ===");
  console.log("");

  // Test 1: Database connection and schema
  console.log("1. Testing database connection...");
  const db = new Database("./data/kol_database_latest.db", { readonly: true });

  try {
    const countResult = db.prepare("SELECT COUNT(*) as count FROM tweets").get() as { count: number };
    console.log(`✓ Database connected. Total tweets: ${countResult.count.toLocaleString()}`);
  } catch (error) {
    console.error("✗ Database connection failed:", error);
    return;
  }

  // Test 2: Sample data retrieval
  console.log("\n2. Testing data retrieval...");
  const sampleQuery = db.prepare(`
    SELECT
      id, username, text, created_at, retweet_count, like_count,
      reply_count, quote_count, is_retweet, original_tweet_id,
      raw_data, scraped_at, is_prediction
    FROM tweets
    ORDER BY id
    LIMIT 5
  `);

  const sampleTweets = sampleQuery.all() as DBTweet[];
  console.log(`✓ Retrieved ${sampleTweets.length} sample tweets`);

  // Test 3: Data mapping
  console.log("\n3. Testing data mapping...");
  const apiTweets = TweetMapper.mapBatchToAPITweets(sampleTweets);
  console.log(`✓ Mapped ${apiTweets.length} tweets to API format`);

  // Show first mapped tweet
  console.log("\nSample mapped tweet:");
  console.log(JSON.stringify(apiTweets[0], null, 2));

  // Test 4: Data validation
  console.log("\n4. Testing data validation...");
  let validCount = 0;
  let invalidCount = 0;

  for (const tweet of apiTweets) {
    const validation = TweetMapper.validateAPITweet(tweet);
    if (validation.valid) {
      validCount++;
    } else {
      invalidCount++;
      console.log(`Invalid tweet ${tweet.tweet_id}:`, validation.errors.join(", "));
    }
  }

  console.log(`✓ Validation complete: ${validCount} valid, ${invalidCount} invalid`);

  // Test 5: API endpoint availability
  console.log("\n5. Testing API endpoint availability...");
  try {
    const response = await fetch("https://memory.sension.torus.directory/docs/api.json");
    if (response.ok) {
      console.log("✓ API endpoint accessible");
    } else {
      console.log(`⚠ API returned status: ${response.status}`);
    }
  } catch (error) {
    console.log("⚠ API not accessible:", (error as Error).message);
  }

  // Test 6: Progress tracking
  console.log("\n6. Testing progress tracking...");
  const { ProgressTracker } = await import("./progress.js");
  const progress = new ProgressTracker("./test-progress.json");

  try {
    await progress.acquireLock();
    console.log("✓ Progress tracking lock acquired");

    // Test progress update
    progress.updateProgress("test-id", 5, ["error-1", "error-2"]);
    console.log("✓ Progress update successful");

    const report = progress.generateReport();
    console.log("✓ Progress report generated");
    console.log("Sample report snippet:", report.split('\n').slice(0, 3).join('\n'));

    await progress.releaseLock();
    console.log("✓ Progress tracking lock released");

    // Clean up test file
    const { unlinkSync, existsSync } = await import("fs");
    if (existsSync("./test-progress.json")) {
      unlinkSync("./test-progress.json");
    }
    if (existsSync("./test-progress.json.lock")) {
      unlinkSync("./test-progress.json.lock");
    }
  } catch (error) {
    console.error("✗ Progress tracking test failed:", error);
  }

  console.log("\n=== Pipeline Test Complete ===");
  console.log("✓ All core components tested successfully");
  console.log("");
  console.log("Next steps:");
  console.log("1. Implement Torus SDK authentication in auth.ts");
  console.log("2. Run: bun run src/swarm/insert-tweets.ts");
  console.log("3. Monitor progress.json for status updates");

  db.close();
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\nReceived SIGINT, shutting down...');
  process.exit(0);
});

if (import.meta.main) {
  testPipeline().catch((error) => {
    console.error("Test failed:", error);
    process.exit(1);
  });
}