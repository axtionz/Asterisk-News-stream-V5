import { query, mutation, internalMutation } from "./_generated/server";
import { v } from "convex/values";

// Hard filter system for news articles
export const applyHardFilters = internalMutation({
  args: {
    article: v.object({
      title: v.string(),
      description: v.string(),
      market: v.string(),
      industry: v.string(),
      sector: v.string(),
      sources: v.array(v.string()),
      tags: v.array(v.string()),
      sentiment: v.number(),
      pubDate: v.number()
    })
  },
  handler: async (ctx, args) => {
    const { article } = args;
    
    // Get active filters sorted by priority
    const filters = await ctx.db
      .query("filterConfig")
      .withIndex("by_active", (q) => q.eq("isActive", true))
      .collect();
    
    const sortedFilters = filters.sort((a, b) => a.priority - b.priority);
    
    let isFiltered = false;
    let filterReason = "";
    let category = determineCategory(article);
    let contentType = determineContentType(article);
    let urgency = determineUrgency(article);
    let priority = calculatePriority(article, category, urgency);
    let articleScore = calculateArticleScore(article, category);
    
    // Apply each filter in priority order
    for (const filter of sortedFilters) {
      const filterResult = applyFilter(article, filter, {
        category,
        contentType,
        urgency,
        priority,
        articleScore
      });
      
      if (filterResult.action === "exclude") {
        isFiltered = true;
        filterReason = `Filtered by: ${filter.name} - ${filterResult.reason}`;
        break;
      } else if (filterResult.action === "boost") {
        priority = Math.max(1, priority - 1);
        articleScore = Math.min(100, articleScore + 10);
      } else if (filterResult.action === "demote") {
        priority = Math.min(5, priority + 1);
        articleScore = Math.max(0, articleScore - 10);
      }
    }
    
    return {
      category,
      priority,
      contentType,
      urgency,
      articleScore,
      isFiltered,
      filterReason
    };
  }
});

// Determine primary category based on content analysis
function determineCategory(article: any): string {
  const title = article.title.toLowerCase();
  const description = article.description.toLowerCase();
  const fullText = `${title} ${description}`;
  
  // Earnings category (highest priority for financial news)
  if (fullText.includes('earnings') || fullText.includes('quarterly results') || 
      fullText.includes('eps') || fullText.includes('revenue') ||
      fullText.includes('profit') || fullText.includes('quarterly report')) {
    return 'Earnings';
  }
  
  // Breaking news indicators
  if (fullText.includes('breaking') || fullText.includes('urgent') || 
      fullText.includes('alert') || fullText.includes('just in')) {
    return 'Breaking';
  }
  
  // Market updates
  if (fullText.includes('market') || fullText.includes('trading') || 
      fullText.includes('stock') || fullText.includes('index') ||
      fullText.includes('dow') || fullText.includes('nasdaq') || fullText.includes('s&p')) {
    return 'Markets';
  }
  
  // Economic data
  if (fullText.includes('fed') || fullText.includes('federal reserve') || 
      fullText.includes('interest rate') || fullText.includes('inflation') ||
      fullText.includes('gdp') || fullText.includes('unemployment') || fullText.includes('cpi')) {
    return 'Economic';
  }
  
  // Analysis pieces
  if (fullText.includes('analysis') || fullText.includes('outlook') || 
      fullText.includes('forecast') || fullText.includes('prediction') ||
      fullText.includes('opinion') || fullText.includes('commentary')) {
    return 'Analysis';
  }
  
  // M&A and corporate actions
  if (fullText.includes('merger') || fullText.includes('acquisition') || 
      fullText.includes('deal') || fullText.includes('buyout') ||
      fullText.includes('takeover') || fullText.includes('spinoff')) {
    return 'Corporate';
  }
  
  // Crypto specific
  if (article.market === 'Crypto' || fullText.includes('bitcoin') || 
      fullText.includes('cryptocurrency') || fullText.includes('blockchain')) {
    return 'Crypto';
  }
  
  return 'General';
}

// Determine content type
function determineContentType(article: any): string {
  const title = article.title.toLowerCase();
  const description = article.description.toLowerCase();
  const fullText = `${title} ${description}`;
  
  if (fullText.includes('earnings') || fullText.includes('quarterly')) {
    return 'Earnings Report';
  }
  if (fullText.includes('analysis') || fullText.includes('outlook')) {
    return 'Analysis';
  }
  if (fullText.includes('breaking') || fullText.includes('alert')) {
    return 'Breaking News';
  }
  if (fullText.includes('data') || fullText.includes('report') || fullText.includes('survey')) {
    return 'Economic Data';
  }
  if (fullText.includes('announcement') || fullText.includes('launches') || fullText.includes('introduces')) {
    return 'Corporate News';
  }
  
  return 'General News';
}

// Determine urgency level
function determineUrgency(article: any): string {
  const title = article.title.toLowerCase();
  const description = article.description.toLowerCase();
  const fullText = `${title} ${description}`;
  
  // Check publication recency (within last hour = breaking)
  const hoursOld = (Date.now() - article.pubDate) / (1000 * 60 * 60);
  
  if (fullText.includes('breaking') || fullText.includes('urgent') || hoursOld < 1) {
    return 'Breaking';
  }
  
  // Important market events
  if (fullText.includes('fed') || fullText.includes('earnings') || 
      fullText.includes('major') || fullText.includes('significant') ||
      Math.abs(article.sentiment) > 0.7) {
    return 'Important';
  }
  
  // Regular news flow
  if (hoursOld < 24) {
    return 'Normal';
  }
  
  return 'Background';
}

// Calculate article priority (1 = highest, 5 = lowest)
function calculatePriority(article: any, category: string, urgency: string): number {
  let priority = 3; // Default priority
  
  // Urgency adjustments
  if (urgency === 'Breaking') priority = 1;
  else if (urgency === 'Important') priority = 2;
  else if (urgency === 'Background') priority = 5;
  
  // Category adjustments
  if (category === 'Earnings' || category === 'Breaking') priority = Math.min(priority, 1);
  else if (category === 'Markets' || category === 'Economic') priority = Math.min(priority, 2);
  else if (category === 'Analysis' || category === 'Corporate') priority = Math.min(priority, 3);
  
  // Market-specific adjustments
  if (article.market === 'Stock' && (category === 'Earnings' || category === 'Markets')) {
    priority = Math.min(priority, 2);
  }
  
  return Math.max(1, Math.min(5, priority));
}

// Calculate relevance score (0-100)
function calculateArticleScore(article: any, category: string): number {
  let score = 50; // Base score
  
  // Category scoring
  const categoryScores: Record<string, number> = {
    'Earnings': 90,
    'Breaking': 85,
    'Markets': 80,
    'Economic': 75,
    'Corporate': 70,
    'Analysis': 65,
    'Crypto': 60,
    'General': 50
  };
  
  score = categoryScores[category] || 50;
  
  // Market relevance
  if (article.market !== 'General') score += 10;
  
  // Industry specificity
  if (article.industry !== 'General') score += 5;
  
  // Sentiment impact (strong sentiment = more relevant)
  score += Math.abs(article.sentiment) * 20;
  
  // Source diversity bonus
  score += Math.min(article.sources.length * 3, 15);
  
  // Tag richness
  score += Math.min(article.tags.length * 2, 10);
  
  return Math.max(0, Math.min(100, Math.round(score)));
}

// Apply individual filter
function applyFilter(article: any, filter: any, metadata: any) {
  const { criteria } = filter;
  let matches = false;
  let reason = "";
  
  // Market filter
  if (criteria.markets && criteria.markets.length > 0) {
    matches = criteria.markets.includes(article.market);
    if (!matches && filter.action === "exclude") {
      return { action: "exclude", reason: `Market ${article.market} not in allowed list` };
    }
  }
  
  // Category filter
  if (criteria.categories && criteria.categories.length > 0) {
    matches = criteria.categories.includes(metadata.category);
    if (!matches && filter.action === "exclude") {
      return { action: "exclude", reason: `Category ${metadata.category} not in allowed list` };
    }
  }
  
  // Keyword filter
  if (criteria.keywords && criteria.keywords.length > 0) {
    const fullText = `${article.title} ${article.description}`.toLowerCase();
    matches = criteria.keywords.some(keyword => fullText.includes(keyword.toLowerCase()));
    
    if (filter.action === "exclude" && matches) {
      return { action: "exclude", reason: "Contains excluded keywords" };
    }
    if (filter.action === "include" && !matches) {
      return { action: "exclude", reason: "Does not contain required keywords" };
    }
  }
  
  // Source filter
  if (criteria.sources && criteria.sources.length > 0) {
    matches = article.sources.some((source: string) => criteria.sources.includes(source));
    if (!matches && filter.action === "exclude") {
      return { action: "exclude", reason: "Source not in allowed list" };
    }
  }
  
  // Sentiment filter
  if (criteria.sentimentRange) {
    const { min, max } = criteria.sentimentRange;
    if (article.sentiment < min || article.sentiment > max) {
      return { action: "exclude", reason: `Sentiment ${article.sentiment} outside range ${min}-${max}` };
    }
  }
  
  // Priority threshold
  if (criteria.priorityThreshold && metadata.priority > criteria.priorityThreshold) {
    return { action: "exclude", reason: `Priority ${metadata.priority} below threshold ${criteria.priorityThreshold}` };
  }
  
  // Score threshold
  if (criteria.scoreThreshold && metadata.articleScore < criteria.scoreThreshold) {
    return { action: "exclude", reason: `Score ${metadata.articleScore} below threshold ${criteria.scoreThreshold}` };
  }
  
  return { action: filter.action, reason: `Passed ${filter.name} filter` };
}

// Create or update filter configuration
export const upsertFilterConfig = mutation({
  args: {
    name: v.string(),
    isActive: v.boolean(),
    filterType: v.string(),
    criteria: v.object({
      markets: v.optional(v.array(v.string())),
      categories: v.optional(v.array(v.string())),
      keywords: v.optional(v.array(v.string())),
      sources: v.optional(v.array(v.string())),
      sentimentRange: v.optional(v.object({
        min: v.number(),
        max: v.number()
      })),
      priorityThreshold: v.optional(v.number()),
      scoreThreshold: v.optional(v.number())
    }),
    action: v.string(),
    priority: v.number()
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("filterConfig")
      .filter((q) => q.eq(q.field("name"), args.name))
      .unique();
    
    const now = Date.now();
    
    if (existing) {
      await ctx.db.patch(existing._id, {
        ...args,
        updatedAt: now
      });
      return existing._id;
    } else {
      return await ctx.db.insert("filterConfig", {
        ...args,
        createdAt: now,
        updatedAt: now
      });
    }
  }
});

// Get all filter configurations
export const getFilterConfigs = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("filterConfig").order("asc", "priority").collect();
  }
});

// Get available filter options for UI
export const getFilterOptions = query({
  args: {},
  handler: async (ctx) => {
    const articles = await ctx.db.query("articles").take(1000); // Sample for performance
    
    const categories = [...new Set(articles.map(a => a.category).filter(Boolean))];
    const contentTypes = [...new Set(articles.map(a => a.contentType).filter(Boolean))];
    const urgencyLevels = [...new Set(articles.map(a => a.urgency).filter(Boolean))];
    const markets = [...new Set(articles.map(a => a.market))];
    const sources = [...new Set(articles.flatMap(a => a.sources))];
    
    return {
      categories: categories.sort(),
      contentTypes: contentTypes.sort(),
      urgencyLevels: urgencyLevels.sort(),
      markets: markets.sort(),
      sources: sources.sort()
    };
  }
});

// Initialize default filters
export const initializeDefaultFilters = mutation({
  args: {},
  handler: async (ctx) => {
    const defaultFilters = [
      {
        name: "High Priority Markets",
        isActive: true,
        filterType: "market",
        criteria: {
          markets: ["Stock", "Bond", "Crypto"],
          priorityThreshold: 3
        },
        action: "boost",
        priority: 1
      },
      {
        name: "Earnings Focus",
        isActive: true,
        filterType: "category",
        criteria: {
          categories: ["Earnings"],
          keywords: ["earnings", "quarterly", "eps", "revenue"]
        },
        action: "boost",
        priority: 2
      },
      {
        name: "Low Quality Filter",
        isActive: true,
        filterType: "keyword",
        criteria: {
          scoreThreshold: 30,
          sentimentRange: { min: -0.8, max: 0.8 }
        },
        action: "exclude",
        priority: 10
      }
    ];
    
    const results = [];
    for (const filter of defaultFilters) {
      const existing = await ctx.db
        .query("filterConfig")
        .filter((q) => q.eq(q.field("name"), filter.name))
        .unique();
      
      if (!existing) {
        const id = await ctx.db.insert("filterConfig", {
          ...filter,
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
        results.push(id);
      }
    }
    
    return { created: results.length };
  }
});