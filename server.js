require('dotenv').config();
const express = require('express');
const { ConvexHttpClient } = require('convex/browser');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const compression = require('compression');
const { processRSSFeeds } = require('./rssProcessor');

const app = express();

// Initialize Convex client
const convexUrl = process.env.CONVEX_URL;
if (!convexUrl) {
  throw new Error('CONVEX_URL environment variable is required. Please set up your Convex deployment.');
}

const convex = new ConvexHttpClient(convexUrl);

// RSS Processing interval (5 minutes for optimal performance)
const RSS_INTERVAL = 5 * 60 * 1000;

// Security and Performance Middleware
app.use(helmet());
app.use(compression());
// CORS configuration - restrictive for production
const corsOptions = {
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://your-domain.com', 'https://www.your-domain.com'] 
    : ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
  optionsSuccessStatus: 200
};
app.use(cors(corsOptions));
app.use(express.json());

// Rate Limiting for API Monetization
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// API Routes using Convex

// Get filtered news articles
app.get('/api/news', async (req, res) => {
  try {
    const { market, industry, sector, tags, limit = 50, cursor } = req.query;
    
    const tagsArray = tags ? tags.split(',') : undefined;
    
    const result = await convex.query("articles:getArticles", {
      market: market !== 'all' ? market : undefined,
      industry: industry !== 'all' ? industry : undefined,
      sector: sector !== 'all' ? sector : undefined,
      tags: tagsArray,
      limit: parseInt(limit),
      cursor: cursor,
    });
    
    res.json({
      articles: result.articles,
      nextCursor: result.nextCursor,
      isDone: result.isDone,
      total: result.articles.length,
    });
    
  } catch (error) {
    console.error('API error:', error.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Enhanced search with advanced filtering and scoring
app.get('/api/search', async (req, res) => {
  try {
    const { 
      q, market, industry, sector, limit = 20, 
      sortBy = 'relevance', minRelevanceScore = 0.1,
      includeRelated = true, semanticBoost = true 
    } = req.query;
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json({ error: 'Search term must be at least 2 characters' });
    }
    
    const results = await convex.query("articles:searchArticles", {
      searchTerm: q,
      market: market !== 'all' ? market : undefined,
      industry: industry !== 'all' ? industry : undefined,
      sector: sector !== 'all' ? sector : undefined,
      limit: parseInt(limit),
      sortBy,
      minRelevanceScore: parseFloat(minRelevanceScore),
      includeRelated: includeRelated === 'true',
      semanticBoost: semanticBoost === 'true',
    });
    
    res.json({
      query: q,
      articles: results,
      total: results.length,
      searchParams: {
        sortBy,
        minRelevanceScore: parseFloat(minRelevanceScore),
        includeRelated: includeRelated === 'true',
        semanticBoost: semanticBoost === 'true'
      }
    });
    
  } catch (error) {
    console.error('Search API error:', error.message);
    res.status(500).json({ error: 'Search failed' });
  }
});

// Advanced semantic search
app.get('/api/semantic-search', async (req, res) => {
  try {
    const { 
      q, searchType = 'general', timeRange = 'all', 
      sentiment = 'all', market, limit = 30 
    } = req.query;
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json({ error: 'Search term must be at least 2 characters' });
    }
    
    const results = await convex.query("articles:semanticSearch", {
      searchTerm: q,
      searchType,
      timeRange,
      sentiment,
      market: market !== 'all' ? market : undefined,
      limit: parseInt(limit),
    });
    
    res.json({
      query: q,
      articles: results,
      total: results.length,
      searchType,
      timeRange,
      sentiment,
      timestamp: Date.now(),
    });
    
  } catch (error) {
    console.error('Semantic search API error:', error.message);
    res.status(500).json({ error: 'Semantic search failed' });
  }
});

// Get related articles
app.get('/api/related/:articleId', async (req, res) => {
  try {
    const { articleId } = req.params;
    const { limit = 10 } = req.query;
    
    const results = await convex.query("articles:getRelatedArticles", {
      articleId,
      limit: parseInt(limit),
    });
    
    res.json({
      articleId,
      relatedArticles: results,
      total: results.length,
    });
    
  } catch (error) {
    console.error('Related articles API error:', error.message);
    res.status(500).json({ error: 'Failed to fetch related articles' });
  }
});

// Get available filter options
app.get('/api/filters', async (req, res) => {
  try {
    const filters = await convex.query("articles:getFilterOptions");
    res.json(filters);
  } catch (error) {
    console.error('Filters API error:', error.message);
    res.status(500).json({ error: 'Failed to fetch filters' });
  }
});

// Get latest articles (for real-time polling fallback)
app.get('/api/latest', async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    
    const articles = await convex.query("articles:getLatestArticles", {
      limit: parseInt(limit),
    });
    
    res.json({
      articles,
      timestamp: Date.now(),
    });
    
  } catch (error) {
    console.error('Latest articles API error:', error.message);
    res.status(500).json({ error: 'Failed to fetch latest articles' });
  }
});

// Get statistics
app.get('/api/stats', async (req, res) => {
  try {
    const stats = await convex.query("articles:getStats");
    res.json(stats);
  } catch (error) {
    console.error('Stats API error:', error.message);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// Manual RSS processing trigger (for testing)
app.post('/api/process-rss', async (req, res) => {
  try {
    const result = await processRSSFeeds(convex);
    res.json({
      message: 'RSS processing completed',
      result,
    });
  } catch (error) {
    console.error('RSS processing error:', error.message);
    res.status(500).json({ error: 'Failed to process RSS feeds' });
  }
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    // Test Convex connection by making a simple query
    await convex.query("articles:getStats");
    
    res.json({ 
      status: 'healthy', 
      timestamp: new Date().toISOString(),
      convex: 'connected',
      version: '2.0.0-convex'
    });
  } catch (error) {
    res.status(503).json({ 
      status: 'unhealthy', 
      timestamp: new Date().toISOString(),
      convex: 'disconnected',
      error: error.message
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Start server
const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`🚀 News Stream Backend (Convex) running on port ${PORT}`);
  console.log(`📡 API available at http://localhost:${PORT}/api/news`);
  console.log(`❤️ Health check: http://localhost:${PORT}/api/health`);
  console.log(`🔗 Convex URL: ${convexUrl}`);
  
  // Start RSS processing immediately and then on interval
  console.log('🔄 Starting initial RSS processing...');
  processRSSFeeds(convex).then(result => {
    console.log(`✅ Initial RSS processing completed: ${result.processed} articles processed, ${result.errors} errors`);
  }).catch(error => {
    console.error('❌ Initial RSS processing failed:', error.message);
  });
  
  // Set up interval for RSS processing with retry logic
  const rssInterval = setInterval(async () => {
    const timestamp = new Date().toLocaleTimeString();
    console.log(`⏰ [${timestamp}] Scheduled RSS processing starting...`);
    
    try {
      const result = await processRSSFeeds(convex);
      if (result.processed > 0) {
        console.log(`✅ [${timestamp}] RSS processing completed: ${result.processed} new articles, ${result.errors} errors`);
      } else {
        console.log(`📰 [${timestamp}] RSS processing completed: No new articles found`);
      }
    } catch (error) {
      console.error(`❌ [${timestamp}] Scheduled RSS processing failed:`, error.message);
      console.log(`🔄 [${timestamp}] Will retry in ${RSS_INTERVAL / 1000 / 60} minutes...`);
    }
  }, RSS_INTERVAL);
  
  console.log(`⏰ RSS feeds will be processed every ${RSS_INTERVAL / 1000 / 60} minutes`);
  
  // Store interval ID for cleanup
  global.rssInterval = rssInterval;
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  if (global.rssInterval) {
    clearInterval(global.rssInterval);
  }
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  if (global.rssInterval) {
    clearInterval(global.rssInterval);
  }
  process.exit(0);
});

module.exports = app;