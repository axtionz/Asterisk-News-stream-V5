const natural = require('natural');
const { EnhancedTagExtractor, TagRelationshipMapper, ENHANCED_CLASSIFICATIONS } = require('./enhancedTagging');

// Enhanced search with semantic matching and intelligent ranking
class EnhancedSearchEngine {
  constructor() {
    this.tagExtractor = new EnhancedTagExtractor();
    this.relationshipMapper = new TagRelationshipMapper();
    this.stemmer = natural.PorterStemmer;
    this.distance = natural.JaroWinklerDistance;
    
    // Search query expansion dictionary
    this.synonyms = {
      'profit': ['earnings', 'revenue', 'income', 'gains'],
      'loss': ['deficit', 'decline', 'drop', 'decrease'],
      'growth': ['increase', 'rise', 'expansion', 'surge'],
      'merger': ['acquisition', 'buyout', 'takeover'],
      'stock': ['equity', 'shares', 'securities'],
      'crypto': ['cryptocurrency', 'bitcoin', 'blockchain'],
      'tech': ['technology', 'software', 'digital'],
      'bank': ['banking', 'financial', 'finance']
    };
    
    // Semantic field mapping
    this.semanticFields = {
      'financial_performance': ['earnings', 'revenue', 'profit', 'loss', 'guidance', 'forecast'],
      'market_movement': ['rally', 'surge', 'drop', 'volatility', 'bull', 'bear'],
      'corporate_actions': ['merger', 'acquisition', 'ipo', 'dividend', 'split'],
      'economic_indicators': ['gdp', 'inflation', 'unemployment', 'interest', 'fed'],
      'technology': ['ai', 'cloud', 'digital', 'software', 'innovation'],
      'energy': ['oil', 'renewable', 'solar', 'electric', 'battery']
    };
  }
  
  // Main search function with enhanced ranking
  async searchArticles(query, filters = {}, options = {}) {
    const {
      limit = 50,
      includeRelated = true,
      semanticBoost = true,
      fuzzyMatch = true,
      sortBy = 'relevance' // relevance, date, sentiment
    } = options;
    
    // Parse and expand query
    const expandedQuery = this.expandQuery(query);
    const queryTerms = this.tokenizeQuery(expandedQuery);
    const semanticContext = this.getSemanticContext(queryTerms);
    
    console.log(`🔍 Enhanced search: "${query}" → "${expandedQuery}"`);
    console.log(`📊 Query terms: ${queryTerms.join(', ')}`);
    console.log(`🧠 Semantic context: ${semanticContext.join(', ')}`);
    
    return {
      originalQuery: query,
      expandedQuery: expandedQuery,
      queryTerms: queryTerms,
      semanticContext: semanticContext,
      searchStrategy: this.determineSearchStrategy(queryTerms),
      filters: filters
    };
  }
  
  // Intelligent query expansion
  expandQuery(query) {
    let expandedQuery = query.toLowerCase();
    const words = query.toLowerCase().split(/\s+/);
    
    // Add synonyms
    words.forEach(word => {
      if (this.synonyms[word]) {
        expandedQuery += ' ' + this.synonyms[word].join(' ');
      }
    });
    
    // Handle financial abbreviations
    expandedQuery = expandedQuery
      .replace(/\bpe\b/g, 'price earnings ratio')
      .replace(/\broi\b/g, 'return on investment')
      .replace(/\bebitda\b/g, 'earnings before interest')
      .replace(/\byoy\b/g, 'year over year')
      .replace(/\bqoq\b/g, 'quarter over quarter')
      .replace(/\bipo\b/g, 'initial public offering')
      .replace(/\bm&a\b/g, 'merger acquisition');
    
    return expandedQuery;
  }
  
  // Tokenize query with financial context
  tokenizeQuery(query) {
    const tokens = [];
    const words = query.toLowerCase().split(/\s+/);
    
    // Extract single words
    words.forEach(word => {
      const cleaned = word.replace(/[^\w]/g, '');
      if (cleaned.length > 2) {
        tokens.push(cleaned);
        // Add stemmed version
        tokens.push(this.stemmer.stem(cleaned));
      }
    });
    
    // Extract phrases (2-3 words)
    for (let i = 0; i < words.length - 1; i++) {
      const phrase = words.slice(i, i + 2).join(' ');
      if (phrase.length > 5) tokens.push(phrase);
      
      if (i < words.length - 2) {
        const triPhrase = words.slice(i, i + 3).join(' ');
        if (triPhrase.length > 8) tokens.push(triPhrase);
      }
    }
    
    return [...new Set(tokens)];
  }
  
  // Get semantic context for query
  getSemanticContext(queryTerms) {
    const contexts = [];
    
    Object.entries(this.semanticFields).forEach(([field, keywords]) => {
      const matches = queryTerms.filter(term => 
        keywords.some(keyword => 
          term.includes(keyword) || keyword.includes(term) ||
          this.distance(term, keyword) > 0.8
        )
      );
      
      if (matches.length > 0) {
        contexts.push(field);
      }
    });
    
    return contexts;
  }
  
  // Determine best search strategy
  determineSearchStrategy(queryTerms) {
    const hasFinancialTerms = queryTerms.some(term => 
      Object.values(ENHANCED_CLASSIFICATIONS.highImpact).flat().includes(term)
    );
    
    const hasCompanyName = queryTerms.some(term => 
      /^[A-Z][a-z]+/.test(term) && term.length > 3
    );
    
    const hasStockSymbol = queryTerms.some(term => 
      /^[A-Z]{2,5}$/.test(term)
    );
    
    if (hasStockSymbol) return 'symbol_focused';
    if (hasCompanyName) return 'company_focused';
    if (hasFinancialTerms) return 'financial_focused';
    return 'general_semantic';
  }
  
  // Score article relevance to query
  scoreRelevance(article, queryTerms, semanticContext, searchStrategy) {
    let score = 0;
    const titleWeight = 3.0;
    const descriptionWeight = 1.5;
    const tagsWeight = 2.0;
    const summaryWeight = 1.2;
    
    const articleText = {
      title: (article.title || '').toLowerCase(),
      description: (article.description || '').toLowerCase(),
      summary: (article.summary || '').toLowerCase(),
      tags: (article.tags || []).join(' ').toLowerCase()
    };
    
    // Direct term matching with weights
    queryTerms.forEach(term => {
      if (articleText.title.includes(term)) {
        score += titleWeight;
      }
      if (articleText.description.includes(term)) {
        score += descriptionWeight;
      }
      if (articleText.tags.includes(term)) {
        score += tagsWeight;
      }
      if (articleText.summary.includes(term)) {
        score += summaryWeight;
      }
    });
    
    // Fuzzy matching for typos and variations
    queryTerms.forEach(term => {
      const words = articleText.title.split(' ');
      words.forEach(word => {
        if (word.length > 3 && this.distance(term, word) > 0.85) {
          score += titleWeight * 0.7; // Reduced weight for fuzzy matches
        }
      });
    });
    
    // Semantic context bonus
    semanticContext.forEach(context => {
      const contextKeywords = this.semanticFields[context] || [];
      const fullText = Object.values(articleText).join(' ');
      
      contextKeywords.forEach(keyword => {
        if (fullText.includes(keyword)) {
          score += 0.5;
        }
      });
    });
    
    // Strategy-specific bonuses
    switch (searchStrategy) {
      case 'symbol_focused':
        score *= article.market === 'Stock' ? 1.5 : 1.0;
        break;
      case 'company_focused':
        score *= article.industry !== 'General' ? 1.3 : 1.0;
        break;
      case 'financial_focused':
        score *= ['Stock', 'Bond', 'Forex'].includes(article.market) ? 1.4 : 1.0;
        break;
    }
    
    // Recency bonus (newer articles get slight boost)
    const daysOld = (Date.now() - article.pubDate) / (1000 * 60 * 60 * 24);
    if (daysOld < 1) score *= 1.2;
    else if (daysOld < 7) score *= 1.1;
    
    // Sentiment relevance (neutral to positive sentiment preferred for most searches)
    if (article.sentiment > 0) score *= 1.05;
    else if (article.sentiment < -0.5) score *= 0.95;
    
    return Math.round(score * 100) / 100;
  }
  
  // Filter articles with advanced criteria
  filterArticles(articles, filters) {
    return articles.filter(article => {
      // Standard filters
      if (filters.market && filters.market !== 'all' && article.market !== filters.market) {
        return false;
      }
      if (filters.industry && filters.industry !== 'all' && article.industry !== filters.industry) {
        return false;
      }
      if (filters.sector && filters.sector !== 'all' && article.sector !== filters.sector) {
        return false;
      }
      
      // Advanced filters
      if (filters.minSentiment && article.sentiment < filters.minSentiment) {
        return false;
      }
      if (filters.maxSentiment && article.sentiment > filters.maxSentiment) {
        return false;
      }
      if (filters.dateRange) {
        const articleDate = new Date(article.pubDate);
        if (articleDate < filters.dateRange.start || articleDate > filters.dateRange.end) {
          return false;
        }
      }
      if (filters.requiredTags && filters.requiredTags.length > 0) {
        const hasRequiredTags = filters.requiredTags.every(tag => 
          article.tags.some(articleTag => 
            articleTag.toLowerCase().includes(tag.toLowerCase())
          )
        );
        if (!hasRequiredTags) return false;
      }
      if (filters.excludeTags && filters.excludeTags.length > 0) {
        const hasExcludedTags = filters.excludeTags.some(tag => 
          article.tags.some(articleTag => 
            articleTag.toLowerCase().includes(tag.toLowerCase())
          )
        );
        if (hasExcludedTags) return false;
      }
      
      return true;
    });
  }
  
  // Sort articles by various criteria
  sortArticles(articles, sortBy, scores) {
    switch (sortBy) {
      case 'relevance':
        return articles.sort((a, b) => scores.get(b._id) - scores.get(a._id));
      case 'date':
        return articles.sort((a, b) => b.pubDate - a.pubDate);
      case 'sentiment':
        return articles.sort((a, b) => b.sentiment - a.sentiment);
      case 'market_impact':
        return articles.sort((a, b) => {
          const scoreA = (scores.get(a._id) || 0) * (Math.abs(a.sentiment) + 1);
          const scoreB = (scores.get(b._id) || 0) * (Math.abs(b.sentiment) + 1);
          return scoreB - scoreA;
        });
      default:
        return articles;
    }
  }
  
  // Generate search suggestions
  generateSuggestions(query, articlesTags) {
    const suggestions = [];
    const queryLower = query.toLowerCase();
    
    // Find related tags
    const allTags = articlesTags.flat();
    const tagFreq = {};
    allTags.forEach(tag => {
      tagFreq[tag] = (tagFreq[tag] || 0) + 1;
    });
    
    // Suggest popular tags that partially match
    Object.entries(tagFreq)
      .filter(([tag, freq]) => freq > 5 && tag.toLowerCase().includes(queryLower))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .forEach(([tag]) => suggestions.push(tag));
    
    // Suggest synonyms
    Object.entries(this.synonyms).forEach(([key, synonyms]) => {
      if (key.includes(queryLower) || synonyms.some(syn => syn.includes(queryLower))) {
        suggestions.push(...synonyms.filter(syn => !suggestions.includes(syn)));
      }
    });
    
    return suggestions.slice(0, 8);
  }
}

// Search analytics and insights
class SearchAnalytics {
  constructor() {
    this.searchHistory = [];
    this.popularTerms = new Map();
  }
  
  logSearch(query, results, timestamp = Date.now()) {
    this.searchHistory.push({
      query,
      resultCount: results.length,
      timestamp,
      avgRelevance: results.length > 0 ? 
        results.reduce((sum, r) => sum + (r.relevanceScore || 0), 0) / results.length : 0
    });
    
    // Update popular terms
    const terms = query.toLowerCase().split(/\s+/);
    terms.forEach(term => {
      if (term.length > 2) {
        this.popularTerms.set(term, (this.popularTerms.get(term) || 0) + 1);
      }
    });
  }
  
  getSearchInsights() {
    const recentSearches = this.searchHistory.slice(-100);
    const popularTermsArray = Array.from(this.popularTerms.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20);
    
    return {
      totalSearches: this.searchHistory.length,
      avgResultsPerSearch: recentSearches.reduce((sum, s) => sum + s.resultCount, 0) / recentSearches.length,
      popularTerms: popularTermsArray,
      searchTrends: this.calculateSearchTrends(),
      lowPerformingQueries: recentSearches.filter(s => s.resultCount < 3)
    };
  }
  
  calculateSearchTrends() {
    const trends = {};
    const oneWeekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
    
    this.searchHistory
      .filter(s => s.timestamp > oneWeekAgo)
      .forEach(search => {
        const day = new Date(search.timestamp).toDateString();
        trends[day] = (trends[day] || 0) + 1;
      });
    
    return trends;
  }
}

module.exports = {
  EnhancedSearchEngine,
  SearchAnalytics
};