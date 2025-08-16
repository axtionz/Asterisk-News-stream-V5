const natural = require('natural');
const crypto = require('crypto');

// Enhanced TF-IDF with financial context
const TfIdf = natural.TfIdf;
const tfidf = new TfIdf();

// Financial entity recognition patterns
const FINANCIAL_PATTERNS = {
  // Stock symbols and company names
  stockSymbols: /\b[A-Z]{1,5}\b(?=\s*(stock|shares|equity|NYSE|NASDAQ))/gi,
  companies: /\b[A-Z][a-zA-Z\s&]+(Inc\.|Corp\.|Company|Ltd\.|LLC|AG|SA|SE|PLC)\b/g,
  
  // Financial metrics and numbers
  percentages: /\d+\.?\d*%/g,
  currencies: /\$[\d,]+\.?\d*[BMK]?|\€[\d,]+\.?\d*[BMK]?|£[\d,]+\.?\d*[BMK]?/g,
  marketCap: /market\s+cap(?:italization)?/gi,
  
  // Time-sensitive indicators
  earnings: /\b(earnings|profit|revenue|guidance|outlook|forecast)\b/gi,
  quarters: /\b(Q[1-4]|first|second|third|fourth)\s+quarter\b/gi,
  
  // Market movements
  movements: /\b(rally|surge|plunge|drop|rise|fall|gain|loss|volatile)\b/gi,
  
  // Economic indicators
  indicators: /\b(GDP|inflation|unemployment|CPI|PPI|NFP|jobless|recession|recovery)\b/gi
};

// Enhanced financial keyword database with relevance scores
const ENHANCED_CLASSIFICATIONS = {
  // High-impact market keywords (weight: 1.0)
  highImpact: {
    'earnings-beat': ['beat', 'exceeds', 'outperform', 'surprise', 'guidance'],
    'earnings-miss': ['miss', 'disappoints', 'below', 'underwhelm', 'concern'],
    'merger-acquisition': ['merger', 'acquisition', 'buyout', 'takeover', 'deal'],
    'ipo-listing': ['ipo', 'public', 'listing', 'debut', 'offering'],
    'dividend': ['dividend', 'payout', 'yield', 'distribution'],
    'bankruptcy': ['bankruptcy', 'chapter', 'restructure', 'insolvent'],
    'regulatory': ['fda', 'sec', 'regulation', 'compliance', 'investigation']
  },
  
  // Medium-impact sector keywords (weight: 0.7)
  mediumImpact: {
    'tech-innovation': ['ai', 'machine learning', 'cloud', 'saas', 'digital transformation'],
    'crypto-blockchain': ['bitcoin', 'ethereum', 'blockchain', 'defi', 'nft', 'cryptocurrency'],
    'green-energy': ['renewable', 'solar', 'wind', 'electric vehicle', 'clean energy'],
    'biotech-pharma': ['clinical trial', 'drug approval', 'pharmaceutical', 'biotech'],
    'real-estate': ['housing', 'mortgage', 'property', 'reit', 'construction'],
    'commodities': ['oil', 'gold', 'copper', 'wheat', 'natural gas', 'futures']
  },
  
  // Context keywords (weight: 0.5)
  contextual: {
    'timing': ['today', 'yesterday', 'this week', 'monthly', 'quarterly', 'annual'],
    'sentiment': ['optimistic', 'bullish', 'bearish', 'cautious', 'confident'],
    'magnitude': ['significant', 'major', 'minor', 'substantial', 'modest'],
    'geography': ['global', 'international', 'domestic', 'regional', 'local']
  }
};

// Named Entity Recognition for financial entities
class FinancialEntityExtractor {
  constructor() {
    this.stockSymbolCache = new Map();
    this.companyCache = new Map();
  }
  
  extractEntities(text) {
    const entities = {
      companies: [],
      stockSymbols: [],
      currencies: [],
      percentages: [],
      quarters: [],
      indicators: []
    };
    
    // Extract stock symbols
    const stockMatches = text.match(FINANCIAL_PATTERNS.stockSymbols) || [];
    entities.stockSymbols = [...new Set(stockMatches.map(s => s.toUpperCase()))];
    
    // Extract company names
    const companyMatches = text.match(FINANCIAL_PATTERNS.companies) || [];
    entities.companies = [...new Set(companyMatches)];
    
    // Extract financial figures
    entities.currencies = text.match(FINANCIAL_PATTERNS.currencies) || [];
    entities.percentages = text.match(FINANCIAL_PATTERNS.percentages) || [];
    
    // Extract quarters and time periods
    entities.quarters = text.match(FINANCIAL_PATTERNS.quarters) || [];
    
    // Extract economic indicators
    entities.indicators = text.match(FINANCIAL_PATTERNS.indicators) || [];
    
    return entities;
  }
}

// Enhanced tag scoring system
class TagScorer {
  constructor() {
    this.entityExtractor = new FinancialEntityExtractor();
  }
  
  scoreTag(tag, context, entities) {
    let score = 0;
    const lowerTag = tag.toLowerCase();
    const lowerContext = context.toLowerCase();
    
    // Base TF-IDF score
    score += this.getTfIdfScore(tag, context);
    
    // Entity bonus
    if (this.isFinancialEntity(tag, entities)) {
      score += 0.3;
    }
    
    // High-impact keyword bonus
    for (const [category, keywords] of Object.entries(ENHANCED_CLASSIFICATIONS.highImpact)) {
      if (keywords.some(keyword => lowerTag.includes(keyword) || lowerContext.includes(keyword))) {
        score += 1.0;
        break;
      }
    }
    
    // Medium-impact keyword bonus
    for (const [category, keywords] of Object.entries(ENHANCED_CLASSIFICATIONS.mediumImpact)) {
      if (keywords.some(keyword => lowerTag.includes(keyword) || lowerContext.includes(keyword))) {
        score += 0.7;
        break;
      }
    }
    
    // Contextual keyword bonus
    for (const [category, keywords] of Object.entries(ENHANCED_CLASSIFICATIONS.contextual)) {
      if (keywords.some(keyword => lowerTag.includes(keyword) || lowerContext.includes(keyword))) {
        score += 0.5;
        break;
      }
    }
    
    // Position bonus (words in title get higher score)
    if (context.indexOf(tag) < 100) {
      score += 0.2;
    }
    
    return score;
  }
  
  getTfIdfScore(tag, context) {
    // Simple TF-IDF approximation
    const termFreq = (context.match(new RegExp(tag, 'gi')) || []).length;
    const docFreq = Math.log(100 / (termFreq + 1)); // Assuming 100 docs
    return (termFreq / context.split(' ').length) * docFreq;
  }
  
  isFinancialEntity(tag, entities) {
    return entities.companies.some(company => company.toLowerCase().includes(tag.toLowerCase())) ||
           entities.stockSymbols.includes(tag.toUpperCase()) ||
           entities.indicators.some(indicator => indicator.toLowerCase().includes(tag.toLowerCase()));
  }
}

// Enhanced tag extraction with smart filtering
class EnhancedTagExtractor {
  constructor() {
    this.scorer = new TagScorer();
    this.stopWords = new Set([
      ...natural.stopwords,
      'said', 'says', 'according', 'report', 'reports', 'news', 'article',
      'company', 'stock', 'market', 'price', 'share', 'shares', 'business'
    ]);
    this.financialStopWords = new Set([
      'inc', 'corp', 'ltd', 'llc', 'company', 'group', 'holdings', 'international'
    ]);
  }
  
  extractSmartTags(title, description, limit = 10) {
    const fullText = `${title} ${description}`;
    const entities = this.scorer.entityExtractor.extractEntities(fullText);
    
    // Extract candidate tags using multiple methods
    let candidateTags = new Set();
    
    // Method 1: TF-IDF based extraction
    tfidf.addDocument(fullText);
    const documentIndex = tfidf.documents.length - 1;
    const tfidfTerms = tfidf.listTerms(documentIndex);
    
    tfidfTerms.forEach(item => {
      if (this.isValidTag(item.term)) {
        candidateTags.add(item.term);
      }
    });
    
    // Method 2: Named entity extraction
    entities.companies.forEach(company => {
      const cleanCompany = this.cleanCompanyName(company);
      if (cleanCompany.length > 2) candidateTags.add(cleanCompany.toLowerCase());
    });
    
    entities.stockSymbols.forEach(symbol => {
      candidateTags.add(symbol.toLowerCase());
    });
    
    // Method 3: Key phrase extraction
    const keyPhrases = this.extractKeyPhrases(fullText);
    keyPhrases.forEach(phrase => candidateTags.add(phrase));
    
    // Method 4: Financial pattern matching
    this.extractFinancialTerms(fullText).forEach(term => candidateTags.add(term));
    
    // Score and rank tags
    const scoredTags = Array.from(candidateTags)
      .map(tag => ({
        tag,
        score: this.scorer.scoreTag(tag, fullText, entities),
        relevance: this.calculateRelevance(tag, title, description)
      }))
      .filter(item => item.score > 0.1) // Minimum threshold
      .sort((a, b) => (b.score * b.relevance) - (a.score * a.relevance))
      .slice(0, limit);
    
    return {
      tags: scoredTags.map(item => item.tag),
      scoredTags: scoredTags,
      entities: entities,
      metadata: {
        totalCandidates: candidateTags.size,
        selectedCount: scoredTags.length,
        avgScore: scoredTags.reduce((sum, item) => sum + item.score, 0) / scoredTags.length
      }
    };
  }
  
  isValidTag(term) {
    return term.length > 2 && 
           term.length < 25 &&
           !this.stopWords.has(term.toLowerCase()) &&
           !this.financialStopWords.has(term.toLowerCase()) &&
           !/^\d+$/.test(term) &&
           !/^[^a-zA-Z]+$/.test(term);
  }
  
  cleanCompanyName(company) {
    return company
      .replace(/\b(Inc\.|Corp\.|Company|Ltd\.|LLC|AG|SA|SE|PLC)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  
  extractKeyPhrases(text) {
    const phrases = [];
    const words = text.toLowerCase().split(/\s+/);
    
    // Extract 2-3 word phrases
    for (let i = 0; i < words.length - 1; i++) {
      const bigram = `${words[i]} ${words[i + 1]}`;
      if (this.isValidPhrase(bigram)) {
        phrases.push(bigram);
      }
      
      if (i < words.length - 2) {
        const trigram = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
        if (this.isValidPhrase(trigram)) {
          phrases.push(trigram);
        }
      }
    }
    
    return phrases;
  }
  
  isValidPhrase(phrase) {
    const words = phrase.split(' ');
    return words.length >= 2 &&
           words.every(word => !this.stopWords.has(word)) &&
           phrase.length > 5 &&
           phrase.length < 30;
  }
  
  extractFinancialTerms(text) {
    const terms = [];
    const lowerText = text.toLowerCase();
    
    // Pattern-based extraction for financial terms
    const patterns = [
      /\b(earnings|revenue|profit|loss|guidance)\s+(beat|miss|exceed|disappoint)/gi,
      /\b(stock|share)\s+(price|rally|surge|drop|fall)/gi,
      /\b(market\s+cap|pe\s+ratio|debt\s+ratio)/gi,
      /\b(dividend\s+yield|payout\s+ratio)/gi
    ];
    
    patterns.forEach(pattern => {
      const matches = text.match(pattern) || [];
      matches.forEach(match => {
        terms.push(match.toLowerCase().replace(/\s+/g, '-'));
      });
    });
    
    return terms;
  }
  
  calculateRelevance(tag, title, description) {
    let relevance = 1.0;
    
    // Title appearance bonus
    if (title.toLowerCase().includes(tag.toLowerCase())) {
      relevance += 0.5;
    }
    
    // Description frequency
    const descFreq = (description.toLowerCase().match(new RegExp(tag.toLowerCase(), 'g')) || []).length;
    relevance += Math.min(descFreq * 0.1, 0.3);
    
    // Length penalty for very long tags
    if (tag.length > 15) {
      relevance *= 0.8;
    }
    
    return Math.min(relevance, 2.0);
  }
}

// Tag relationship mapping
class TagRelationshipMapper {
  constructor() {
    this.relationships = new Map();
    this.cooccurrenceMatrix = new Map();
  }
  
  buildRelationships(articles) {
    articles.forEach(article => {
      if (article.tags && article.tags.length > 1) {
        // Build co-occurrence matrix
        for (let i = 0; i < article.tags.length; i++) {
          for (let j = i + 1; j < article.tags.length; j++) {
            const tag1 = article.tags[i];
            const tag2 = article.tags[j];
            const pair = [tag1, tag2].sort().join('|');
            
            this.cooccurrenceMatrix.set(pair, 
              (this.cooccurrenceMatrix.get(pair) || 0) + 1
            );
          }
        }
      }
    });
    
    return this.generateRelationshipGraph();
  }
  
  generateRelationshipGraph() {
    const graph = {};
    
    this.cooccurrenceMatrix.forEach((count, pair) => {
      if (count >= 3) { // Minimum co-occurrence threshold
        const [tag1, tag2] = pair.split('|');
        
        if (!graph[tag1]) graph[tag1] = [];
        if (!graph[tag2]) graph[tag2] = [];
        
        graph[tag1].push({ tag: tag2, weight: count });
        graph[tag2].push({ tag: tag1, weight: count });
      }
    });
    
    return graph;
  }
  
  getRelatedTags(tag, limit = 5) {
    const relationships = this.relationships.get(tag) || [];
    return relationships
      .sort((a, b) => b.weight - a.weight)
      .slice(0, limit)
      .map(rel => rel.tag);
  }
}

module.exports = {
  EnhancedTagExtractor,
  TagRelationshipMapper,
  FinancialEntityExtractor,
  TagScorer,
  ENHANCED_CLASSIFICATIONS,
  FINANCIAL_PATTERNS
};