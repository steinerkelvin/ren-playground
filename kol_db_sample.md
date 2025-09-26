# KOL Database Sample Data

This document contains sample data from the `kol_database_latest.db` SQLite database, which tracks Key Opinion Leaders (KOLs) in the cryptocurrency space along with their social media activity and coin price data.

## Database Schema Overview

The database contains 5 main tables:
- `kol_users` - Information about tracked KOL accounts
- `tweets` - Tweet content and engagement metrics
- `tracked_coins` - Cryptocurrency data being monitored
- `coin_price_history` - Historical price tracking
- `user_following` - Following relationships between users

## Sample Data

### KOL Users (`kol_users`)

| username | display_name | follower_count | following_count | tweet_count | is_active |
|----------|--------------|----------------|-----------------|-------------|-----------|
| potus46archive | Biden Presidential Archive | NULL | NULL | NULL | 1 |
| cryptocevo | cevo | 387553 | 661 | 49166 | 1 |
| jacobcryptobury | NULL | NULL | NULL | NULL | 1 |
| dustybc | DUSTY&PERRYCROOKE | 17 | 41 | 40 | 1 |
| cryptoweno | NULL | 0 | 0 | 0 | 1 |

### Tweets (`tweets`)

| id | username | text | retweet_count | like_count | is_prediction |
|----|----------|------|---------------|------------|---------------|
| 1950628379159621957 | elonmusk | What matters is solving the limiting factor | 3054 | 20147 | NULL |
| 1950614816563057132 | elonmusk | Grok Heavy subscribers also get priority on all Grok beta releases for other products | 2794 | 11952 | NULL |
| 1950614161085645089 | elonmusk | True. Each will be in beta until ready for wide release. Upgraded Ani and Rudi coming too. | 3183 | 15452 | NULL |

### Tracked Coins (`tracked_coins`)

| symbol | name | current_price | market_cap | price_change_percentage_24h |
|--------|------|---------------|------------|----------------------------|
| BTC | Bitcoin | 113040.0 | 2252172314271.52 | -0.119844739032978 |
| ETH | Ethereum | 4165.79 | 502541106059.035 | -0.920672281977169 |
| TORUS | Torus | 0.163189 | 11190792.0786586 | -0.275844279226184 |
| SOL | Solana | 211.99 | 115229029667.615 | -3.32778169027498 |

### Coin Price History (`coin_price_history`)

| symbol | price | timestamp |
|--------|-------|-----------|
| TORUS | 0.163189 | 2025-09-24T14:10:47.472260 |
| SOL | 211.99 | 2025-09-24T14:10:47.465113 |
| ETH | 4165.79 | 2025-09-24T14:10:47.458143 |
| BTC | 113040.0 | 2025-09-24T14:10:47.447436 |
| TORUS | 0.163063 | 2025-09-24T14:08:25.528198 |

### User Following (`user_following`)

| follower_username | following_username | following_display_name | following_follower_count |
|-------------------|-------------------|----------------------|--------------------------|
| elonmusk | carolletta | Carolina Delgado | 9341 |
| elonmusk | roman_grachev1 | Roman Grachev | 10334 |
| elonmusk | dodresponse | DOD Rapid Response | 206848 |
| elonmusk | deptofdefense | Department of Defense 🇺🇸 | 6694109 |
| elonmusk | papitrumpo | il Donaldo Trumpo | 1672515 |

## Database Statistics

- **File size**: 215 MB
- **SQLite version**: 3.40.1
- **Total pages**: 55,162
- **Last modified**: September 24, 2025

## Key Features

1. **KOL Tracking**: Monitors influential cryptocurrency personalities and their social media metrics
2. **Tweet Analysis**: Stores tweet content with engagement metrics (retweets, likes, replies)
3. **Price Correlation**: Links social media activity with cryptocurrency price movements
4. **Social Network**: Tracks following relationships to understand influence networks
5. **Historical Data**: Maintains price history for trend analysis

## Use Cases

- Sentiment analysis of cryptocurrency influencers
- Correlation studies between social media activity and price movements
- Network analysis of crypto Twitter influence
- Automated trading signals based on KOL activity
- Social media engagement tracking for marketing insights