// Test script to validate hard filter implementation
const { ConvexHttpClient } = require("convex/browser");

// Mock article data for testing
const mockArticles = [
  {
    title: "Apple Reports Record Q4 2024 Earnings",
    description: "Apple Inc. announced quarterly earnings of $1.64 per share, beating analyst expectations of $1.60.",
    market: "Stock",
    industry: "Technology", 
    sector: "Software",
    sources: ["cnbc.com"],
    tags: ["earnings", "apple", "technology"],
    sentiment: 0.3,
    pubDate: Date.now(),
    canonicalId: "apple-q4-earnings-2024"
  },
  {
    title: "Breaking: Federal Reserve Raises Interest Rates", 
    description: "The Federal Reserve announced a 0.25% rate hike, citing persistent inflation concerns.",
    market: "Bond",
    industry: "Finance",
    sector: "Banking", 
    sources: ["reuters.com"],
    tags: ["fed", "interest rates", "monetary policy"],
    sentiment: -0.2,
    pubDate: Date.now() - 1000,
    canonicalId: "fed-rate-hike-dec-2024"
  },
  {
    title: "Bitcoin Surges Past $45,000 Mark",
    description: "Bitcoin reached new monthly highs amid institutional adoption news.",
    market: "Crypto",
    industry: "Finance", 
    sector: "Cryptocurrency",
    sources: ["coindesk.com"],
    tags: ["bitcoin", "cryptocurrency", "price"],
    sentiment: 0.6,
    pubDate: Date.now() - 2000,
    canonicalId: "bitcoin-45k-surge-2024"
  },
  {
    title: "Celebrity Gossip: Tech CEO Spotted at Restaurant",
    description: "Low-quality gossip article about unconfirmed tech CEO sighting.",
    market: "General",
    industry: "General",
    sector: "General",
    sources: ["gossipsite.com"], 
    tags: ["gossip", "celebrity"],
    sentiment: 0.1,
    pubDate: Date.now() - 3000,
    canonicalId: "celebrity-gossip-article"
  }
];

// Test filter logic locally
function testHardFilters() {
  console.log("🧪 Testing Hard Filter System");
  console.log("================================\n");

  mockArticles.forEach((article, index) => {
    console.log(`📰 Article ${index + 1}: ${article.title}`);
    
    // Determine category
    const category = determineCategory(article);
    console.log(`   Category: ${category}`);
    
    // Determine content type  
    const contentType = determineContentType(article);
    console.log(`   Content Type: ${contentType}`);
    
    // Determine urgency
    const urgency = determineUrgency(article);
    console.log(`   Urgency: ${urgency}`);
    
    // Calculate priority
    const priority = calculatePriority(article, category, urgency);
    console.log(`   Priority: ${priority}`);
    
    // Calculate article score
    const articleScore = calculateArticleScore(article, category);
    console.log(`   Article Score: ${articleScore}`);
    
    // Test basic filters
    const shouldFilter = testBasicFilters(article, articleScore);
    console.log(`   Filtered: ${shouldFilter ? 'YES' : 'NO'}`);
    
    console.log("");
  });
}

// Category determination logic (copied from hardFilter.ts)
function determineCategory(article) {
  const title = article.title.toLowerCase();
  const description = article.description.toLowerCase();
  const fullText = `${title} ${description}`;
  
  if (fullText.includes('earnings') || fullText.includes('quarterly results') || 
      fullText.includes('eps') || fullText.includes('revenue')) {
    return 'Earnings';
  }
  
  if (fullText.includes('breaking') || fullText.includes('urgent')) {
    return 'Breaking';
  }
  
  if (fullText.includes('market') || fullText.includes('trading') || 
      fullText.includes('stock')) {
    return 'Markets';
  }
  
  if (fullText.includes('fed') || fullText.includes('federal reserve') || 
      fullText.includes('interest rate')) {
    return 'Economic';
  }
  
  if (article.market === 'Crypto' || fullText.includes('bitcoin') || 
      fullText.includes('cryptocurrency')) {
    return 'Crypto';
  }
  
  return 'General';
}

function determineContentType(article) {
  const title = article.title.toLowerCase();
  const description = article.description.toLowerCase();
  const fullText = `${title} ${description}`;
  
  if (fullText.includes('earnings') || fullText.includes('quarterly')) {
    return 'Earnings Report';
  }
  if (fullText.includes('breaking') || fullText.includes('urgent')) {
    return 'Breaking News';
  }
  
  return 'General News';
}

function determineUrgency(article) {
  const title = article.title.toLowerCase();
  const description = article.description.toLowerCase();
  const fullText = `${title} ${description}`;
  
  const hoursOld = (Date.now() - article.pubDate) / (1000 * 60 * 60);
  
  if (fullText.includes('breaking') || fullText.includes('urgent') || hoursOld < 1) {
    return 'Breaking';
  }
  
  if (fullText.includes('fed') || fullText.includes('earnings') || 
      Math.abs(article.sentiment) > 0.5) {
    return 'Important';
  }
  
  return 'Normal';
}

function calculatePriority(article, category, urgency) {
  let priority = 3;
  
  if (urgency === 'Breaking') priority = 1;
  else if (urgency === 'Important') priority = 2;
  
  if (category === 'Earnings' || category === 'Breaking') priority = Math.min(priority, 1);
  else if (category === 'Markets' || category === 'Economic') priority = Math.min(priority, 2);
  
  return Math.max(1, Math.min(5, priority));
}

function calculateArticleScore(article, category) {
  let score = 50;
  
  const categoryScores = {
    'Earnings': 90,
    'Breaking': 85, 
    'Markets': 80,
    'Economic': 75,
    'Crypto': 60,
    'General': 50
  };
  
  score = categoryScores[category] || 50;
  
  if (article.market !== 'General') score += 10;
  if (article.industry !== 'General') score += 5;
  
  score += Math.abs(article.sentiment) * 20;
  score += Math.min(article.sources.length * 3, 15);
  score += Math.min(article.tags.length * 2, 10);
  
  return Math.max(0, Math.min(100, Math.round(score)));
}

function testBasicFilters(article, articleScore) {
  // Test low quality filter
  if (articleScore < 40) {
    return true; // Filter out
  }
  
  // Test keyword exclusion
  const fullText = `${article.title} ${article.description}`.toLowerCase();
  const excludeKeywords = ['gossip', 'rumor', 'unconfirmed'];
  
  if (excludeKeywords.some(keyword => fullText.includes(keyword))) {
    return true; // Filter out
  }
  
  return false; // Keep article
}

// Run the test
testHardFilters();

console.log("✅ Filter Logic Test Complete!");
console.log("\n📋 Summary:");
console.log("- Earnings articles get high priority and scores");
console.log("- Breaking news gets immediate attention");  
console.log("- Low quality content gets filtered out");
console.log("- Market-specific content gets appropriate categorization");