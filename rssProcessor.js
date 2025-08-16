const RSSParser = require('rss-parser');
const natural = require('natural');
const crypto = require('crypto');
const { summarizeArticle } = require('./intelligentSummarizer');
const { EnhancedTagExtractor } = require('./enhancedTagging');

// RSS parser setup
const rssParser = new RSSParser({
  customFields: {
    item: ['media:content', 'media:thumbnail', 'description']
  },
  headers: {
    'User-Agent': 'NewsStreamBot/1.0 (+https://newsstream.example.com/bot)'
  },
  timeout: 10000 // 10 second timeout
});

// Enhanced classification keywords for comprehensive financial news
const classifications = {
  markets: {
    'Stock': ['stock', 'equity', 'shares', 'nasdaq', 'nyse', 'dow jones', 'sp500', 's&p 500', 'trading', 'ipo', 'earnings', 'dividend', 'market cap', 'bull market', 'bear market', 'volatility', 'price target'],
    'Bond': ['bond', 'treasury', 'yield', 'interest rate', 'fed', 'federal reserve', 'monetary policy', 'inflation', 'cpi', 'fomc', 'rate cut', 'rate hike', 'quantitative easing'],
    'Commodity': ['oil', 'gold', 'silver', 'copper', 'wheat', 'corn', 'natural gas', 'crude', 'commodity', 'futures', 'wti', 'brent', 'palladium', 'platinum', 'agricultural', 'energy prices'],
    'Forex': ['currency', 'dollar', 'euro', 'yen', 'pound', 'forex', 'exchange rate', 'fx', 'usd', 'eur', 'gbp', 'jpy', 'cad', 'aud', 'central bank', 'currency pair'],
    'Crypto': ['bitcoin', 'cryptocurrency', 'blockchain', 'ethereum', 'crypto', 'digital currency', 'btc', 'eth', 'defi', 'nft', 'altcoin', 'mining', 'wallet', 'stablecoin', 'web3']
  },
  industries: {
    'Technology': ['tech', 'software', 'hardware', 'ai', 'artificial intelligence', 'cloud', 'data', 'digital', 'saas', 'cybersecurity', 'semiconductor', 'chipmaker', 'innovation'],
    'Finance': ['bank', 'financial', 'fintech', 'insurance', 'lending', 'payment', 'credit', 'investment', 'asset management', 'hedge fund', 'private equity', 'wealth management'],
    'Healthcare': ['health', 'medical', 'pharmaceutical', 'biotech', 'drug', 'hospital', 'medicare', 'clinical trial', 'fda approval', 'vaccine', 'treatment', 'medical device'],
    'Energy': ['energy', 'renewable', 'solar', 'wind', 'nuclear', 'power', 'utility', 'green energy', 'clean energy', 'electric vehicle', 'battery', 'grid', 'carbon'],
    'Consumer': ['retail', 'consumer', 'shopping', 'e-commerce', 'brand', 'restaurant', 'food', 'beverage', 'apparel', 'luxury', 'discretionary', 'staples'],
    'Manufacturing': ['manufacturing', 'industrial', 'factory', 'production', 'automotive', 'supply chain', 'logistics', 'materials', 'chemicals', 'machinery'],
    'Real Estate': ['real estate', 'property', 'housing', 'reit', 'construction', 'mortgage', 'commercial property', 'residential', 'development', 'homebuilder']
  },
  sectors: {
    'Banking': ['bank', 'banking', 'loan', 'mortgage', 'credit', 'deposit', 'commercial bank', 'investment bank', 'regional bank', 'credit union'],
    'Software': ['software', 'saas', 'platform', 'application', 'programming', 'enterprise software', 'cloud computing', 'database', 'analytics'],
    'Pharmaceuticals': ['pharmaceutical', 'drug', 'medicine', 'clinical trial', 'fda', 'biotech', 'pipeline', 'therapeutic', 'generic', 'specialty pharma'],
    'Oil & Gas': ['oil', 'gas', 'petroleum', 'drilling', 'refinery', 'pipeline', 'exploration', 'production', 'upstream', 'downstream', 'midstream'],
    'Telecommunications': ['telecom', 'wireless', 'network', '5g', 'broadband', 'fiber', 'spectrum', 'carrier', 'infrastructure'],
    'Aerospace': ['aerospace', 'aviation', 'airline', 'aircraft', 'defense', 'boeing', 'airbus', 'military', 'commercial aviation']
  }
};

// Setup sentiment classifier
const classifier = new natural.BayesClassifier();
const trainingData = [
  { text: 'great excellent wonderful amazing fantastic', label: 'positive' },
  { text: 'good successful profitable growth increase', label: 'positive' },
  { text: 'bad terrible awful horrible disappointing', label: 'negative' },
  { text: 'decline fall drop loss decrease', label: 'negative' },
  { text: 'stable steady normal regular', label: 'neutral' }
];

trainingData.forEach(data => {
  classifier.addDocument(data.text, data.label);
});
classifier.train();

// TF-IDF setup
const TfIdf = natural.TfIdf;
const tfidf = new TfIdf();

// Initialize tokenizer
const tokenizer = new natural.WordTokenizer();

// Initialize enhanced tag extractor
const enhancedTagExtractor = new EnhancedTagExtractor();

// Helper functions
const generateCanonicalId = (title, content = '') => {
  // Normalize title and content for better duplicate detection
  const normalizedTitle = title.toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
    
  const normalizedContent = content.toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .substring(0, 200); // Use first 200 chars of content
  
  // Tokenize and filter meaningful words
  const titleTokens = tokenizer.tokenize(normalizedTitle);
  const contentTokens = tokenizer.tokenize(normalizedContent);
  
  const allTokens = [...titleTokens, ...contentTokens.slice(0, 10)]; // Limit content tokens
  const filteredTokens = allTokens
    .filter(token => token.length > 3)
    .filter(token => !natural.stopwords.includes(token))
    .filter(token => !/^\d+$/.test(token)) // Remove pure numbers
    .sort()
    .slice(0, 12) // Increase token count for better uniqueness
    .join('|');
  
  // Create hash from filtered tokens
  return crypto.createHash('md5').update(filteredTokens || title).digest('hex');
};

const extractTags = (text, limit = 5) => {
  tfidf.addDocument(text);
  const documentIndex = tfidf.documents.length - 1;
  const items = tfidf.listTerms(documentIndex);
  
  return items
    .slice(0, limit)
    .map(item => item.term)
    .filter(term => term.length > 3);
};

const classifyArticle = (text) => {
  const lowerText = text.toLowerCase();
  const result = { market: 'General', industry: 'General', sector: 'General' };
  
  // Market classification
  for (const [market, keywords] of Object.entries(classifications.markets)) {
    if (keywords.some(keyword => lowerText.includes(keyword.toLowerCase()))) {
      result.market = market;
      break;
    }
  }
  
  // Industry classification
  for (const [industry, keywords] of Object.entries(classifications.industries)) {
    if (keywords.some(keyword => lowerText.includes(keyword.toLowerCase()))) {
      result.industry = industry;
      break;
    }
  }
  
  // Sector classification
  for (const [sector, keywords] of Object.entries(classifications.sectors)) {
    if (keywords.some(keyword => lowerText.includes(keyword.toLowerCase()))) {
      result.sector = sector;
      break;
    }
  }
  
  return result;
};

const analyzeSentiment = (text) => {
  const result = classifier.classify(text);
  const score = classifier.getClassifications(text);
  
  // Convert to numerical score (-1 to 1)
  let sentimentScore = 0;
  if (result === 'positive') sentimentScore = 0.5;
  else if (result === 'negative') sentimentScore = -0.5;
  
  // Adjust based on confidence
  const confidence = Math.max(...score.map(s => s.value));
  return sentimentScore * confidence;
};

// Legacy function replaced with intelligent summarization
// const summarizeContent = async (text) => { ... }

// Main RSS processing function
const processRSSFeeds = async (convex) => {
  const feeds = [
    // General Financial & Business News
    'https://www.cnbc.com/id/100003114/device/rss/rss.html', // CNBC Top News
    'https://www.cnbc.com/id/15839135/device/rss/rss.html', // CNBC Finance
    'https://www.marketwatch.com/rss/topstories', // MarketWatch Latest
    'https://www.marketwatch.com/rss/marketpulse', // MarketWatch Markets
    'https://feeds.a.dj.com/rss/RSSWorldNews.xml', // WSJ World News
    'https://feeds.a.dj.com/rss/WSJcomUSBusiness.xml', // WSJ US Business
    'https://feeds.reuters.com/reuters/businessNews', // Reuters Business
    'https://feeds.reuters.com/news/wealth', // Reuters Wealth
    'https://www.investing.com/rss/news.rss', // Investing.com News
    'https://www.investing.com/rss/news_285.rss', // Investing.com Analysis
    
    // Stock Market News
    'https://www.nasdaq.com/feed/rssoutbound?category=Stocks', // Nasdaq Stocks
    'https://www.nasdaq.com/feed/rssoutbound?category=Earnings', // Nasdaq Earnings
    'https://finance.yahoo.com/news/rssindex', // Yahoo Finance
    'https://www.barchart.com/feeds/news.xml', // Barchart News
    
    // Economic Data & Government Sources
    'https://www.federalreserve.gov/feeds/press_all.xml', // Fed Press Releases
    'https://www.bea.gov/rss/news_release.xml', // BEA Economic Data
    
    // Crypto News
    'https://www.coindesk.com/arc/outboundfeeds/rss/', // CoinDesk
    'https://cointelegraph.com/rss', // CoinTelegraph
    'https://www.nasdaq.com/feed/rssoutbound?category=Cryptocurrencies', // Nasdaq Crypto
    
    // Forex News  
    'https://www.fxstreet.com/feeds/news', // FXStreet
    'https://www.dailyfx.com/feeds/market-news', // DailyFX
    
    // Commodities News
    'https://www.cmegroup.com/rss/cme-group-news.xml', // CME Group
    'https://www.eia.gov/rss/todayinenergy.xml', // EIA Energy News
    'https://www.barchart.com/feeds/futures.xml', // Barchart Commodities
    
    // Legacy feeds (keep for continuity)
    'https://rss.cnn.com/rss/money_latest.rss', // CNN Money
    'https://feeds.bbci.co.uk/news/business/rss.xml' // BBC Business
  ];
  
  console.log('🔄 Starting RSS feed processing...');
  console.log(`📊 Processing ${feeds.length} RSS feeds from comprehensive financial sources`);
  let allArticles = [];
  let totalErrors = 0;
  let feedStats = {};
  
  // Process each RSS feed
  for (const feedUrl of feeds) {
    try {
      console.log(`📡 Processing feed: ${feedUrl}`);
      const feed = await rssParser.parseURL(feedUrl);
      const feedSource = new URL(feedUrl).hostname;
      const feedName = feed.title || feedSource || 'Unknown';
      console.log(`✅ Found ${feed.items.length} items from ${feedName}`);
      
      feedStats[feedName] = { items: feed.items.length, processed: 0, errors: 0 };
      
      for (const item of feed.items) {
        if (!item.title || !item.link) continue;
        
        try {
          const fullText = `${item.title} ${item.description || ''} ${item.contentSnippet || ''}`;
          const canonicalId = generateCanonicalId(item.title, item.description || item.contentSnippet || '');
          
          // Process article with enhanced tagging
          const legacyTags = extractTags(fullText);
          const enhancedTagResult = enhancedTagExtractor.extractSmartTags(
            item.title, 
            item.description || item.contentSnippet || '', 
            12
          );
          
          // Combine legacy and enhanced tags with smart deduplication
          const allTags = [...new Set([...legacyTags, ...enhancedTagResult.tags])];
          const finalTags = allTags.slice(0, 10); // Limit to 10 best tags
          
          const classification = classifyArticle(fullText);
          const sentiment = analyzeSentiment(fullText);
          const summary = await summarizeArticle(item.description || item.contentSnippet || item.title);
          
          const article = {
            title: item.title,
            link: item.link,
            description: item.description || item.contentSnippet || '',
            summary,
            pubDate: new Date(item.pubDate || Date.now()).getTime(),
            sources: [feedSource],
            tags: finalTags,
            tagMetadata: enhancedTagResult.metadata,
            entities: enhancedTagResult.entities,
            market: classification.market,
            industry: classification.industry,
            sector: classification.sector,
            sentiment,
            canonicalId,
          };
          
          allArticles.push(article);
          feedStats[feedName].processed++;
          
        } catch (error) {
          console.error(`❌ Error processing article from ${feedName}: ${item.title}`, error.message);
          totalErrors++;
          feedStats[feedName].errors++;
        }
      }
      
    } catch (error) {
      console.error(`❌ Error processing feed ${feedUrl}:`, error.message);
      const feedName = feedUrl.split('/')[2] || feedUrl;
      if (!feedStats[feedName]) {
        feedStats[feedName] = { items: 0, processed: 0, errors: 1 };
      }
      totalErrors++;
    }
  }
  
  // Filter out articles older than 24 hours for real-time focus
  const twentyFourHoursAgo = Date.now() - (24 * 60 * 60 * 1000);
  const recentArticles = allArticles.filter(article => article.pubDate > twentyFourHoursAgo);
  
  console.log(`⏰ Filtered to ${recentArticles.length} articles from last 24 hours (from ${allArticles.length} total)`);
  
  // Sort articles by publication date (newest first) before storing
  // This ensures articles are processed in true chronological order
  recentArticles.sort((a, b) => b.pubDate - a.pubDate);
  
  if (recentArticles.length > 0) {
    console.log(`📅 Sorted articles by publication date (newest first)`);
    console.log(`📰 Date range: ${new Date(recentArticles[0]?.pubDate).toLocaleString()} to ${new Date(recentArticles[recentArticles.length - 1]?.pubDate).toLocaleString()}`);
  }
  
  // Use recent articles for processing
  allArticles = recentArticles;
  
  // Store processed articles in Convex
  if (allArticles.length > 0) {
    try {
      // Call the mutation using the function name
      const result = await convex.mutation("rssProcessor:storeProcessedArticles", {
        articles: allArticles
      });
      
      // Log comprehensive feed statistics
      console.log('\n📊 Feed Performance Summary:');
      Object.entries(feedStats).forEach(([feedName, stats]) => {
        const successRate = stats.items > 0 ? ((stats.processed / stats.items) * 100).toFixed(1) : '0.0';
        console.log(`  ${feedName}: ${stats.processed}/${stats.items} articles (${successRate}% success rate, ${stats.errors} errors)`);
      });
      
      console.log(`\n✅ RSS processing completed. Processed: ${result.processed}, Errors: ${result.errors + totalErrors}`);
      console.log(`⚡ Articles processed in chronological order (newest to oldest by publication date)`);
      console.log(`🎯 Duplicate detection: Enhanced with content-based canonical IDs`);
      console.log(`📈 Source diversity: ${Object.keys(feedStats).length} different news sources`);
      
      return {
        processed: result.processed,
        errors: result.errors + totalErrors,
        timestamp: Date.now(),
        feedStats,
        sources: Object.keys(feedStats).length
      };
    } catch (error) {
      console.error('❌ Error storing articles in Convex:', error.message);
      return {
        processed: 0,
        errors: allArticles.length + totalErrors,
        timestamp: Date.now(),
      };
    }
  } else {
    console.log('ℹ️ No new articles to process');
    return {
      processed: 0,
      errors: totalErrors,
      timestamp: Date.now(),
    };
  }
};

module.exports = { processRSSFeeds };