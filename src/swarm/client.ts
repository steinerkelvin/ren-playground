import ky, { HTTPError } from "ky";
import type { SwarmAuth } from "./auth.js";

export interface APITweet {
  tweet_id: string;
  author_twitter_username: string;
  full_text: string;
  tweet_timestamp: string; // RFC3339
  url: string;
  tweet_type: string;
  raw_json: string;
}

export interface TweetView {
  id: number;
  tweet_id: string;
  author_twitter_username: string;
  author_twitter_user_id?: string | null;
  full_text: string;
  tweet_timestamp: string;
  url: string;
  tweet_type: string;
  raw_json: string;
  inserted_at: string;
  inserted_by_address: string;
  conversation_id?: string | null;
  hashtags?: string[] | null;
  media?: any[] | null;
  mentions?: string[] | null;
  quoted_status_id?: string | null;
  quoted_status_permalink?: string | null;
  reply_to_status_id?: string | null;
  reply_to_username?: string | null;
  retweet_count?: number | null;
  like_count?: number | null;
  reply_count?: number | null;
  quote_count?: number | null;
  bookmark_count?: number | null;
  view_count?: number | null;
}

export interface ListTweetsParams {
  agent_address?: string;
  from?: string; // RFC3339 timestamp
  to?: string; // RFC3339 timestamp
  limit?: number;
  offset?: number;
  search?: string;
  sort_order?: "asc" | "desc";
}

export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

interface RetryOptions {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
}

export class SwarmClient {
  private client: typeof ky;
  private auth: SwarmAuth;
  private retryOptions: RetryOptions;

  constructor(
    auth: SwarmAuth,
    baseUrl: string = "https://memory.sension.torus.directory"
  ) {
    this.auth = auth;
    this.retryOptions = {
      maxRetries: 4,
      baseDelay: 1000, // 1 second
      maxDelay: 30000, // 30 seconds
    };

    this.client = ky.create({
      prefixUrl: baseUrl,
      timeout: 30000,
      headers: {
        "Content-Type": "application/json",
      },
      hooks: {
        beforeRequest: [
          async (request) => {
            const token = await this.auth.authenticate();
            request.headers.set("Authorization", `Bearer ${token}`);
          },
        ],
        afterResponse: [
          (request, options, response) => {
            this.logRequest(request, response);
            return response;
          },
        ],
      },
    });
  }

  async insertTweet(tweet: APITweet): Promise<TweetView> {
    return this.executeWithRetry(async () => {
      const response = await this.client.post("api/tweets/insert", {
        json: tweet,
      });
      return response.json<TweetView>();
    });
  }

  async listTweets(params?: ListTweetsParams): Promise<TweetView[]> {
    return this.executeWithRetry(async () => {
      const searchParams = new URLSearchParams();

      if (params) {
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            searchParams.append(key, value.toString());
          }
        });
      }

      const url = searchParams.toString()
        ? `api/tweets/list?${searchParams.toString()}`
        : "api/tweets/list";

      const response = await this.client.get(url);
      return response.json<TweetView[]>();
    });
  }

  async insertTweetsBatch(
    tweets: APITweet[]
  ): Promise<{ results: TweetView[]; errorIds: string[] }> {
    const results: TweetView[] = [];
    const errorIds: string[] = [];
    const batchSize = 4;

    // Process tweets in chunks of 4
    for (let i = 0; i < tweets.length; i += batchSize) {
      const chunk = tweets.slice(i, i + batchSize);

      // Process this chunk in parallel
      const chunkPromises = chunk.map(async (tweet) => {
        try {
          const result = await this.insertTweet(tweet);
          return { success: true, result, tweetId: tweet.tweet_id } as const;
        } catch (error) {
          return { success: false, error, tweetId: tweet.tweet_id } as const;
        }
      });

      const chunkResults = await Promise.allSettled(chunkPromises);

      // Process the results from this chunk
      for (const promiseResult of chunkResults) {
        if (promiseResult.status === "fulfilled") {
          const { success, result, tweetId, error } = promiseResult.value;
          if (success) {
            results.push(result);
          } else {
            errorIds.push(tweetId);
            console.error(`Error inserting tweet ${tweetId}:`, error);
          }
        } else {
          // This should rarely happen as we're catching errors in the inner promises
          console.error(`Unexpected promise rejection:`, promiseResult.reason);
        }
      }
    }

    return { results, errorIds };
  }

  private async executeWithRetry<T>(operation: () => Promise<T>): Promise<T> {
    let lastError: Error;
    let delay = this.retryOptions.baseDelay;

    for (let attempt = 0; attempt <= this.retryOptions.maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (attempt === this.retryOptions.maxRetries) {
          break;
        }

        if (error instanceof HTTPError) {
          if (error.response.status === 429) {
            // Rate limited - check for retry-after header
            const retryAfter = error.response.headers.get("retry-after");
            const waitTime = retryAfter ? parseInt(retryAfter) * 1000 : 5000; // Default 5 seconds
            console.log(
              `Rate limit hit, backing off ${waitTime / 1000} seconds...`
            );
            await this.sleep(waitTime);
            continue;
          }

          if (error.response.status === 401) {
            // Unauthorized - clear token and retry
            console.log("Authentication expired, refreshing token...");
            this.auth.clearToken();
            await this.sleep(delay);
            delay = Math.min(delay * 2, this.retryOptions.maxDelay);
            continue;
          }

          if (error.response.status >= 400 && error.response.status < 500) {
            // Client error - don't retry
            throw error;
          }
        }

        // Network or server error - retry with exponential backoff
        console.log(
          `Retry attempt ${attempt + 1}/${
            this.retryOptions.maxRetries
          } after ${delay}ms...`
        );
        await this.sleep(delay);
        delay = Math.min(delay * 2, this.retryOptions.maxDelay);
      }
    }

    throw lastError!;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private logRequest(request: Request, response: Response): void {
    const status = response.status;

    if (status >= 400) {
      const timestamp = new Date().toISOString();
      const method = request.method;
      const url = request.url;
      console.error(
        `[${timestamp}] Request failed: ${method} ${url} - ${status} ${response.statusText}`
      );
    }
  }
}
