import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Predefined filter presets for common use cases
export const createFilterPresets = mutation({
  args: {},
  handler: async (ctx) => {
    const presets = [
      // Earnings Focus Preset
      {
        name: "Earnings Focus",
        description: "High-priority earnings and financial results",
        isActive: true,
        filterType: "preset",
        criteria: {
          categories: ["Earnings", "Markets"],
          contentTypes: ["Earnings Report"],
          priorityThreshold: 2,
          scoreThreshold: 70
        },
        action: "include",
        priority: 1
      },
      
      // Breaking News Preset
      {
        name: "Breaking News Only",
        description: "Urgent and breaking market news",
        isActive: true,
        filterType: "preset",
        criteria: {
          urgencyLevels: ["Breaking", "Important"],
          categories: ["Breaking", "Markets", "Economic"],
          priorityThreshold: 2
        },
        action: "include",
        priority: 2
      },
      
      // High Quality Filter
      {
        name: "High Quality Articles",
        description: "Well-scored articles from reliable sources",
        isActive: true,
        filterType: "preset",
        criteria: {
          scoreThreshold: 60,
          sources: ["cnbc.com", "marketwatch.com", "reuters.com", "wsj.com"],
          sentimentRange: { min: -0.9, max: 0.9 } // Exclude extreme sentiment
        },
        action: "include",
        priority: 3
      },
      
      // Crypto Focus Preset
      {
        name: "Crypto Market",
        description: "Cryptocurrency and blockchain focused",
        isActive: false,
        filterType: "preset",
        criteria: {
          markets: ["Crypto"],
          categories: ["Crypto", "Markets"],
          keywords: ["bitcoin", "ethereum", "cryptocurrency", "blockchain", "defi"]
        },
        action: "include",
        priority: 4
      },
      
      // Traditional Markets Preset
      {
        name: "Traditional Markets",
        description: "Stocks, bonds, and traditional financial instruments",
        isActive: true,
        filterType: "preset",
        criteria: {
          markets: ["Stock", "Bond", "Forex"],
          categories: ["Markets", "Earnings", "Economic"],
          priorityThreshold: 3
        },
        action: "include",
        priority: 5
      },
      
      // Analysis & Commentary Filter
      {
        name: "Analysis & Research",
        description: "In-depth analysis and market commentary",
        isActive: true,
        filterType: "preset",
        criteria: {
          categories: ["Analysis"],
          contentTypes: ["Analysis"],
          scoreThreshold: 55,
          keywords: ["analysis", "outlook", "forecast", "research", "commentary"]
        },
        action: "include",
        priority: 6
      },
      
      // Noise Reduction Filter
      {
        name: "Reduce Market Noise",
        description: "Filter out low-quality and repetitive content",
        isActive: true,
        filterType: "preset",
        criteria: {
          scoreThreshold: 40,
          keywords: ["rumor", "speculation", "unconfirmed", "gossip", "clickbait"],
          sentimentRange: { min: -0.95, max: 0.95 }
        },
        action: "exclude",
        priority: 10
      }
    ];
    
    const createdIds = [];
    const now = Date.now();
    
    for (const preset of presets) {
      // Check if preset already exists
      const existing = await ctx.db
        .query("filterConfig")
        .filter((q) => q.eq(q.field("name"), preset.name))
        .unique();
      
      if (!existing) {
        const id = await ctx.db.insert("filterConfig", {
          ...preset,
          createdAt: now,
          updatedAt: now
        });
        createdIds.push(id);
      }
    }
    
    return { created: createdIds.length, presets: presets.map(p => p.name) };
  }
});

// Get all filter presets
export const getFilterPresets = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("filterConfig")
      .filter((q) => q.eq(q.field("filterType"), "preset"))
      .order("asc", "priority")
      .collect();
  }
});

// Toggle preset active status
export const togglePreset = mutation({
  args: {
    presetName: v.string(),
    isActive: v.boolean()
  },
  handler: async (ctx, args) => {
    const preset = await ctx.db
      .query("filterConfig")
      .filter((q) => q.eq(q.field("name"), args.presetName))
      .unique();
    
    if (preset) {
      await ctx.db.patch(preset._id, {
        isActive: args.isActive,
        updatedAt: Date.now()
      });
      return true;
    }
    
    return false;
  }
});

// Create custom filter preset
export const createCustomPreset = mutation({
  args: {
    name: v.string(),
    description: v.string(),
    criteria: v.object({
      markets: v.optional(v.array(v.string())),
      categories: v.optional(v.array(v.string())),
      contentTypes: v.optional(v.array(v.string())),
      urgencyLevels: v.optional(v.array(v.string())),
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
    priority: v.number(),
    isActive: v.boolean()
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    
    return await ctx.db.insert("filterConfig", {
      ...args,
      filterType: "custom",
      createdAt: now,
      updatedAt: now
    });
  }
});

// Update existing preset
export const updatePreset = mutation({
  args: {
    presetId: v.id("filterConfig"),
    criteria: v.object({
      markets: v.optional(v.array(v.string())),
      categories: v.optional(v.array(v.string())),
      contentTypes: v.optional(v.array(v.string())),
      urgencyLevels: v.optional(v.array(v.string())),
      keywords: v.optional(v.array(v.string())),
      sources: v.optional(v.array(v.string())),
      sentimentRange: v.optional(v.object({
        min: v.number(),
        max: v.number()
      })),
      priorityThreshold: v.optional(v.number()),
      scoreThreshold: v.optional(v.number())
    }),
    action: v.optional(v.string()),
    priority: v.optional(v.number()),
    isActive: v.optional(v.boolean())
  },
  handler: async (ctx, args) => {
    const { presetId, ...updates } = args;
    
    return await ctx.db.patch(presetId, {
      ...updates,
      updatedAt: Date.now()
    });
  }
});

// Delete custom preset (prevent deletion of built-in presets)
export const deleteCustomPreset = mutation({
  args: {
    presetId: v.id("filterConfig")
  },
  handler: async (ctx, args) => {
    const preset = await ctx.db.get(args.presetId);
    
    if (preset && preset.filterType === "custom") {
      await ctx.db.delete(args.presetId);
      return true;
    }
    
    return false;
  }
});

// Get filter performance metrics
export const getFilterMetrics = query({
  args: {},
  handler: async (ctx) => {
    const articles = await ctx.db.query("articles").collect();
    const filters = await ctx.db.query("filterConfig").collect();
    
    const totalArticles = articles.length;
    const filteredOut = articles.filter(a => a.isFiltered).length;
    const visible = articles.filter(a => !a.isFiltered).length;
    
    // Category performance
    const categoryStats = articles
      .filter(a => !a.isFiltered && a.category)
      .reduce((acc, article) => {
        const category = article.category;
        if (!acc[category]) {
          acc[category] = { count: 0, avgScore: 0, totalScore: 0 };
        }
        acc[category].count++;
        acc[category].totalScore += article.articleScore || 0;
        acc[category].avgScore = acc[category].totalScore / acc[category].count;
        return acc;
      }, {} as Record<string, any>);
    
    // Priority distribution
    const priorityStats = articles
      .filter(a => !a.isFiltered && a.priority)
      .reduce((acc, article) => {
        const priority = article.priority;
        acc[priority] = (acc[priority] || 0) + 1;
        return acc;
      }, {} as Record<number, number>);
    
    return {
      totalArticles,
      filteredOut,
      visible,
      filterRate: ((filteredOut / totalArticles) * 100).toFixed(1),
      activeFilters: filters.filter(f => f.isActive).length,
      categoryStats,
      priorityStats,
      avgVisibleScore: visible > 0 ? 
        articles
          .filter(a => !a.isFiltered)
          .reduce((sum, a) => sum + (a.articleScore || 0), 0) / visible : 0
    };
  }
});