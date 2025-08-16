# Hard Filter System Documentation

## Overview

The Hard Filter System is a comprehensive article filtering and categorization engine designed to improve the quality and organization of the news feed. It automatically analyzes, categorizes, scores, and filters articles based on multiple criteria, ensuring users receive the most relevant and high-quality financial news.

## Key Features

### 1. **Automatic Categorization**
Articles are automatically classified into primary categories:
- **Earnings**: Financial results, quarterly reports, revenue announcements
- **Breaking**: Urgent news requiring immediate attention  
- **Markets**: Stock market, trading, indices updates
- **Economic**: Federal Reserve, monetary policy, economic data
- **Corporate**: M&A, deals, corporate actions
- **Analysis**: Market commentary, forecasts, research
- **Crypto**: Cryptocurrency and blockchain news
- **General**: Other financial news

### 2. **Priority System (1-5 Scale)**
- **Priority 1**: Breaking news, earnings reports - highest visibility
- **Priority 2**: Important market events, economic announcements
- **Priority 3**: Regular market news and analysis
- **Priority 4**: Background information
- **Priority 5**: Lower priority content

### 3. **Content Type Classification**
- Earnings Report
- Breaking News  
- Economic Data
- Analysis
- Corporate News
- General News

### 4. **Urgency Levels**
- **Breaking**: Recent urgent news (< 1 hour old)
- **Important**: Significant market events, strong sentiment
- **Normal**: Regular news flow (< 24 hours)
- **Background**: Older content

### 5. **Article Scoring (0-100)**
Intelligent scoring based on:
- Category relevance (Earnings=90, Breaking=85, Markets=80, etc.)
- Market specificity (+10 for non-general markets)
- Industry focus (+5 for specific industries)
- Sentiment strength (strong sentiment = higher relevance)
- Source diversity (multiple sources boost score)
- Tag richness (more tags = better categorized)

### 6. **Quality Filters**
Automatically filters out:
- Low-quality content (score < 40)
- Articles with excluded keywords (gossip, rumor, unconfirmed)
- Content outside acceptable sentiment ranges
- Articles from unreliable sources

## RSS Feed Utilization

The system leverages the existing categorized RSS structure:

### **Earnings-Focused Feeds**
- Nasdaq Earnings feed → Automatically tagged as "Earnings" category
- Company quarterly results → High priority scoring
- EPS and revenue reports → Premium treatment

### **Market-Specific Feeds**  
- Stock feeds → "Stock" market classification
- Crypto feeds → "Crypto" market with specialized handling
- Forex feeds → "Forex" market categorization
- Commodities → "Commodity" market classification

### **Source-Based Quality**
- Premium sources (CNBC, Reuters, WSJ) → Score boost
- Federal Reserve feeds → "Economic" category + high priority
- Analysis feeds → "Analysis" content type

## Filter Configurations

### **Preset Filters Available**

1. **Earnings Focus** 
   - Includes: Earnings, Markets categories
   - Min Score: 70, Max Priority: 2
   - Action: Boost visibility

2. **Breaking News Only**
   - Includes: Breaking, Important urgency
   - Categories: Breaking, Markets, Economic  
   - Action: Include only

3. **High Quality Articles**
   - Min Score: 60
   - Trusted sources only
   - Moderate sentiment range
   - Action: Include

4. **Traditional Markets**
   - Markets: Stock, Bond, Forex
   - Categories: Markets, Earnings, Economic
   - Action: Focus on traditional finance

5. **Noise Reduction**
   - Excludes: Low scores, extreme sentiment
   - Keywords: rumor, speculation, gossip
   - Action: Filter out low-quality content

### **Custom Filter Creation**
Users can create custom filters with:
- Market selection (Stock, Crypto, Bond, etc.)
- Category filters (Earnings, Breaking, etc.)  
- Keyword inclusion/exclusion
- Source whitelisting/blacklisting
- Score and priority thresholds
- Sentiment range controls

## Implementation Details

### **Database Schema Enhancements**
New fields added to articles:
```typescript
category: string        // Primary category
priority: number       // 1-5 priority level  
contentType: string    // Content classification
urgency: string        // Breaking/Important/Normal/Background
articleScore: number   // 0-100 relevance score
isFiltered: boolean    // Whether article passed filters
filterReason: string   // Why filtered (if applicable)
```

### **Performance Optimizations**
- Indexed filtering fields for fast queries
- Cached filter configurations  
- Batch processing of articles
- Efficient duplicate detection with canonical IDs

### **Filter Processing Pipeline**
1. **Article Ingestion** → RSS feeds processed
2. **Content Analysis** → NLP analysis for categorization  
3. **Filter Application** → Rules applied in priority order
4. **Score Calculation** → Relevance scoring
5. **Database Storage** → Enhanced articles stored
6. **Real-time Updates** → Filtered feed available

## API Usage Examples

### **Get Filtered Articles**
```javascript
// Get high-priority earnings articles
const articles = await convex.query("articles:getArticles", {
  category: "Earnings",
  priority: 2,
  minScore: 70,
  limit: 20
});

// Get breaking news only
const breaking = await convex.query("articles:getArticles", {
  urgency: "Breaking", 
  showFiltered: false
});
```

### **Search with Filters**
```javascript
const results = await convex.query("articles:searchArticles", {
  searchTerm: "Apple earnings",
  category: "Earnings",
  contentType: "Earnings Report",
  urgency: "Important"
});
```

### **Filter Management**
```javascript
// Create custom filter
await convex.mutation("hardFilter:upsertFilterConfig", {
  name: "My Crypto Filter",
  criteria: {
    markets: ["Crypto"],
    scoreThreshold: 60,
    keywords: ["bitcoin", "ethereum"]
  },
  action: "include",
  priority: 3
});
```

## Monitoring and Analytics

### **Filter Performance Metrics**
- Filter rate percentage
- Category distribution
- Priority level breakdown  
- Average article scores
- Source quality metrics

### **Real-time Statistics**
- Total vs. visible articles
- Articles filtered per category
- Top-performing sources
- Sentiment analysis trends

## Benefits

### **For Users**
- **Reduced Noise**: Low-quality content automatically filtered
- **Better Organization**: Clear categorization and priority
- **Relevant Content**: Higher-scored, more relevant articles surface first
- **Customizable**: Personalized filter presets

### **For System**
- **Scalable Processing**: Efficient batch filtering
- **Quality Control**: Consistent content standards
- **Performance**: Fast filtering with indexed queries
- **Extensible**: Easy to add new filter criteria

## Future Enhancements

### **Planned Improvements**
- Machine learning-based scoring refinements
- User behavior-based filter optimization  
- Real-time trending topic detection
- Advanced sentiment analysis integration
- Cross-article relationship mapping

### **Integration Points**
- Smart summarization system (next phase)
- User preference learning
- Market volatility correlation
- Social media sentiment integration

## Testing and Validation

The system includes comprehensive testing:
- Mock article processing validation
- Filter logic unit tests  
- Performance benchmarking
- Edge case handling verification

Run test suite with:
```bash
node test-filters.js
```

## Configuration Management

Filter presets are stored in the `filterConfig` table and can be managed via:
- Convex mutations for CRUD operations
- Built-in preset initialization
- Custom filter creation APIs
- Real-time filter activation/deactivation

This hard filter system provides a solid foundation for organized, high-quality news consumption while leveraging the existing RSS categorization to ensure relevant financial content reaches users efficiently.