#!/usr/bin/env bun
import { Database } from "bun:sqlite";
import { SwarmAuth } from "./auth.js";
import { SwarmClient } from "./client.js";
import { TweetMapper, type DBTweet } from "./mapper.js";
import assert from "node:assert";

async function testFixedInsertion() {
  console.log("=== Testing Fixed Tweet Insertion ===");
  console.log("");

  try {
    // Initialize components
    const db = new Database("./data/kol_database_latest.db", {
      readonly: true,
    });
    const auth = new SwarmAuth();
    const client = new SwarmClient(auth);

    console.log("1. Testing with 3 sample tweets...");

    // Get 3 sample tweets from database
    const sampleQuery = db.prepare(`
      SELECT
        id, username, text, created_at, retweet_count, like_count,
        reply_count, quote_count, is_retweet, original_tweet_id,
        raw_data, scraped_at, is_prediction
      FROM tweets
      ORDER BY id
      LIMIT 3
    `);

    const dbTweets = sampleQuery.all() as DBTweet[];
    console.log(`✓ Retrieved ${dbTweets.length} sample tweets from database`);

    // Transform tweets with fixed mapping
    const apiTweets = TweetMapper.mapBatchToAPITweets(dbTweets);
    console.log(`✓ Mapped to API format with corrected tweet_type values`);

    // Show the corrected mapping
    console.log("\nSample tweet mapping:");
    const sampleTweet = apiTweets[0];
    assert(sampleTweet);
    console.log(`- Tweet ID: ${sampleTweet.tweet_id}`);
    console.log(`- Author: @${sampleTweet.author_twitter_username}`);
    console.log(
      `- Type: ${sampleTweet.tweet_type} (was 'tweet', now '${sampleTweet.tweet_type}')`
    );
    console.log(`- Text: ${sampleTweet.full_text.substring(0, 50)}...`);

    // Validate tweets
    let validTweets = [];
    for (const tweet of apiTweets) {
      const validation = TweetMapper.validateAPITweet(tweet);
      if (validation.valid) {
        validTweets.push(tweet);
      } else {
        console.error(`Invalid tweet ${tweet.tweet_id}:`, validation.errors);
      }
    }

    console.log(
      `✓ Validation: ${validTweets.length}/${apiTweets.length} tweets valid`
    );

    if (validTweets.length === 0) {
      console.error("✗ No valid tweets to insert");
      return;
    }

    // Test batch insertion with fixed client
    console.log("\n2. Testing batch insertion...");
    const { results, errorIds } = await client.insertTweetsBatch(validTweets);

    console.log(`✓ Batch insertion complete:`);
    console.log(`  - Successful insertions: ${results.length}`);
    console.log(`  - Errors: ${errorIds.length}`);

    if (results.length > 0) {
      const firstResult = results[0];
      assert(firstResult);
      console.log(`\n✓ Sample successful insertion:`);
      console.log(`  - Database ID: ${firstResult.id}`);
      console.log(`  - Tweet ID: ${firstResult.tweet_id}`);
      console.log(`  - Type: ${firstResult.tweet_type}`);
      console.log(
        `  - Inserted by: ${firstResult.inserted_by_address.substring(
          0,
          20
        )}...`
      );
      console.log(`  - Inserted at: ${firstResult.inserted_at}`);
    }

    if (errorIds.length > 0) {
      console.log(`⚠ ${errorIds.length} tweets failed to insert`);
      console.log(`⚠ Failed tweet IDs: ${errorIds.join(", ")}`);
    }

    console.log("\n=== Test Complete ===");
    if (results.length > 0 && errorIds.length === 0) {
      console.log("✅ All fixes working correctly!");
      console.log(
        "✅ Ready to run full pipeline: bun run src/swarm/insert-tweets.ts"
      );
    } else if (results.length > 0) {
      console.log("⚠ Partial success - some fixes working");
    } else {
      console.log("❌ Fixes need more work");
    }
  } catch (error) {
    console.error("✗ Test failed:", error);
    process.exit(1);
  }
}

if (import.meta.main) {
  testFixedInsertion().catch((error) => {
    console.error("Test failed:", error);
    process.exit(1);
  });
}
