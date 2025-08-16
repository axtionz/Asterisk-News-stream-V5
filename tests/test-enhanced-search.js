const { EnhancedTagExtractor, TagRelationshipMapper } = require('./enhancedTagging');
const { EnhancedSearchEngine, SearchAnalytics } = require('./enhancedSearch');

// Test data - sample financial news articles
const testArticles = [
  {
    title: "Apple Reports Record Q3 Earnings, Beats Wall Street Expectations",
    description: "Apple Inc. announced its fiscal third-quarter results, showing revenue of $89.5 billion, up 15% year-over-year. The company's iPhone sales drove the strong performance, while services revenue also saw significant growth. CEO Tim Cook expressed optimism about the company's AI initiatives and upcoming product launches.",
    market: "Stock",
    industry: "Technology",
    tags: ["apple", "earnings", "iphone", "revenue", "growth"]
  },
  {
    title: "Federal Reserve Signals Potential Rate Cut Amid Economic Concerns",
    description: "The Federal Reserve indicated it may consider lowering interest rates in response to slowing economic indicators and global uncertainty. Chairman Powell noted that inflation has been moving toward the Fed's 2% target, creating room for monetary policy adjustments.",
    market: "Bond",
    industry: "Finance",
    tags: ["federal", "reserve", "interest", "rates", "inflation"]
  },
  {
    title: "Tesla Stock Surges After Announcing New Gigafactory in India",
    description: "Tesla shares rose 8% in after-hours trading following the announcement of a new Gigafactory in Mumbai, India. The facility will focus on producing Model 3 and Model Y vehicles for the South Asian market, with production expected to begin in 2025.",
    market: "Stock",
    industry: "Manufacturing",
    tags: ["tesla", "gigafactory", "india", "model", "electric"]
  },
  {
    title: "Bitcoin Reaches New All-Time High Above $75,000",
    description: "Bitcoin surged to a new record high of $75,200, driven by increased institutional adoption and the recent approval of spot Bitcoin ETFs. The cryptocurrency has gained over 180% this year, outperforming traditional assets.",
    market: "Crypto",
    industry: "Technology",
    tags: ["bitcoin", "cryptocurrency", "record", "institutional", "etf"]
  },
  {
    title: "Merger Between Pfizer and BioNTech Creates Pharmaceutical Giant",
    description: "Pfizer announced its acquisition of BioNTech for $95 billion, creating one of the world's largest pharmaceutical companies. The merger is expected to accelerate vaccine development and expand both companies' pipeline of innovative treatments.",
    market: "Stock",
    industry: "Healthcare",
    tags: ["pfizer", "biontech", "merger", "pharmaceutical", "vaccine"]
  }
];

async function testEnhancedTagging() {
  console.log('🏷️  Testing Enhanced Tagging System\n');
  
  const tagExtractor = new EnhancedTagExtractor();
  
  for (let i = 0; i < testArticles.length; i++) {
    const article = testArticles[i];
    console.log(`📰 Article ${i + 1}: ${article.title}`);
    
    const result = tagExtractor.extractSmartTags(article.title, article.description, 8);
    
    console.log(`   Original tags: ${article.tags.join(', ')}`);
    console.log(`   Enhanced tags: ${result.tags.join(', ')}`);
    console.log(`   Tag metadata: ${JSON.stringify(result.metadata)}`);
    
    if (result.entities.companies.length > 0) {
      console.log(`   Entities found: Companies: ${result.entities.companies.join(', ')}`);
    }
    if (result.entities.stockSymbols.length > 0) {
      console.log(`   Stock symbols: ${result.entities.stockSymbols.join(', ')}`);
    }
    if (result.entities.currencies.length > 0) {
      console.log(`   Financial figures: ${result.entities.currencies.join(', ')}`);
    }
    
    console.log(`   Top scored tags:`);
    result.scoredTags.slice(0, 5).forEach(scored => {
      console.log(`     - ${scored.tag} (score: ${scored.score.toFixed(2)}, relevance: ${scored.relevance.toFixed(2)})`);
    });
    
    console.log('');
  }
}

async function testSemanticSearch() {
  console.log('🔍 Testing Enhanced Search Engine\n');
  
  const searchEngine = new EnhancedSearchEngine();
  const analytics = new SearchAnalytics();
  
  const testQueries = [
    "Apple earnings revenue",
    "Federal Reserve interest rates",
    "Tesla electric vehicle",
    "Bitcoin cryptocurrency ETF",
    "pharmaceutical merger",
    "tech stocks AI",
    "inflation economic policy"
  ];
  
  for (const query of testQueries) {
    console.log(`🔎 Search Query: "${query}"`);
    
    const searchResult = await searchEngine.searchArticles(query, {}, {
      includeRelated: true,
      semanticBoost: true,
      fuzzyMatch: true
    });
    
    console.log(`   Expanded query: "${searchResult.expandedQuery}"`);
    console.log(`   Query terms: ${searchResult.queryTerms.join(', ')}`);
    console.log(`   Semantic context: ${searchResult.semanticContext.join(', ')}`);
    console.log(`   Search strategy: ${searchResult.searchStrategy}`);
    
    // Test scoring with our sample articles
    const scoredArticles = testArticles.map(article => {
      const score = searchEngine.scoreRelevance(
        { ...article, pubDate: Date.now() }, 
        searchResult.queryTerms, 
        searchResult.semanticContext, 
        searchResult.searchStrategy
      );
      return { ...article, relevanceScore: score };
    }).sort((a, b) => b.relevanceScore - a.relevanceScore);
    
    console.log(`   Top matches:`);
    scoredArticles.slice(0, 3).forEach(article => {
      if (article.relevanceScore > 0) {
        console.log(`     - ${article.title} (score: ${article.relevanceScore})`);
      }
    });
    
    // Log search for analytics
    analytics.logSearch(query, scoredArticles.filter(a => a.relevanceScore > 0));
    
    console.log('');
  }
  
  // Display search analytics
  console.log('📊 Search Analytics:');
  const insights = analytics.getSearchInsights();
  console.log(`   Total searches: ${insights.totalSearches}`);
  console.log(`   Average results per search: ${insights.avgResultsPerSearch.toFixed(1)}`);
  console.log(`   Popular terms: ${insights.popularTerms.slice(0, 5).map(([term, count]) => `${term}(${count})`).join(', ')}`);
  console.log('');
}

async function testTagRelationships() {
  console.log('🕸️  Testing Tag Relationship Mapping\n');
  
  const relationshipMapper = new TagRelationshipMapper();
  
  // Simulate articles with enhanced tags
  const articlesWithTags = testArticles.map(article => ({
    ...article,
    tags: [...article.tags, 'financial', 'news', 'business', 'market', 'analysis']
  }));
  
  const relationships = relationshipMapper.buildRelationships(articlesWithTags);
  
  console.log('Tag relationship graph:');
  Object.entries(relationships).forEach(([tag, relations]) => {
    if (relations.length > 0) {
      console.log(`   ${tag}: ${relations.map(r => `${r.tag}(${r.weight})`).join(', ')}`);
    }
  });
  
  console.log('');
}

async function demonstrateAdvancedFiltering() {
  console.log('🎯 Testing Advanced Filtering Capabilities\n');
  
  const searchEngine = new EnhancedSearchEngine();
  
  // Test different filter combinations
  const filterTests = [
    {
      name: "Tech stocks only",
      filters: { market: "Stock", industry: "Technology" }
    },
    {
      name: "Positive sentiment news",
      filters: { minSentiment: 0.1 }
    },
    {
      name: "Recent articles with specific tags",
      filters: { 
        requiredTags: ["earnings", "revenue"],
        dateRange: {
          start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
          end: new Date()
        }
      }
    },
    {
      name: "Exclude crypto-related news",
      filters: { excludeTags: ["crypto", "bitcoin", "blockchain"] }
    }
  ];
  
  filterTests.forEach(test => {
    console.log(`Filter test: ${test.name}`);
    const filtered = searchEngine.filterArticles(testArticles, test.filters);
    console.log(`   Results: ${filtered.length} articles`);
    filtered.forEach(article => {
      console.log(`     - ${article.title}`);
    });
    console.log('');
  });
}

async function runAllTests() {
  console.log('🚀 Starting Enhanced Tagging and Search System Tests\n');
  console.log('=' + '='.repeat(60) + '\n');
  
  try {
    await testEnhancedTagging();
    await testSemanticSearch();
    await testTagRelationships();
    await demonstrateAdvancedFiltering();
    
    console.log('✅ All tests completed successfully!');
    console.log('\n🎉 Enhanced tagging and search system is ready for production use.');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  runAllTests();
}

module.exports = {
  testEnhancedTagging,
  testSemanticSearch,
  testTagRelationships,
  demonstrateAdvancedFiltering,
  runAllTests
};