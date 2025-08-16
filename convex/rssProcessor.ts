import { mutation, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";

// Store processed articles from external RSS processor
export const storeProcessedArticles = mutation({
  args: {
    articles: v.array(v.object({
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
    }))
  },
  handler: async (ctx, args) => {
    let processed = 0;
    let errors = 0;
    
    for (const articleData of args.articles) {
      try {
        // Check if article with this canonical ID already exists
        const existingArticle = await ctx.db
          .query("articles")
          .withIndex("by_canonical_id", (q) => q.eq("canonicalId", articleData.canonicalId))
          .unique();
        
        if (existingArticle) {
          // Update existing article - merge sources and average sentiment
          const newSources = [...new Set([...existingArticle.sources, ...articleData.sources])];
          const avgSentiment = (existingArticle.sentiment + articleData.sentiment) / 2;
          
          // Use longer description if available
          const description = articleData.description.length > existingArticle.description.length 
            ? articleData.description 
            : existingArticle.description;
          
          await ctx.db.patch(existingArticle._id, {
            sources: newSources,
            sentiment: avgSentiment,
            description: description,
            // Update tags with merged unique tags
            tags: [...new Set([...existingArticle.tags, ...articleData.tags])],
          });
          
        } else {
          // Create new article
          await ctx.db.insert("articles", articleData);
        }
        
        processed++;
        
      } catch (error) {
        console.error('Error storing article:', error);
        errors++;
      }
    }
    
    return { processed, errors };
  },
});

// Initialize hard filters (called once during setup)
export const initializeFilters = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.runMutation(internal.hardFilter.initializeDefaultFilters, {});
  }
});

// Process RSS feeds (called by cron)
// This is a placeholder for Convex-based RSS processing
// The actual processing is still handled by the external Node.js server
export const processFeeds = internalMutation({
  args: {},
  handler: async (ctx) => {
    // In the current setup, RSS processing is handled by the external server
    // This function serves as a placeholder for potential future Convex-native processing
    
    console.log("RSS feed processing cron triggered");
    
    return {
      processed: 0,
      timestamp: Date.now(),
      message: "RSS processing handled by external Node.js server"
    };
  },
});

// Manual trigger for RSS processing
export const triggerFeedProcessing = internalMutation({
  args: {},
  handler: async (ctx) => {
    return await processFeeds(ctx, {});
  },
});