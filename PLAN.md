# Plan: Insert KOL Database Tweets into Prediction Swarm Memory

## Context

We have a SQLite database (`data/kol_database_latest.db`) containing Key Opinion Leader (KOL) data from cryptocurrency Twitter. This includes:

- **tweets table**: Tweet content and engagement metrics
- **kol_users table**: Information about tracked KOL accounts
- **tracked_coins table**: Cryptocurrency data being monitored
- **coin_price_history table**: Historical price tracking
- **user_following table**: Following relationships between users

The Prediction Swarm Memory API (<https://memory.sension.torus.directory>) provides endpoints to insert this data for analysis and prediction tracking.

Docs: <https://memory.sension.torus.directory/docs>
OpenAPI: <https://memory.sension.torus.directory/docs/api.json>

## API Information

### Tweet Insertion Endpoint

- **URL**: `POST /api/tweets/insert`
- **Required Fields**:
  - `author_twitter_username`: string
  - `full_text`: string
  - `raw_json`: string (JSON)
  - `tweet_id`: string
  - `tweet_timestamp`: string (RFC3339)
  - `tweet_type`: string
  - `url`: string

### Authentication

- Wallet-based authentication using Torus SDK
- Process:
  1. Create challenge token
  2. Sign challenge message
  3. Verify signature
  4. Receive session token
  5. Use session token in Authorization header

## Implementation Plan

### Project Structure

```
src/
├── swarm/
│   ├── auth.ts           # Torus SDK authentication
│   ├── client.ts         # API client with ky
│   ├── mapper.ts         # Data transformation
│   ├── progress.ts       # JSON file-based progress tracking
│   └── insert-tweets.ts  # Main script
└── index.ts              # Entry point
```

### 1. Authentication Module (`src/swarm/auth.ts`)

- Use Torus SDK to create and sign authentication challenges
- Manage session tokens
- Handle token refresh/expiry

### 2. API Client (`src/swarm/client.ts`)

- Wrapper around ky HTTP client
- Add authentication headers
- Implement retry logic with exponential backoff
- Handle rate limiting (429 responses)
- Log all API interactions

### 3. Data Mapper (`src/swarm/mapper.ts`)

Transform SQLite tweet records to API format:

```typescript
interface DBTweet {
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

interface APITweet {
  tweet_id: string;
  author_twitter_username: string;
  full_text: string;
  tweet_timestamp: string; // RFC3339
  url: string;
  tweet_type: string;
  raw_json: string;
}
```

Mapping:

- `tweet_id`: tweet.id
- `author_twitter_username`: tweet.username
- `full_text`: tweet.text
- `tweet_timestamp`: Convert tweet.created_at to RFC3339
- `url`: Construct as `https://x.com/${username}/status/${id}`
- `tweet_type`: 'retweet' if is_retweet, else 'tweet'
- `raw_json`: tweet.raw_data || '{}'

### 4. Progress Tracking (`src/swarm/progress.ts`)

JSON file structure (`progress.json`):

```json
{
  "lastProcessedId": "1950628379159621957",
  "totalProcessed": 1500,
  "totalErrors": 5,
  "errorIds": ["id1", "id2"],
  "startedAt": "2025-01-24T10:00:00Z",
  "lastUpdatedAt": "2025-01-24T10:15:00Z",
  "locked": false
}
```

Features:

- Simple file locking mechanism (check/set locked flag)
- Save progress after each batch
- Resume from lastProcessedId on restart
- Track failed tweet IDs for retry

### 5. Main Script (`src/swarm/insert-tweets.ts`)

Process flow:

1. Load progress or initialize new
2. Authenticate with Swarm API
3. Connect to SQLite database
4. Query tweets in batches (100 at a time):

   ```sql
   SELECT * FROM tweets
   WHERE id > ?
   ORDER BY id
   LIMIT 100
   ```

5. For each batch:
   - Transform records using mapper
   - Send to API
   - Handle responses
   - Update progress
   - Log status
6. Generate final report

### Console Output Format

```
[2025-01-24 10:00:00] Starting tweet insertion to Swarm Memory...
[2025-01-24 10:00:00] Loading progress from previous run...
[2025-01-24 10:00:01] Resuming from tweet ID: 1950628379159621957
[2025-01-24 10:00:02] Authenticating with Swarm API...
[2025-01-24 10:00:03] Authentication successful
[2025-01-24 10:00:04] Processing batch 1 (100 tweets)...
[2025-01-24 10:00:07] Batch 1 complete: 100 successful, 0 failed
[2025-01-24 10:00:08] Processing batch 2 (100 tweets)...
[2025-01-24 10:00:10] API rate limit hit, backing off 5 seconds...
[2025-01-24 10:00:15] Retrying batch 2...
[2025-01-24 10:00:17] Batch 2 complete: 98 successful, 2 failed
...
[2025-01-24 10:30:00] Insertion complete!
[2025-01-24 10:30:00] Total processed: 5000
[2025-01-24 10:30:00] Total errors: 10
[2025-01-24 10:30:00] Time elapsed: 30 minutes
```

### Error Handling

- Network errors: Exponential backoff retry (1s, 2s, 4s, 8s, max 30s)
- API rate limits: Honor retry-after header or default 5s
- Invalid data: Log and skip, continue with next record
- Authentication expiry: Refresh token automatically
- Script interruption: Save progress and allow resume

### Dependencies

Already installed:

- `@torus-network/sdk`: Wallet authentication
- `ky`: HTTP client

To install:

- `better-sqlite3`: Read KOL database
- `proper-lockfile`: JSON file locking (or implement simple flag-based locking)

### Running the Script

```sh
# Install dependencies
bun install better-sqlite3 proper-lockfile

# Run the insertion script
bun run src/swarm/insert-tweets.ts
```
