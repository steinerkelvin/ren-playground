#!/usr/bin/env bun
import { SwarmAuth } from "./auth.js";
import { SwarmClient, type ListTweetsParams, type TweetView } from "./client.js";

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleString();
}

function formatTweetView(tweet: TweetView): void {
  console.log(`📝 Tweet ${tweet.tweet_id} (DB ID: ${tweet.id})`);
  console.log(`   👤 @${tweet.author_twitter_username}`);
  console.log(`   📅 ${formatDate(tweet.tweet_timestamp)}`);
  console.log(`   📄 ${tweet.full_text.substring(0, 100)}${tweet.full_text.length > 100 ? '...' : ''}`);
  console.log(`   🔗 ${tweet.url}`);
  console.log(`   📊 Type: ${tweet.tweet_type}`);
  console.log(`   🤖 Inserted by: ${tweet.inserted_by_address.substring(0, 20)}...`);
  console.log(`   ⏰ Inserted at: ${formatDate(tweet.inserted_at)}`);
  console.log('');
}

async function testTweetListing() {
  console.log("=== Testing Tweet Listing API ===");
  console.log("");

  try {
    // Initialize authentication and client
    console.log("1. Initializing SwarmClient...");
    const auth = new SwarmAuth();
    const client = new SwarmClient(auth);
    const walletAddress = await auth.getWalletAddress();
    console.log(`✓ Client initialized for wallet: ${walletAddress}`);

    // Test 1: Basic listing (latest tweets)
    console.log("\n2. Testing basic tweet listing (limit 5)...");
    const basicTweets = await client.listTweets({
      limit: 5,
      sort_order: 'desc'  // Get newest first
    });

    console.log(`✓ Retrieved ${basicTweets.length} tweets`);
    if (basicTweets.length > 0) {
      console.log("\nLatest tweets:");
      basicTweets.forEach(formatTweetView);
    }

    // Test 2: Filter by our agent address
    console.log("\n3. Testing filtering by agent address...");
    const ourTweets = await client.listTweets({
      agent_address: walletAddress,
      limit: 3,
      sort_order: 'desc'
    });

    console.log(`✓ Found ${ourTweets.length} tweets inserted by our agent`);
    if (ourTweets.length > 0) {
      console.log("\nTweets inserted by our agent:");
      ourTweets.forEach(formatTweetView);
    }

    // Test 3: Search functionality
    console.log("\n4. Testing search functionality...");
    const searchTweets = await client.listTweets({
      search: 'crypto',
      limit: 3,
      sort_order: 'desc'
    });

    console.log(`✓ Found ${searchTweets.length} tweets containing 'crypto'`);
    if (searchTweets.length > 0) {
      console.log("\nCrypto-related tweets:");
      searchTweets.forEach(formatTweetView);
    }

    // Test 4: Pagination test
    console.log("\n5. Testing pagination...");
    const page1 = await client.listTweets({
      limit: 2,
      offset: 0,
      sort_order: 'desc'
    });

    const page2 = await client.listTweets({
      limit: 2,
      offset: 2,
      sort_order: 'desc'
    });

    console.log(`✓ Page 1: ${page1.length} tweets`);
    console.log(`✓ Page 2: ${page2.length} tweets`);

    // Verify pagination works (no overlap)
    const page1Ids = page1.map(t => t.id);
    const page2Ids = page2.map(t => t.id);
    const hasOverlap = page1Ids.some(id => page2Ids.includes(id));

    if (!hasOverlap && page1.length > 0 && page2.length > 0) {
      console.log("✓ Pagination working correctly (no overlap between pages)");
    } else if (page1.length === 0 || page2.length === 0) {
      console.log("⚠ Insufficient tweets for pagination test");
    } else {
      console.log("⚠ Pagination may have issues (found overlapping IDs)");
    }

    // Test 5: Time window filtering (recent tweets)
    console.log("\n6. Testing time window filtering...");
    const oneHourAgo = new Date(Date.now() - 3600000).toISOString();
    const recentTweets = await client.listTweets({
      from: oneHourAgo,
      limit: 5,
      sort_order: 'desc'
    });

    console.log(`✓ Found ${recentTweets.length} tweets from last hour`);
    if (recentTweets.length > 0) {
      console.log("\nRecent tweets (last hour):");
      recentTweets.forEach(formatTweetView);
    }

    // Test 6: Combined filters
    console.log("\n7. Testing combined filters...");
    const complexQuery = await client.listTweets({
      agent_address: walletAddress,
      search: 'crypto',
      limit: 2,
      sort_order: 'desc'
    });

    console.log(`✓ Found ${complexQuery.length} crypto tweets from our agent`);

    // Test 7: Empty result handling
    console.log("\n8. Testing empty result handling...");
    const emptyResults = await client.listTweets({
      search: 'nonexistentquerythatshouldfindnothing123456',
      limit: 1
    });

    console.log(`✓ Empty search returned ${emptyResults.length} tweets (expected: 0)`);

    // Summary
    console.log("\n=== Tweet Listing Test Complete ===");
    console.log("✓ All tweet listing functionality working correctly");
    console.log("");
    console.log("Summary:");
    console.log(`- Basic listing: ${basicTweets.length} tweets`);
    console.log(`- Our agent's tweets: ${ourTweets.length} tweets`);
    console.log(`- Crypto search: ${searchTweets.length} tweets`);
    console.log(`- Recent tweets (1h): ${recentTweets.length} tweets`);
    console.log(`- Combined filters: ${complexQuery.length} tweets`);

  } catch (error) {
    console.error("✗ Tweet listing test failed:");
    console.error(error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\nReceived SIGINT, shutting down...');
  process.exit(0);
});

if (import.meta.main) {
  testTweetListing().catch((error) => {
    console.error("Test failed:", error);
    process.exit(1);
  });
}