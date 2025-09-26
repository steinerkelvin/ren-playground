import type { APITweet } from "./client.js";

export interface DBTweet {
  id: string;
  username: string;
  text: string;
  created_at: string;
  retweet_count: number;
  like_count: number;
  reply_count: number;
  quote_count: number;
  is_retweet: boolean;
  original_tweet_id: string | null;
  raw_data: string | null;
  scraped_at: string;
  is_prediction: boolean | null;
}

export class TweetMapper {
  static mapToAPITweet(dbTweet: DBTweet): APITweet {
    return {
      tweet_id: dbTweet.id,
      author_twitter_username: dbTweet.username,
      full_text: dbTweet.text,
      tweet_timestamp: this.convertToRFC3339(dbTweet.created_at),
      url: this.constructTwitterUrl(dbTweet.username, dbTweet.id),
      tweet_type: dbTweet.is_retweet ? "retweet" : "post",
      raw_json: dbTweet.raw_data || "{}",
    };
  }

  static mapBatchToAPITweets(dbTweets: DBTweet[]): APITweet[] {
    return dbTweets.map(tweet => this.mapToAPITweet(tweet));
  }

  private static convertToRFC3339(dateString: string): string {
    try {
      // Handle various date formats that might be in the database
      const date = new Date(dateString);

      if (isNaN(date.getTime())) {
        throw new Error(`Invalid date: ${dateString}`);
      }

      return date.toISOString();
    } catch (error) {
      console.warn(`Failed to convert date '${dateString}' to RFC3339:`, error);
      // Fallback to current date if parsing fails
      return new Date().toISOString();
    }
  }

  private static constructTwitterUrl(username: string, tweetId: string): string {
    // Remove @ symbol if present in username
    const cleanUsername = username.replace(/^@/, "");
    return `https://x.com/${cleanUsername}/status/${tweetId}`;
  }

  static validateAPITweet(tweet: APITweet): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!tweet.tweet_id || typeof tweet.tweet_id !== "string") {
      errors.push("tweet_id is required and must be a string");
    }

    if (!tweet.author_twitter_username || typeof tweet.author_twitter_username !== "string") {
      errors.push("author_twitter_username is required and must be a string");
    }

    if (!tweet.full_text || typeof tweet.full_text !== "string") {
      errors.push("full_text is required and must be a string");
    }

    if (!tweet.tweet_timestamp || typeof tweet.tweet_timestamp !== "string") {
      errors.push("tweet_timestamp is required and must be a string");
    } else {
      // Validate RFC3339 format
      const date = new Date(tweet.tweet_timestamp);
      if (isNaN(date.getTime())) {
        errors.push("tweet_timestamp must be a valid RFC3339 date");
      }
    }

    if (!tweet.url || typeof tweet.url !== "string") {
      errors.push("url is required and must be a string");
    }

    if (!tweet.tweet_type || typeof tweet.tweet_type !== "string") {
      errors.push("tweet_type is required and must be a string");
    }

    if (typeof tweet.raw_json !== "string") {
      errors.push("raw_json must be a string");
    } else {
      try {
        JSON.parse(tweet.raw_json);
      } catch {
        errors.push("raw_json must be valid JSON string");
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  static logMappingStats(dbTweets: DBTweet[]): void {
    const stats = {
      total: dbTweets.length,
      retweets: dbTweets.filter(t => t.is_retweet).length,
      predictions: dbTweets.filter(t => t.is_prediction === true).length,
      withRawData: dbTweets.filter(t => t.raw_data && t.raw_data !== "{}").length,
    };

    console.log(`Mapping stats:`, {
      ...stats,
      regularTweets: stats.total - stats.retweets,
      withoutRawData: stats.total - stats.withRawData,
    });
  }
}