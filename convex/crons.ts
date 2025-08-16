import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Process RSS feeds every minute for real-time updates
crons.interval(
  "process-rss-feeds",
  { minutes: 1 },
  internal.rssProcessor.processFeeds
);

// Clean up old articles (keep 30 days) - runs daily at midnight
crons.daily(
  "cleanup-old-articles",
  { hourUTC: 0, minuteUTC: 0 },
  internal.articles.cleanupOldArticles,
  { daysToKeep: 30 }
);

export default crons;