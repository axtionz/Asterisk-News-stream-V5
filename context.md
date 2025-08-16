# News Stream Platform - Context Document (Convex Implementation)

## Project Overview
This is a complete live news data streaming platform designed for financial terminals and monetizable news feed APIs. The system uses **Convex** as a real-time backend database with intelligent NLP-powered features for processing RSS feeds.

## System Architecture

### Convex Functions (`convex/` directory)
1. **RSS Processor** (`convex/rssProcessor.ts`)
   - Fetches from multiple RSS sources every 5 minutes via cron jobs
   - Server-side actions handle external API calls
   - Built-in error handling and retry logic

2. **NLP Engine** (within `rssProcessor.ts`)
   - TF-IDF-based tag extraction (top 5 tags)
   - Bayesian sentiment analysis for bias detection
   - Text summarization using node-summarizer

3. **Database Operations** (`convex/articles.ts`)
   - Real-time queries for article retrieval
   - Automatic deduplication via canonical IDs
   - Full-text search capabilities
   - Filter operations (market/industry/sector)

4. **Schema Definition** (`convex/schema.ts`)
   - Strongly typed database schema
   - Optimized indexes for performance
   - Search indexes for full-text search

5. **Scheduled Tasks** (`convex/crons.ts`)
   - Automated RSS processing every 5 minutes
   - Daily cleanup of old articles
   - No external cron setup needed

### Backend API (`server.js`)
1. **Express Server** - Lightweight REST API layer
   - Rate limiting for monetization
   - CORS and security middleware
   - Health check endpoints
   - Connects to Convex for data operations

### Frontend Components (`frontend/`)
1. **Main Interface** (`pages/index.js`)
   - Real-time updates via Convex React hooks
   - Advanced filtering and search
   - Automatic re-rendering on data changes
   - No WebSocket setup needed

2. **Convex Provider** (`pages/_app.js`)
   - Global Convex client setup
   - Real-time connection management
   - Automatic reconnection handling

## Key Features

### Smart Processing
- **Deduplication**: Articles with similar titles are merged, showing all sources
- **Bias Detection**: Sentiment averaging across sources reveals bias
- **Auto-Classification**: ML-powered categorization for financial relevance
- **Smart Tags**: TF-IDF extracts most relevant terms

### Real-time Capabilities
- **WebSocket Streaming**: New articles pushed instantly to clients
- **Connection Monitoring**: Visual indicators for connection status
- **Browser Notifications**: Optional notifications for new articles

### API Design
- **RESTful Endpoints**: Standard HTTP methods with consistent responses
- **Filtering**: Multi-dimensional filtering (market/industry/sector/tags)
- **Pagination**: Efficient pagination for large datasets
- **Rate Limiting**: Built-in API monetization features

## Data Flow

```
RSS Feeds → Parse → NLP Processing → Classification → Deduplication → Storage → Cache → WebSocket Broadcast
```

### Processing Pipeline
1. **Ingestion**: RSS feeds fetched every 5 minutes
2. **Parsing**: Extract title, description, link, publication date
3. **NLP**: Tag extraction, summarization, sentiment analysis
4. **Classification**: Market/industry/sector categorization
5. **Deduplication**: Canonical ID matching and merging
6. **Storage**: MongoDB with Redis caching
7. **Broadcast**: Real-time WebSocket updates

## Database Schema

### Article Collection
```javascript
{
  title: String,           // Article headline
  link: String,            // Original article URL (unique)
  description: String,     // Original article text
  summary: String,         // Generated 3-sentence summary
  pubDate: Date,          // Publication timestamp
  sources: [String],       // Array of source hostnames
  tags: [String],         // TF-IDF extracted tags (max 5)
  market: String,         // Stock/Bond/Commodity/Forex/Crypto
  industry: String,       // Technology/Finance/Healthcare/etc
  sector: String,         // Banking/Software/Pharmaceuticals/etc
  sentiment: Number,      // -1 to 1 sentiment score
  canonicalId: String,    // MD5 hash for deduplication
  createdAt: Date        // System creation timestamp
}
```

### Indexes
- `canonicalId` (unique)
- `pubDate` (descending)
- `market, industry, sector` (compound)
- `tags` (multikey)
- `createdAt` (descending)

## Configuration

### Environment Variables
- **Database**: MongoDB URI, Redis connection
- **Processing**: RSS feeds list, fetch interval, cache TTL
- **API**: Rate limiting, CORS settings
- **WebSocket**: Port configuration

### Scaling Considerations
- **Horizontal**: Multiple backend instances with load balancer
- **Database**: MongoDB replica sets, sharding
- **Cache**: Redis clustering for high availability
- **CDN**: Frontend asset distribution

## Performance Optimizations

### Backend
- **Database Indexes**: Optimized queries for filtering
- **Redis Caching**: Reduced database load for frequent queries
- **Connection Pooling**: MongoDB connection reuse
- **Error Handling**: Graceful degradation for service failures

### Frontend
- **CSS Modules**: Component-scoped styling
- **WebSocket Reconnection**: Automatic reconnection on disconnect
- **Responsive Images**: Optimized loading
- **Code Splitting**: Next.js automatic optimization

## Security Measures
- **Rate Limiting**: Prevents API abuse
- **CORS**: Cross-origin request protection
- **Helmet**: Security headers
- **Input Validation**: Prevents injection attacks
- **Environment Variables**: Secure credential management

## Monitoring Points
- RSS feed fetch success/failure rates
- Article processing pipeline performance
- Database query performance
- WebSocket connection counts
- API endpoint response times
- Cache hit/miss ratios

## Future Enhancement Areas
1. **Advanced NLP**: Transformer models for better understanding
2. **User Management**: Authentication and personalization
3. **Analytics**: Article engagement and trending topics
4. **Mobile App**: Native mobile applications
5. **Enterprise Features**: SSO, custom classifications
6. **ML Pipeline**: Automated model training and deployment

## Error Handling Strategy
- **RSS Failures**: Continue with successful feeds, log failures
- **Database Issues**: Graceful degradation, retry mechanisms
- **Cache Failures**: Direct database fallback
- **WebSocket Disconnections**: Automatic reconnection
- **Processing Errors**: Individual article failures don't stop pipeline

## Testing Strategy
- **Unit Tests**: Core processing functions
- **Integration Tests**: Database and API endpoints
- **Load Tests**: Performance under high traffic
- **End-to-End**: Complete user workflows

This context provides the foundation for understanding, maintaining, and extending the News Stream Platform.