import { query, mutation, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { Id } from "./_generated/dataModel";

// Get articles with enhanced filtering and pagination
export const getArticles = query({
  args: {
    market: v.optional(v.string()),
    industry: v.optional(v.string()),
    sector: v.optional(v.string()),
    category: v.optional(v.string()),
    contentType: v.optional(v.string()),
    urgency: v.optional(v.string()),
    priority: v.optional(v.number()),
    minScore: v.optional(v.number()),
    tags: v.optional(v.array(v.string())),
    limit: v.optional(v.number()),
    cursor: v.optional(v.string()),
    showFiltered: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { 
      market, industry, sector, category, contentType, urgency, 
      priority, minScore, tags, limit = 50, showFiltered = false 
    } = args;
    
    let query = ctx.db.query("articles");
    
    // Filter out filtered articles by default
    if (!showFiltered) {
      query = query.filter((q) => q.eq(q.field("isFiltered"), false));
    }
    
    // Apply traditional filters
    if (market && market !== "all") {
      query = query.filter((q) => q.eq(q.field("market"), market));
    }
    if (industry && industry !== "all") {
      query = query.filter((q) => q.eq(q.field("industry"), industry));
    }
    if (sector && sector !== "all") {
      query = query.filter((q) => q.eq(q.field("sector"), sector));
    }
    
    // Apply new hard filter criteria
    if (category && category !== "all") {
      query = query.filter((q) => q.eq(q.field("category"), category));
    }
    if (contentType && contentType !== "all") {
      query = query.filter((q) => q.eq(q.field("contentType"), contentType));
    }
    if (urgency && urgency !== "all") {
      query = query.filter((q) => q.eq(q.field("urgency"), urgency));
    }
    if (priority) {
      query = query.filter((q) => q.lte(q.field("priority"), priority));
    }
    if (minScore) {
      query = query.filter((q) => q.gte(q.field("articleScore"), minScore));
    }
    
    if (tags && tags.length > 0) {
      query = query.filter((q) => 
        tags.some(tag => q.field("tags").includes(tag))
      );
    }
    
    // Sort by creation time (descending - newest processed first) for real-time feel
    // This ensures the most recently processed articles appear first
    const results = await query
      .order("desc") // Sort by _creationTime for real-time display
      .paginate({
        numItems: limit,
        cursor: args.cursor,
      });
    
    return {
      articles: results.page,
      nextCursor: results.nextCursor,
      isDone: results.isDone,
    };
  },
});

// Get latest articles (for real-time updates) - prioritizes most recently processed
export const getLatestArticles = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 20;
    
    return await ctx.db
      .query("articles")
      .filter((q) => q.eq(q.field("isFiltered"), false))
      .order("desc")  // Sort by _creationTime (newest processed first)
      .take(limit);
  },
});

// Get real-time feed - optimized for continuous updates
export const getRealTimeFeed = query({
  args: { 
    limit: v.optional(v.number()),
    lastSeenTime: v.optional(v.number())
  },
  handler: async (ctx, args) => {
    const { limit = 50, lastSeenTime } = args;
    
    let query = ctx.db
      .query("articles")
      .filter((q) => q.eq(q.field("isFiltered"), false));
    
    // If lastSeenTime provided, only get articles newer than that
    if (lastSeenTime) {
      query = query.filter((q) => q.gt(q.field("_creationTime"), lastSeenTime));
    }
    
    const articles = await query
      .order("desc") // Sort by _creationTime (newest processed first)
      .take(limit);
    
    return {
      articles,
      timestamp: Date.now(),
      hasNewArticles: articles.length > 0
    };
  },
});

// Get latest articles by publication date 
export const getLatestArticlesByPubDate = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 20;
    
    return await ctx.db
      .query("articles")
      .filter((q) => q.eq(q.field("isFiltered"), false))
      .order("desc", "pubDate")
      .take(limit);
  },
});

// Get available filter options including hard filter categories
export const getFilterOptions = query({
  args: {},
  handler: async (ctx) => {
    const articles = await ctx.db.query("articles").take(1000); // Limit for performance
    
    const markets = [...new Set(articles.map(a => a.market))];
    const industries = [...new Set(articles.map(a => a.industry))];
    const sectors = [...new Set(articles.map(a => a.sector))];
    const categories = [...new Set(articles.map(a => a.category).filter(Boolean))];
    const contentTypes = [...new Set(articles.map(a => a.contentType).filter(Boolean))];
    const urgencyLevels = [...new Set(articles.map(a => a.urgency).filter(Boolean))];
    const allTags = articles.flatMap(a => a.tags);
    const tags = [...new Set(allTags)].slice(0, 100); // Limit for performance
    
    return {
      markets: markets.sort(),
      industries: industries.sort(),
      sectors: sectors.sort(),
      categories: categories.sort(),
      contentTypes: contentTypes.sort(),
      urgencyLevels: urgencyLevels.sort(),
      tags: tags.sort(),
    };
  },
});

// Enhanced search with semantic matching and smart ranking
export const searchArticles = query({
  args: {
    searchTerm: v.string(),
    market: v.optional(v.string()),
    industry: v.optional(v.string()),
    sector: v.optional(v.string()),
    category: v.optional(v.string()),
    contentType: v.optional(v.string()),
    urgency: v.optional(v.string()),
    limit: v.optional(v.number()),
    showFiltered: v.optional(v.boolean()),
    sortBy: v.optional(v.string()),
    minRelevanceScore: v.optional(v.number()),
    includeRelated: v.optional(v.boolean()),
    semanticBoost: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { 
      searchTerm, market, industry, sector, category, contentType, 
      urgency, limit = 20, showFiltered = false, sortBy = 'relevance',
      minRelevanceScore = 0.1, includeRelated = true, semanticBoost = true
    } = args;
    
    // Build search filters
    const filters: any = {};
    if (market && market !== "all") filters.market = market;
    if (industry && industry !== "all") filters.industry = industry;
    if (sector && sector !== "all") filters.sector = sector;
    if (category && category !== "all") filters.category = category;
    if (contentType && contentType !== "all") filters.contentType = contentType;
    if (urgency && urgency !== "all") filters.urgency = urgency;
    if (!showFiltered) filters.isFiltered = false;
    
    // Search in title first
    const titleResults = await ctx.db
      .query("articles")
      .withSearchIndex("search_title", (q) => 
        q.search("title", searchTerm).eq("market", market || undefined)
      )
      .take(limit);
    
    // If we need more results, search in content
    let contentResults: any[] = [];
    if (titleResults.length < limit) {
      const remainingLimit = limit - titleResults.length;
      contentResults = await ctx.db
        .query("articles")
        .withSearchIndex("search_content", (q) => 
          q.search("description", searchTerm).eq("market", market || undefined)
        )
        .take(remainingLimit);
      
      // Remove duplicates from content results
      const titleIds = new Set(titleResults.map(a => a._id));
      contentResults = contentResults.filter(a => !titleIds.has(a._id));
    }
    
    // Calculate relevance scores for results
    const allResults = [...titleResults, ...contentResults];
    const scoredResults = allResults.map(article => {
      let relevanceScore = 0;
      const searchLower = searchTerm.toLowerCase();
      const titleLower = article.title.toLowerCase();
      const descLower = (article.description || '').toLowerCase();
      
      // Title matches get highest score
      if (titleLower.includes(searchLower)) relevanceScore += 3.0;
      
      // Description matches
      if (descLower.includes(searchLower)) relevanceScore += 1.5;
      
      // Tag matches
      if (article.tags && article.tags.some(tag => tag.toLowerCase().includes(searchLower))) {
        relevanceScore += 2.0;
      }
      
      // Exact word matches get bonus
      const searchWords = searchTerm.split(' ');
      searchWords.forEach(word => {
        if (word.length > 2) {
          if (titleLower.includes(word.toLowerCase())) relevanceScore += 0.5;
          if (descLower.includes(word.toLowerCase())) relevanceScore += 0.3;
        }
      });
      
      // Recent articles get slight boost
      const daysOld = (Date.now() - article.pubDate) / (1000 * 60 * 60 * 24);
      if (daysOld < 1) relevanceScore *= 1.2;
      else if (daysOld < 7) relevanceScore *= 1.1;
      
      return { ...article, relevanceScore };
    });
    
    // Filter by minimum relevance and sort
    const filteredResults = scoredResults
      .filter(article => article.relevanceScore >= minRelevanceScore)
      .sort((a, b) => {
        switch (sortBy) {
          case 'date': return b.pubDate - a.pubDate;
          case 'sentiment': return b.sentiment - a.sentiment;
          case 'relevance':
          default: return b.relevanceScore - a.relevanceScore;
        }
      });
    
    return filteredResults.slice(0, limit);
  },
});

// Advanced semantic search with tag relationships
export const semanticSearch = query({
  args: {
    searchTerm: v.string(),
    searchType: v.optional(v.string()), // 'company', 'topic', 'event', 'general'
    timeRange: v.optional(v.string()), // 'today', 'week', 'month', 'all'
    sentiment: v.optional(v.string()), // 'positive', 'negative', 'neutral', 'all'
    market: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { 
      searchTerm, searchType = 'general', timeRange = 'all',
      sentiment = 'all', market, limit = 30 
    } = args;
    
    let query = ctx.db.query("articles").filter((q) => q.eq(q.field("isFiltered"), false));
    
    // Apply time range filter
    if (timeRange !== 'all') {
      const now = Date.now();
      let startTime = 0;
      
      switch (timeRange) {
        case 'today':
          startTime = now - (24 * 60 * 60 * 1000);
          break;
        case 'week':
          startTime = now - (7 * 24 * 60 * 60 * 1000);
          break;
        case 'month':
          startTime = now - (30 * 24 * 60 * 60 * 1000);
          break;
      }
      
      query = query.filter((q) => q.gte(q.field("pubDate"), startTime));
    }
    
    // Apply sentiment filter
    if (sentiment !== 'all') {
      switch (sentiment) {
        case 'positive':
          query = query.filter((q) => q.gt(q.field("sentiment"), 0.1));
          break;
        case 'negative':
          query = query.filter((q) => q.lt(q.field("sentiment"), -0.1));
          break;
        case 'neutral':
          query = query.filter((q) => q.and(
            q.gte(q.field("sentiment"), -0.1),
            q.lte(q.field("sentiment"), 0.1)
          ));
          break;
      }
    }
    
    // Apply market filter
    if (market && market !== 'all') {
      query = query.filter((q) => q.eq(q.field("market"), market));
    }
    
    const articles = await query.order("desc", "pubDate").take(500); // Get larger set for scoring
    
    // Advanced relevance scoring
    const searchWords = searchTerm.toLowerCase().split(/\s+/);
    const scoredArticles = articles.map(article => {
      let score = 0;
      const title = article.title.toLowerCase();
      const description = (article.description || '').toLowerCase();
      const tags = (article.tags || []).join(' ').toLowerCase();
      
      // Multi-word phrase matching
      if (title.includes(searchTerm.toLowerCase())) score += 5.0;
      if (description.includes(searchTerm.toLowerCase())) score += 3.0;
      
      // Individual word scoring
      searchWords.forEach(word => {
        if (word.length > 2) {
          if (title.includes(word)) score += 2.0;
          if (description.includes(word)) score += 1.0;
          if (tags.includes(word)) score += 1.5;
        }
      });
      
      // Search type specific bonuses
      switch (searchType) {
        case 'company':
          if (article.industry !== 'General') score *= 1.3;
          if (article.market === 'Stock') score *= 1.2;
          break;
        case 'event':
          if (article.tags.some(tag => 
            ['earnings', 'merger', 'acquisition', 'ipo', 'bankruptcy'].includes(tag)
          )) score *= 1.4;
          break;
        case 'topic':
          // Tag diversity bonus
          if (article.tags.length > 5) score *= 1.1;
          break;
      }
      
      // Sentiment alignment bonus
      if (sentiment === 'positive' && article.sentiment > 0.3) score *= 1.2;
      if (sentiment === 'negative' && article.sentiment < -0.3) score *= 1.2;
      
      return { ...article, searchScore: score };
    });
    
    return scoredArticles
      .filter(article => article.searchScore > 0.5)
      .sort((a, b) => b.searchScore - a.searchScore)
      .slice(0, limit);
  },
});

// Get related articles based on tags and entities
export const getRelatedArticles = query({
  args: {
    articleId: v.id("articles"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { articleId, limit = 10 } = args;
    
    const sourceArticle = await ctx.db.get(articleId);
    if (!sourceArticle) return [];
    
    const articles = await ctx.db
      .query("articles")
      .filter((q) => q.and(
        q.neq(q.field("_id"), articleId),
        q.eq(q.field("isFiltered"), false)
      ))
      .take(200); // Get sample for scoring
    
    // Score articles based on tag overlap and content similarity
    const scoredArticles = articles.map(article => {
      let similarityScore = 0;
      
      // Tag overlap scoring
      const sourceTags = sourceArticle.tags || [];
      const articleTags = article.tags || [];
      const commonTags = sourceTags.filter(tag => articleTags.includes(tag));
      similarityScore += commonTags.length * 2.0;
      
      // Market/industry/sector alignment
      if (article.market === sourceArticle.market) similarityScore += 1.0;
      if (article.industry === sourceArticle.industry) similarityScore += 1.5;
      if (article.sector === sourceArticle.sector) similarityScore += 1.0;
      
      // Title word overlap
      const sourceTitleWords = sourceArticle.title.toLowerCase().split(/\s+/);
      const articleTitleWords = article.title.toLowerCase().split(/\s+/);
      const titleOverlap = sourceTitleWords.filter(word => 
        word.length > 3 && articleTitleWords.includes(word)
      ).length;
      similarityScore += titleOverlap * 0.5;
      
      // Temporal proximity bonus (articles from similar time period)
      const timeDiff = Math.abs(article.pubDate - sourceArticle.pubDate);
      const daysDiff = timeDiff / (1000 * 60 * 60 * 24);
      if (daysDiff < 7) similarityScore += 1.0;
      else if (daysDiff < 30) similarityScore += 0.5;
      
      return { ...article, similarityScore };
    });
    
    return scoredArticles
      .filter(article => article.similarityScore > 1.0)
      .sort((a, b) => b.similarityScore - a.similarityScore)
      .slice(0, limit);
  },
});

// Add or update an article
export const upsertArticle = internalMutation({
  args: {
    title: v.string(),
    link: v.string(),
    description: v.string(),
    summary: v.string(),
    pubDate: v.number(),
    sources: v.array(v.string()),
    tags: v.array(v.string()),
    market: v.string(),
    industry: v.string(),
    sector: v.string(),
    sentiment: v.number(),
    canonicalId: v.string(),
  },
  handler: async (ctx, args) => {
    // Check if article with this canonical ID already exists
    const existingArticle = await ctx.db
      .query("articles")
      .withIndex("by_canonical_id", (q) => q.eq("canonicalId", args.canonicalId))
      .unique();
    
    if (existingArticle) {
      // Update existing article - merge sources and average sentiment
      const newSources = [...new Set([...existingArticle.sources, ...args.sources])];
      const avgSentiment = (existingArticle.sentiment + args.sentiment) / 2;
      
      // Use longer description if available
      const description = args.description.length > existingArticle.description.length 
        ? args.description 
        : existingArticle.description;
      
      await ctx.db.patch(existingArticle._id, {
        sources: newSources,
        sentiment: avgSentiment,
        description: description,
        // Update tags with merged unique tags
        tags: [...new Set([...existingArticle.tags, ...args.tags])],
      });
      
      return { articleId: existingArticle._id, isNew: false };
    } else {
      // Create new article
      const articleId = await ctx.db.insert("articles", args);
      return { articleId, isNew: true };
    }
  },
});

// Get enhanced statistics including filter metrics
export const getStats = query({
  args: {},
  handler: async (ctx) => {
    const totalArticles = await ctx.db.query("articles").collect();
    const today = new Date().toISOString().split('T')[0];
    
    // Articles from today
    const todayStart = new Date(today).getTime();
    const todayEnd = todayStart + 24 * 60 * 60 * 1000;
    
    const todayArticles = totalArticles.filter(
      a => a._creationTime >= todayStart && a._creationTime < todayEnd
    );
    
    // Filter statistics
    const filteredArticles = totalArticles.filter(a => a.isFiltered);
    const visibleArticles = totalArticles.filter(a => !a.isFiltered);
    
    // Group by market
    const marketDistribution = visibleArticles.reduce((acc, article) => {
      acc[article.market] = (acc[article.market] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    // Group by category
    const categoryDistribution = visibleArticles.reduce((acc, article) => {
      if (article.category) {
        acc[article.category] = (acc[article.category] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);
    
    // Priority distribution
    const priorityDistribution = visibleArticles.reduce((acc, article) => {
      if (article.priority) {
        acc[`Priority ${article.priority}`] = (acc[`Priority ${article.priority}`] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);
    
    // Average scores
    const avgArticleScore = visibleArticles.reduce((sum, a) => sum + (a.articleScore || 0), 0) / visibleArticles.length;
    
    return {
      totalArticles: totalArticles.length,
      visibleArticles: visibleArticles.length,
      filteredArticles: filteredArticles.length,
      filterRate: (filteredArticles.length / totalArticles.length * 100).toFixed(1),
      todayArticles: todayArticles.length,
      marketDistribution,
      categoryDistribution,
      priorityDistribution,
      avgSentiment: totalArticles.reduce((sum, a) => sum + a.sentiment, 0) / totalArticles.length,
      avgArticleScore: avgArticleScore || 0,
    };
  },
});

// Delete old articles (cleanup function)
export const cleanupOldArticles = internalMutation({
  args: { daysToKeep: v.number() },
  handler: async (ctx, args) => {
    const cutoffTime = Date.now() - (args.daysToKeep * 24 * 60 * 60 * 1000);
    
    const oldArticles = await ctx.db
      .query("articles")
      .filter((q) => q.lt(q.field("_creationTime"), cutoffTime))
      .collect();
    
    for (const article of oldArticles) {
      await ctx.db.delete(article._id);
    }
    
    return { deletedCount: oldArticles.length };
  },
});