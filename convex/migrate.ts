import { mutation, internalMutation } from "./_generated/server";
import { v } from "convex/values";

// Migration to backfill hard filter fields for existing articles
export const backfillHardFilterFields = mutation({
  args: { 
    batchSize: v.optional(v.number()) 
  },
  handler: async (ctx, args) => {
    const batchSize = args.batchSize || 50;
    
    // Get articles missing hard filter fields
    const articles = await ctx.db
      .query("articles")
      .filter(q => q.eq(q.field("category"), undefined))
      .take(batchSize);
    
    if (articles.length === 0) {
      return { message: "No articles need migration", processed: 0 };
    }
    
    let processed = 0;
    
    for (const article of articles) {
      // Apply hard filter logic to determine values
      const category = determineCategory(article);
      const contentType = determineContentType(article);
      const urgency = determineUrgency(article);
      const priority = calculatePriority(article, category, urgency);
      const articleScore = calculateArticleScore(article, category);
      
      // Update article with new fields
      await ctx.db.patch(article._id, {
        category,
        contentType,
        urgency,
        priority,
        articleScore,
        isFiltered: false, // Default to not filtered for existing articles
        filterReason: undefined
      });
      
      processed++;
    }
    
    return { 
      message: `Processed ${processed} articles`,
      processed,
      remaining: articles.length === batchSize ? "More articles may need processing" : "Migration complete"
    };
  }
});

// Helper functions (copied from hardFilter.ts for consistency)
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

// Get migration status
export const getMigrationStatus = mutation({
  args: {},
  handler: async (ctx) => {
    const totalArticles = (await ctx.db.query("articles").collect()).length;
    const migratedArticles = (await ctx.db
      .query("articles")
      .filter(q => q.neq(q.field("category"), undefined))
      .collect()).length;
    
    const needsMigration = totalArticles - migratedArticles;
    
    return {
      totalArticles,
      migratedArticles,
      needsMigration,
      migrationComplete: needsMigration === 0
    };
  }
});