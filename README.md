# Live News Stream Platform with Convex

A complete backend system for live news data streaming with **Convex** real-time database and intelligent processing, plus a minimal Next.js frontend. This platform ingests RSS feeds, processes them with smart tagging, summarization, deduplication, and bias detection, and provides real-time streaming capabilities.

## 🎯 Features

### Backend (Convex + Express)
- **Real-time Database**: Convex provides instant real-time updates to all connected clients
- **RSS Ingestion**: Automated fetching from multiple RSS feeds every 5 minutes via Convex cron jobs
- **Smart Tagging**: NLP-powered tag extraction using TF-IDF (top 5 tags per article)
- **Summarization**: Automatic 3-sentence summaries using node-summarizer
- **Deduplication**: Intelligent article deduplication with canonical IDs
- **Bias Detection**: Sentiment analysis with averaged scores for bias highlighting
- **Classification**: Market, industry, and sector categorization
- **Full-text Search**: Built-in search across article titles and content
- **Storage**: Convex managed database with optimized indexes
- **No Caching Needed**: Convex provides sub-100ms queries out of the box
- **Automatic Scaling**: Convex handles all scaling automatically
- **REST API**: Comprehensive filtering and search capabilities
- **Rate Limiting**: Built-in API monetization features

### Frontend (Next.js + Convex React)
- **Real-time Updates**: Automatic updates via Convex subscriptions (no WebSockets needed)
- **Advanced Filtering**: Filter by market, industry, sector, and tags
- **Full-text Search**: Search articles by title or content
- **Responsive Design**: Clean, modern UI that works on all devices
- **Live Statistics**: Real-time stats on articles and sentiment
- **Connection Status**: Always connected with Convex's reliable infrastructure

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   RSS Feeds     │───▶│   Convex        │◄──▶│   Frontend      │
│                 │    │   Functions     │    │                 │
│ • CNN           │    │                 │    │ • Real-time UI  │
│ • NYT           │    │ • Actions       │    │ • Search        │
│ • WSJ           │    │ • Mutations     │    │ • Filtering     │
│ • Reuters       │    │ • Queries       │    │ • Auto-updates  │
│ • Bloomberg     │    │ • Cron Jobs     │    │                 │
└─────────────────┘    │ • Schema        │    └─────────────────┘
                       │                 │
                       └─────────────────┘
                               │
                               ▼
                    ┌─────────────────┐
                    │   Express API   │
                    │                 │
                    │ • Rate Limiting │
                    │ • REST Endpoints│
                    │ • Error Handling│
                    └─────────────────┘
```

## 📦 Tech Stack

### Backend
- **Runtime**: Node.js 16+
- **Database**: Convex (real-time, managed database)
- **Functions**: Convex Actions, Mutations, Queries
- **Scheduling**: Convex Cron Jobs (every 5 minutes)
- **API Framework**: Express.js (for REST endpoints)
- **RSS Parsing**: rss-parser
- **NLP**: natural (TF-IDF, Sentiment Analysis)
- **Summarization**: node-summarizer
- **Security**: helmet, cors, rate limiting

### Frontend
- **Framework**: Next.js 14
- **Language**: JavaScript (ES6+)
- **Real-time**: Convex React hooks
- **Styling**: CSS Modules

## 🚀 Quick Start

### Prerequisites
- Node.js 16+ 
- Convex account (free at [convex.dev](https://convex.dev))

### Installation

1. **Clone and Setup**
```bash
cd News-Stream-Backend-V4
npm install
cd frontend && npm install && cd ..
```

2. **Initialize Convex (Automated)**
```bash
node setup-convex.js
```

**OR Manual Setup:**
```bash
npx convex dev
# Follow the prompts to create your Convex deployment
# Update CONVEX_URL in .env and frontend/.env.local
```

3. **Start Services**
```bash
# Start backend (includes Convex dev)
npm run dev

# Start frontend (in another terminal)
cd frontend && npm run dev
```

4. **Access the Application**
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001/api/news
- Convex Dashboard: https://dashboard.convex.dev

## ⚙️ Configuration

### Environment Variables

**Backend (.env)**
```bash
# Convex
CONVEX_URL=https://your-deployment.convex.cloud

# Server
PORT=3001
NODE_ENV=development

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

**Frontend (.env.local)**
```bash
NEXT_PUBLIC_API_BASE=http://localhost:3001/api
NEXT_PUBLIC_CONVEX_URL=https://your-deployment.convex.cloud
```

## 📊 API Documentation

### Endpoints

#### `GET /api/news`
Retrieve filtered news articles
- `market`, `industry`, `sector` - Filter parameters
- `tags` - Comma-separated tags
- `limit` - Number of articles (default: 50)
- `cursor` - Pagination cursor

#### `GET /api/search`
Search articles by title or content
- `q` - Search term (minimum 2 characters)
- Filter parameters same as `/api/news`

#### `GET /api/filters`
Get available filter options

#### `GET /api/stats`
System statistics and metrics

#### `POST /api/process-rss`
Manually trigger RSS processing

#### `GET /api/health`
Health check endpoint

### Convex Functions

#### Queries (Real-time)
- `articles:getArticles` - Get filtered articles
- `articles:searchArticles` - Search functionality
- `articles:getFilterOptions` - Available filters
- `articles:getStats` - System statistics

#### Actions (Server-side)
- `rssProcessor:processRSSFeeds` - Process RSS feeds
- `rssProcessor:triggerRSSProcessing` - Manual trigger

## 🔧 Development

### Running in Development Mode
```bash
# Backend with Convex dev server
npm run dev

# Frontend with auto-reload
cd frontend && npm run dev
```

### Convex Functions
All database operations are handled by Convex functions in the `/convex` directory:

- `schema.ts` - Database schema definition
- `articles.ts` - Article queries and mutations
- `rssProcessor.ts` - RSS processing actions
- `crons.ts` - Scheduled tasks

### Adding New RSS Feeds
Edit `convex/crons.ts` and `convex/rssProcessor.ts` to add new feed URLs.

### Customizing Classification
Edit the `classifications` object in `convex/rssProcessor.ts`.

## 🚀 Deployment

### Production Deployment

#### Convex (Automatic)
```bash
# Deploy to production
npx convex deploy

# Your functions and schema are automatically deployed
# Cron jobs start running immediately
```

#### Backend (Node.js)
```bash
# Deploy to your preferred platform (Vercel, Railway, Render, etc.)
# Make sure to set CONVEX_URL environment variable
```

#### Frontend (Vercel - Recommended)
```bash
cd frontend
vercel --prod
# Set NEXT_PUBLIC_CONVEX_URL environment variable
```

### Environment Variables for Production
```bash
NODE_ENV=production
CONVEX_URL=https://your-production-deployment.convex.cloud
RATE_LIMIT_MAX_REQUESTS=1000
```

## 📈 Scaling and Performance

### Convex Benefits
- **Automatic Scaling**: Zero configuration scaling to millions of users
- **Sub-100ms Queries**: Faster than traditional databases
- **Real-time by Default**: No WebSocket setup needed
- **ACID Transactions**: Strong consistency guarantees
- **Edge Deployment**: Global edge network for low latency

### Monitoring
- **Convex Dashboard**: Built-in monitoring, logs, and metrics
- **Function Performance**: Automatic performance tracking
- **Error Handling**: Comprehensive error reporting

## 🔍 Features Deep Dive

### Real-time Updates with Convex
Unlike traditional WebSocket implementations, Convex provides:
- **Automatic Reconnection**: No connection drops
- **Optimistic Updates**: Instant UI updates
- **Offline Support**: Works offline with automatic sync
- **No State Management**: Convex handles all caching and state

### Deduplication Algorithm
1. **Canonical ID Generation**: MD5 hash of tokenized, sorted title
2. **Automatic Merging**: Duplicate articles combined with all sources
3. **Bias Detection**: Sentiment averaging across different sources

### Smart Tagging
- **TF-IDF Analysis**: Extract most relevant terms
- **Real-time Processing**: Tags updated instantly
- **Search Integration**: Tags are searchable

### Classification System
Financial focus with markets, industries, and sectors:
- **Markets**: Stock, Bond, Commodity, Forex, Crypto
- **Industries**: Technology, Finance, Healthcare, Energy, etc.
- **Sectors**: Banking, Software, Pharmaceuticals, etc.

## 🛡️ Security Features

- **Convex Security**: Built-in authentication and authorization ready
- **Rate Limiting**: API abuse prevention
- **Input Validation**: Automatic input sanitization
- **HTTPS Only**: Secure communication
- **Environment Variables**: Secure configuration

## 📝 Future Enhancements

### Near-term
- [ ] User authentication (Convex Auth)
- [ ] Personal article bookmarks
- [ ] Custom RSS feed management
- [ ] Advanced analytics dashboard
- [ ] Email notifications
- [ ] Mobile app with Convex sync

### Long-term
- [ ] Machine learning classification
- [ ] Multi-language support
- [ ] Enterprise SSO integration
- [ ] Advanced bias detection
- [ ] API marketplace integration

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Test with Convex dev environment
4. Submit a pull request

## 📄 License

This project is licensed under the ISC License.

## 🆘 Support

For issues and support:
1. Check Convex documentation: [docs.convex.dev](https://docs.convex.dev)
2. Review this documentation
3. Check system health at `/api/health`
4. Monitor Convex dashboard for function logs

## 📊 System Requirements

### Development
- **CPU**: 2+ cores
- **RAM**: 4GB
- **Storage**: 5GB
- **Network**: Broadband internet (for Convex)

### Production
- **Convex**: Handles all database scaling automatically
- **Backend**: Any Node.js hosting (Vercel, Railway, Render)
- **Frontend**: Static hosting (Vercel, Netlify)

## 🔧 Troubleshooting

### Common Issues

**Convex Connection Issues**
- Check `CONVEX_URL` is set correctly
- Verify internet connection
- Check Convex dashboard for deployment status

**RSS Processing Not Working**
- Check Convex cron jobs in dashboard
- Manually trigger with `POST /api/process-rss`
- Review function logs in Convex dashboard

**Real-time Updates Not Working**
- Verify Convex URL in frontend environment
- Check browser dev tools for connection errors
- Ensure Convex client is properly initialized

---

**Built with ❤️ using Convex for real-time financial news processing**

## 🌟 Why Convex?

This implementation uses Convex because it:
- ✅ **Eliminates complexity**: No database setup, no WebSocket management, no caching layer
- ✅ **Scales automatically**: From prototype to millions of users
- ✅ **Real-time by default**: Every query is automatically reactive
- ✅ **Developer friendly**: TypeScript support, excellent debugging, great docs
- ✅ **Production ready**: Built-in monitoring, logging, and error handling