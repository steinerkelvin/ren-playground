#!/usr/bin/env bun
import { Database } from "bun:sqlite";
import { SwarmAuth } from "./auth.js";
import { SwarmClient } from "./client.js";
import { TweetMapper, type DBTweet } from "./mapper.js";
import { ProgressTracker } from "./progress.js";

interface Config {
  dbPath: string;
  apiBaseUrl: string;
  batchSize: number;
  progressFile: string;
}

const DEFAULT_CONFIG: Config = {
  dbPath: "./data/kol_database_latest.db",
  apiBaseUrl: "https://memory.sension.torus.directory",
  batchSize: 100,
  progressFile: "./progress.json",
};

async function main() {
  const config = { ...DEFAULT_CONFIG };

  console.log("=== Tweet Insertion to Swarm Memory ===");
  console.log(`Database: ${config.dbPath}`);
  console.log(`API: ${config.apiBaseUrl}`);
  console.log(`Batch size: ${config.batchSize}`);
  console.log("");

  // Initialize components
  const db = new Database(config.dbPath, { readonly: true });
  const auth = new SwarmAuth(config.apiBaseUrl);
  const client = new SwarmClient(auth, config.apiBaseUrl);
  const progress = new ProgressTracker(config.progressFile);

  try {
    // Acquire lock to prevent concurrent runs
    await progress.acquireLock();
    console.log(`[${new Date().toISOString()}] Starting tweet insertion...`);

    if (!progress.isFirstRun()) {
      console.log(`Resuming from last processed ID: ${progress.getLastProcessedId()}`);
      console.log(`Previously processed: ${progress.getTotalProcessed()} tweets`);
      console.log(`Previous errors: ${progress.getTotalErrors()}`);
    }

    // Get total count for progress reporting
    const totalCountQuery = db.prepare("SELECT COUNT(*) as count FROM tweets");
    const totalCount = totalCountQuery.get() as { count: number };
    console.log(`Total tweets in database: ${totalCount.count.toLocaleString()}`);

    // Prepare batch query
    const batchQuery = db.prepare(`
      SELECT
        id, username, text, created_at, retweet_count, like_count,
        reply_count, quote_count, is_retweet, original_tweet_id,
        raw_data, scraped_at, is_prediction
      FROM tweets
      WHERE id > ?
      ORDER BY id
      LIMIT ?
    `);

    let processedInSession = 0;
    let errorsInSession = 0;
    let currentBatch = 1;
    let lastProcessedId = progress.getLastProcessedId();
    const sessionStartTime = Date.now();

    while (true) {
      // Fetch next batch
      const dbTweets = batchQuery.all(lastProcessedId, config.batchSize) as DBTweet[];

      if (dbTweets.length === 0) {
        console.log("No more tweets to process!");
        break;
      }

      console.log(`[${new Date().toISOString()}] Processing batch ${currentBatch} (${dbTweets.length} tweets)...`);

      // Log some stats about this batch
      TweetMapper.logMappingStats(dbTweets);

      // Transform tweets to API format
      const apiTweets = TweetMapper.mapBatchToAPITweets(dbTweets);

      // Validate tweets before sending
      const invalidTweets: string[] = [];
      for (const tweet of apiTweets) {
        const validation = TweetMapper.validateAPITweet(tweet);
        if (!validation.valid) {
          console.error(`Invalid tweet ${tweet.tweet_id}:`, validation.errors.join(", "));
          invalidTweets.push(tweet.tweet_id);
        }
      }

      // Filter out invalid tweets
      const validTweets = apiTweets.filter(tweet => !invalidTweets.includes(tweet.tweet_id));

      if (validTweets.length !== apiTweets.length) {
        console.warn(`Skipping ${invalidTweets.length} invalid tweets from this batch`);
      }

      // Send batch to API
      const { results, errorIds } = await client.insertTweetsBatch(validTweets);

      // Calculate success/failure counts
      const successCount = results.length;  // All returned results are successes
      const failureCount = errorIds.length;

      // Update progress
      const lastTweetId = dbTweets[dbTweets.length - 1]?.id;
      if (!lastTweetId) {
        throw new Error("No tweets in batch - this should never happen");
      }

      progress.updateProgress(lastTweetId, successCount, [...invalidTweets, ...errorIds]);

      // Update session counters
      processedInSession += successCount;
      errorsInSession += failureCount + invalidTweets.length;
      lastProcessedId = lastTweetId;

      console.log(`Batch ${currentBatch} complete: ${successCount} successful, ${failureCount + invalidTweets.length} failed`);

      // Calculate and report insertion speed
      const elapsedMinutes = (Date.now() - sessionStartTime) / (1000 * 60);
      const opsPerMinute = elapsedMinutes > 0 ? Math.round(processedInSession / elapsedMinutes) : 0;

      // Progress report
      const totalProcessed = progress.getTotalProcessed();
      const progressPercent = ((totalProcessed / totalCount.count) * 100).toFixed(2);
      console.log(`Overall progress: ${totalProcessed.toLocaleString()}/${totalCount.count.toLocaleString()} (${progressPercent}%)`);
      console.log(`Session speed: ${opsPerMinute} ops/min (${processedInSession} successful in ${elapsedMinutes.toFixed(1)} min)`);

      currentBatch++;
    }

    const finalElapsedMinutes = (Date.now() - sessionStartTime) / (1000 * 60);
    const finalOpsPerMinute = finalElapsedMinutes > 0 ? Math.round(processedInSession / finalElapsedMinutes) : 0;

    console.log("");
    console.log("=== Insertion Complete ===");
    console.log(`Session processed: ${processedInSession.toLocaleString()}`);
    console.log(`Session errors: ${errorsInSession.toLocaleString()}`);
    console.log(`Session duration: ${finalElapsedMinutes.toFixed(1)} minutes`);
    console.log(`Average speed: ${finalOpsPerMinute} ops/min`);
    console.log(`Total processed: ${progress.getTotalProcessed().toLocaleString()}`);
    console.log(`Total errors: ${progress.getTotalErrors().toLocaleString()}`);

    if (progress.getTotalErrors() > 0) {
      console.log("\n=== Error Summary ===");
      const errorIds = progress.getErrorIds();
      console.log(`Total error IDs: ${errorIds.length}`);
      console.log("First 10 error IDs:", errorIds.slice(0, 10).join(", "));
    }

    // Generate and save final report
    const report = progress.generateReport();
    console.log("\n" + report);

  } catch (error) {
    console.error("Fatal error during tweet insertion:", error);
    process.exit(1);
  } finally {
    // Cleanup
    await progress.cleanup();
    db.close();
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nReceived SIGINT, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\nReceived SIGTERM, shutting down gracefully...');
  process.exit(0);
});

// Run the script
if (import.meta.main) {
  main().catch((error) => {
    console.error("Unhandled error:", error);
    process.exit(1);
  });
}