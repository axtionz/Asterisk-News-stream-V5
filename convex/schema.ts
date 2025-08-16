import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  articles: defineTable({
    title: v.string(),
    link: v.string(),
    description: v.string(),
    summary: v.string(),
    pubDate: v.number(), // Unix timestamp
    sources: v.array(v.string()),
    tags: v.array(v.string()),
    market: v.string(),
    industry: v.string(),
    sector: v.string(),
    sentiment: v.number(), // -1 to 1
    canonicalId: v.string(),
    // New hard filter fields (optional for backward compatibility)
    category: v.optional(v.string()), // Primary category: Earnings, Markets, Analysis, Breaking, etc.
    priority: v.optional(v.number()), // 1 (highest) to 5 (lowest)
    contentType: v.optional(v.string()), // News, Analysis, Earnings, Economic Data, etc.
    urgency: v.optional(v.string()), // Breaking, Important, Normal, Background
    articleScore: v.optional(v.number()), // Relevance score 0-100
    isFiltered: v.optional(v.boolean()), // Whether article passed filters
    filterReason: v.optional(v.string()), // Why filtered out if applicable
  })
    .index("by_canonical_id", ["canonicalId"])
    .index("by_pub_date", ["pubDate"])
    .index("by_market", ["market"])
    .index("by_industry", ["industry"])
    .index("by_sector", ["sector"])
    .index("by_classification", ["market", "industry", "sector"])
    // New hard filter indexes
    .index("by_category", ["category"])
    .index("by_priority", ["priority"])
    .index("by_content_type", ["contentType"])
    .index("by_urgency", ["urgency"])
    .index("by_article_score", ["articleScore"])
    .index("by_filtered_status", ["isFiltered"])
    .index("by_category_priority", ["category", "priority"])
    .index("by_market_category", ["market", "category"])
    .index("by_filtered_score", ["isFiltered", "articleScore"])
    .searchIndex("search_title", {
      searchField: "title",
      filterFields: ["market", "industry", "sector", "category", "contentType", "urgency"]
    })
    .searchIndex("search_content", {
      searchField: "description",
      filterFields: ["market", "industry", "sector", "category", "contentType", "urgency"]
    }),

  // New filter configuration table
  filterConfig: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    isActive: v.boolean(),
    filterType: v.string(), // "market", "category", "keyword", "source", "sentiment", "preset", "custom"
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
    action: v.string(), // "include", "exclude", "boost", "demote"
    priority: v.number(), // Filter execution order
    createdAt: v.number(),
    updatedAt: v.number()
  })
    .index("by_active", ["isActive"])
    .index("by_priority", ["priority"])
    .index("by_type", ["filterType"]),

  rssFeeds: defineTable({
    url: v.string(),
    name: v.string(),
    lastFetched: v.optional(v.number()),
    isActive: v.boolean(),
    errorCount: v.number(),
    lastError: v.optional(v.string()),
  })
    .index("by_active", ["isActive"])
    .index("by_last_fetched", ["lastFetched"]),

  processingStats: defineTable({
    date: v.string(), // YYYY-MM-DD format
    articlesProcessed: v.number(),
    feedsFetched: v.number(),
    duplicatesFound: v.number(),
    errors: v.number(),
  })
    .index("by_date", ["date"]),

  tags: defineTable({
    name: v.string(),
    frequency: v.number(),
    lastUsed: v.number(),
  })
    .index("by_name", ["name"])
    .index("by_frequency", ["frequency"])
    .index("by_last_used", ["lastUsed"]),
});