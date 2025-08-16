import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation } from "convex/react";
import { api } from "../convex/_generated/api";
import styles from '../styles/Home.module.css';

export default function Home() {
  const [filters, setFilters] = useState({
    market: 'all',
    industry: 'all',
    sector: 'all',
    tags: '',
    // New advanced filters
    category: 'all',
    contentType: 'all',
    urgency: 'all',
    minPriority: '',
    maxPriority: '',
    minScore: '',
    maxScore: '',
    sentimentMin: '',
    sentimentMax: '',
    sources: ''
  });
  const [activePresets, setActivePresets] = useState([]);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchOptions, setSearchOptions] = useState({
    searchType: 'general',
    timeRange: 'all',
    sentiment: 'all'
  });
  const [notification, setNotification] = useState(null);
  const previousCountRef = useRef(0);

  // Convex real-time queries
  const articlesQuery = useQuery(api.articles.getArticles, {
    market: filters.market !== 'all' ? filters.market : undefined,
    industry: filters.industry !== 'all' ? filters.industry : undefined,
    sector: filters.sector !== 'all' ? filters.sector : undefined,
    tags: filters.tags ? filters.tags.split(',').map(tag => tag.trim()) : undefined,
    // Advanced filter parameters
    category: filters.category !== 'all' ? filters.category : undefined,
    contentType: filters.contentType !== 'all' ? filters.contentType : undefined,
    urgency: filters.urgency !== 'all' ? filters.urgency : undefined,
    minPriority: filters.minPriority ? parseInt(filters.minPriority) : undefined,
    maxPriority: filters.maxPriority ? parseInt(filters.maxPriority) : undefined,
    minScore: filters.minScore ? parseFloat(filters.minScore) : undefined,
    maxScore: filters.maxScore ? parseFloat(filters.maxScore) : undefined,
    sentimentMin: filters.sentimentMin ? parseFloat(filters.sentimentMin) : undefined,
    sentimentMax: filters.sentimentMax ? parseFloat(filters.sentimentMax) : undefined,
    sources: filters.sources ? filters.sources.split(',').map(s => s.trim()) : undefined,
    limit: 50,
  });

  const availableFilters = useQuery(api.articles.getFilterOptions);
  const hardFilterOptions = useQuery(api.hardFilter.getFilterOptions);
  const filterPresets = useQuery(api.filterPresets.getFilterPresets);
  const filterMetrics = useQuery(api.filterPresets.getFilterMetrics);
  const stats = useQuery(api.articles.getStats);

  // Mutations for filter presets
  const togglePreset = useMutation(api.filterPresets.togglePreset);

  // Enhanced search results (only when searching)
  const searchResults = useQuery(
    api.articles.semanticSearch,
    searchTerm.length >= 2 ? {
      searchTerm,
      searchType: searchOptions.searchType,
      timeRange: searchOptions.timeRange,
      sentiment: searchOptions.sentiment,
      market: filters.market !== 'all' ? filters.market : undefined,
      limit: 30,
    } : "skip"
  );

  // Determine which articles to display - backend now handles real-time sorting
  const rawArticles = searchTerm.length >= 2 ? searchResults : articlesQuery?.articles || [];
  
  // For search results, we keep the search relevance order
  // For regular articles, backend already sorts by _creationTime (newest processed first)
  // This ensures real-time feel where newly processed articles appear at the top
  const articles = rawArticles ? (searchTerm.length >= 2 ? rawArticles : rawArticles) : [];
  
  const isLoading = (searchTerm.length >= 2 ? searchResults : articlesQuery) === undefined;

  // Real-time notification for new articles
  useEffect(() => {
    if (stats && stats.totalArticles > previousCountRef.current && previousCountRef.current > 0) {
      const newCount = stats.totalArticles - previousCountRef.current;
      setNotification(`${newCount} new article${newCount > 1 ? 's' : ''} added! 🆕`);
      setTimeout(() => setNotification(null), 5000);
    }
    if (stats) {
      previousCountRef.current = stats.totalArticles;
    }
  }, [stats]);

  // Handle filter changes
  const handleFilterChange = (filterType, value) => {
    setFilters(prev => ({
      ...prev,
      [filterType]: value
    }));
    // Clear search when filters change
    setSearchTerm('');
  };

  // Handle search
  const handleSearchChange = (value) => {
    setSearchTerm(value);
  };

  // Handle search options change
  const handleSearchOptionChange = (option, value) => {
    setSearchOptions(prev => ({
      ...prev,
      [option]: value
    }));
  };

  // Handle preset toggle
  const handlePresetToggle = async (presetName, isActive) => {
    try {
      await togglePreset({ presetName, isActive });
      setActivePresets(prev => 
        isActive 
          ? [...prev, presetName]
          : prev.filter(name => name !== presetName)
      );
      setNotification(`Filter preset "${presetName}" ${isActive ? 'activated' : 'deactivated'}`);
      setTimeout(() => setNotification(null), 3000);
    } catch (error) {
      console.error('Error toggling preset:', error);
      setNotification('Error updating filter preset');
      setTimeout(() => setNotification(null), 3000);
    }
  };

  // Clear all filters
  const clearFilters = () => {
    setFilters({
      market: 'all',
      industry: 'all',
      sector: 'all',
      tags: '',
      category: 'all',
      contentType: 'all',
      urgency: 'all',
      minPriority: '',
      maxPriority: '',
      minScore: '',
      maxScore: '',
      sentimentMin: '',
      sentimentMax: '',
      sources: ''
    });
    setSearchTerm('');
    setSearchOptions({
      searchType: 'general',
      timeRange: 'all',
      sentiment: 'all'
    });
  };

  // Format date for display
  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
  };

  // Check if article is newly processed (within last 5 minutes)
  const isNewArticle = (creationTime) => {
    const fiveMinutesAgo = Date.now() - (5 * 60 * 1000);
    return creationTime > fiveMinutesAgo;
  };

  // Get time since article was processed
  const getProcessedTime = (creationTime) => {
    const now = Date.now();
    const diffMs = now - creationTime;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  // Get sentiment color and label
  const getSentimentDisplay = (sentiment) => {
    if (sentiment > 0.2) return { color: '#10b981', label: 'Positive' };
    if (sentiment < -0.2) return { color: '#ef4444', label: 'Negative' };
    return { color: '#6b7280', label: 'Neutral' };
  };

  return (
    <div className={styles.container}>
      {/* Notification */}
      {notification && (
        <div className="notification">
          {notification}
        </div>
      )}

      <header className={styles.header}>
        <h1 className={styles.title}>Live News Stream</h1>
        <div className={styles.status}>
          <div className={`${styles.statusIndicator} ${styles.connected}`}>
            🟢 Real-time Updates Active
          </div>
          {stats && (
            <div className={styles.realtimeCount}>
              {stats.totalArticles} total articles | {stats.todayArticles} today
            </div>
          )}
        </div>
      </header>

      {/* Enhanced Search Bar */}
      <div className={styles.searchContainer}>
        <input
          type="text"
          placeholder="Search articles with advanced semantic matching..."
          value={searchTerm}
          onChange={(e) => handleSearchChange(e.target.value)}
          className={styles.searchInput}
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm('')}
            className={styles.clearSearch}
          >
            Clear Search
          </button>
        )}
      </div>

      {/* Advanced Search Options */}
      {searchTerm.length >= 2 && (
        <div className={styles.searchOptionsContainer}>
          <div className={styles.searchOptions}>
            <div className={styles.searchOption}>
              <label htmlFor="searchType">Search Type:</label>
              <select
                id="searchType"
                value={searchOptions.searchType}
                onChange={(e) => handleSearchOptionChange('searchType', e.target.value)}
                className={styles.select}
              >
                <option value="general">General</option>
                <option value="company">Company</option>
                <option value="topic">Topic</option>
                <option value="event">Event</option>
              </select>
            </div>

            <div className={styles.searchOption}>
              <label htmlFor="timeRange">Time Range:</label>
              <select
                id="timeRange"
                value={searchOptions.timeRange}
                onChange={(e) => handleSearchOptionChange('timeRange', e.target.value)}
                className={styles.select}
              >
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="week">Past Week</option>
                <option value="month">Past Month</option>
              </select>
            </div>

            <div className={styles.searchOption}>
              <label htmlFor="sentiment">Sentiment:</label>
              <select
                id="sentiment"
                value={searchOptions.sentiment}
                onChange={(e) => handleSearchOptionChange('sentiment', e.target.value)}
                className={styles.select}
              >
                <option value="all">All Sentiment</option>
                <option value="positive">Positive</option>
                <option value="neutral">Neutral</option>
                <option value="negative">Negative</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Filter Presets */}
      {filterPresets && filterPresets.length > 0 && (
        <div className={styles.presetsContainer}>
          <h2>Filter Presets</h2>
          <div className={styles.presets}>
            {filterPresets.map(preset => (
              <div key={preset._id} className={styles.presetItem}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={preset.isActive}
                    onChange={(e) => handlePresetToggle(preset.name, e.target.checked)}
                    className={styles.checkbox}
                  />
                  <span className={styles.presetName}>{preset.name}</span>
                </label>
                <span className={styles.presetDescription}>{preset.description}</span>
                <span className={`${styles.presetAction} ${preset.action === 'exclude' ? styles.exclude : styles.include}`}>
                  {preset.action}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter Metrics */}
      {filterMetrics && (
        <div className={styles.metricsContainer}>
          <h3>Filter Performance</h3>
          <div className={styles.metrics}>
            <div className={styles.metric}>
              <span className={styles.metricLabel}>Total Articles:</span>
              <span className={styles.metricValue}>{filterMetrics.totalArticles}</span>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricLabel}>Visible:</span>
              <span className={styles.metricValue}>{filterMetrics.visible}</span>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricLabel}>Filter Rate:</span>
              <span className={styles.metricValue}>{filterMetrics.filterRate}%</span>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricLabel}>Avg Score:</span>
              <span className={styles.metricValue}>{filterMetrics.avgVisibleScore?.toFixed(1)}</span>
            </div>
          </div>
        </div>
      )}

      <div className={styles.filtersContainer}>
        <div className={styles.filtersHeader}>
          <h2>Content Filters</h2>
          <button 
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            className={styles.toggleButton}
          >
            {showAdvancedFilters ? 'Hide' : 'Show'} Advanced Filters
          </button>
        </div>
        
        {/* Basic Filters */}
        <div className={styles.filters}>
          <div className={styles.filterGroup}>
            <label htmlFor="market">Market:</label>
            <select
              id="market"
              value={filters.market}
              onChange={(e) => handleFilterChange('market', e.target.value)}
              className={styles.select}
            >
              <option value="all">All Markets</option>
              {availableFilters?.markets?.map(market => (
                <option key={market} value={market}>{market}</option>
              ))}
            </select>
          </div>

          <div className={styles.filterGroup}>
            <label htmlFor="industry">Industry:</label>
            <select
              id="industry"
              value={filters.industry}
              onChange={(e) => handleFilterChange('industry', e.target.value)}
              className={styles.select}
            >
              <option value="all">All Industries</option>
              {availableFilters?.industries?.map(industry => (
                <option key={industry} value={industry}>{industry}</option>
              ))}
            </select>
          </div>

          <div className={styles.filterGroup}>
            <label htmlFor="sector">Sector:</label>
            <select
              id="sector"
              value={filters.sector}
              onChange={(e) => handleFilterChange('sector', e.target.value)}
              className={styles.select}
            >
              <option value="all">All Sectors</option>
              {availableFilters?.sectors?.map(sector => (
                <option key={sector} value={sector}>{sector}</option>
              ))}
            </select>
          </div>

          <div className={styles.filterGroup}>
            <label htmlFor="tags">Tags:</label>
            <input
              id="tags"
              type="text"
              value={filters.tags}
              onChange={(e) => handleFilterChange('tags', e.target.value)}
              placeholder="Enter tags separated by commas"
              className={styles.input}
            />
          </div>
        </div>

        {/* Advanced Filters */}
        {showAdvancedFilters && (
          <div className={styles.advancedFilters}>
            <h3>Advanced Filters</h3>
            
            <div className={styles.filters}>
              <div className={styles.filterGroup}>
                <label htmlFor="category">Category:</label>
                <select
                  id="category"
                  value={filters.category}
                  onChange={(e) => handleFilterChange('category', e.target.value)}
                  className={styles.select}
                >
                  <option value="all">All Categories</option>
                  {hardFilterOptions?.categories?.map(category => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </div>

              <div className={styles.filterGroup}>
                <label htmlFor="contentType">Content Type:</label>
                <select
                  id="contentType"
                  value={filters.contentType}
                  onChange={(e) => handleFilterChange('contentType', e.target.value)}
                  className={styles.select}
                >
                  <option value="all">All Types</option>
                  {hardFilterOptions?.contentTypes?.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div className={styles.filterGroup}>
                <label htmlFor="urgency">Urgency:</label>
                <select
                  id="urgency"
                  value={filters.urgency}
                  onChange={(e) => handleFilterChange('urgency', e.target.value)}
                  className={styles.select}
                >
                  <option value="all">All Urgency Levels</option>
                  {hardFilterOptions?.urgencyLevels?.map(urgency => (
                    <option key={urgency} value={urgency}>{urgency}</option>
                  ))}
                </select>
              </div>

              <div className={styles.rangeFilters}>
                <div className={styles.filterGroup}>
                  <label htmlFor="minPriority">Priority Range (1-5):</label>
                  <div className={styles.rangeInputs}>
                    <input
                      id="minPriority"
                      type="number"
                      min="1"
                      max="5"
                      value={filters.minPriority}
                      onChange={(e) => handleFilterChange('minPriority', e.target.value)}
                      placeholder="Min"
                      className={styles.rangeInput}
                    />
                    <span>to</span>
                    <input
                      type="number"
                      min="1"
                      max="5"
                      value={filters.maxPriority}
                      onChange={(e) => handleFilterChange('maxPriority', e.target.value)}
                      placeholder="Max"
                      className={styles.rangeInput}
                    />
                  </div>
                </div>

                <div className={styles.filterGroup}>
                  <label htmlFor="minScore">Score Range (0-100):</label>
                  <div className={styles.rangeInputs}>
                    <input
                      id="minScore"
                      type="number"
                      min="0"
                      max="100"
                      value={filters.minScore}
                      onChange={(e) => handleFilterChange('minScore', e.target.value)}
                      placeholder="Min"
                      className={styles.rangeInput}
                    />
                    <span>to</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={filters.maxScore}
                      onChange={(e) => handleFilterChange('maxScore', e.target.value)}
                      placeholder="Max"
                      className={styles.rangeInput}
                    />
                  </div>
                </div>

                <div className={styles.filterGroup}>
                  <label htmlFor="sentimentMin">Sentiment Range (-1 to 1):</label>
                  <div className={styles.rangeInputs}>
                    <input
                      id="sentimentMin"
                      type="number"
                      min="-1"
                      max="1"
                      step="0.1"
                      value={filters.sentimentMin}
                      onChange={(e) => handleFilterChange('sentimentMin', e.target.value)}
                      placeholder="Min"
                      className={styles.rangeInput}
                    />
                    <span>to</span>
                    <input
                      type="number"
                      min="-1"
                      max="1"
                      step="0.1"
                      value={filters.sentimentMax}
                      onChange={(e) => handleFilterChange('sentimentMax', e.target.value)}
                      placeholder="Max"
                      className={styles.rangeInput}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.filterGroup}>
                <label htmlFor="sources">Sources:</label>
                <input
                  id="sources"
                  type="text"
                  value={filters.sources}
                  onChange={(e) => handleFilterChange('sources', e.target.value)}
                  placeholder="Enter sources separated by commas"
                  className={styles.input}
                />
              </div>
            </div>
          </div>
        )}

        <div className={styles.filterActions}>
          <button onClick={clearFilters} className={styles.clearButton}>
            Clear All Filters
          </button>
        </div>
      </div>

      <main className={styles.main}>
        {isLoading && (
          <div className={styles.loading}>
            Loading articles...
          </div>
        )}

        {!isLoading && (
          <div className={styles.articlesContainer}>
            <h2>
              {searchTerm ? `Search Results for "${searchTerm}"` : 'Live News Stream (Real-time)'} 
              ({articles?.length || 0})
            </h2>
            {!searchTerm && (
              <p className={styles.realtimeNotice}>
                📡 Articles appear in real-time as they're processed • Updates every minute
              </p>
            )}
            
            {!articles || articles.length === 0 ? (
              <p className={styles.noArticles}>
                {searchTerm 
                  ? `No articles found for "${searchTerm}" with current search criteria`
                  : 'No articles found with current filters.'
                }
              </p>
            ) : (
              <div className={styles.articles}>
                {articles.map((article) => {
                  const sentimentDisplay = getSentimentDisplay(article.sentiment);
                  
                  return (
                    <article key={article._id} className={styles.articleCard}>
                      <div className={styles.articleHeader}>
                        <h3 className={styles.articleTitle}>
                          <a 
                            href={article.link} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className={styles.articleLink}
                          >
                            {article.title}
                          </a>
                        </h3>
                        <div className={styles.articleMeta}>
                          <span className={styles.date}>
                            {formatDate(article.pubDate)}
                          </span>
                          <span 
                            className={styles.sentiment}
                            style={{ color: sentimentDisplay.color }}
                          >
                            {sentimentDisplay.label}
                          </span>
                          {article.searchScore && (
                            <span className={styles.searchScore}>
                              🎯 Score: {article.searchScore.toFixed(1)}
                            </span>
                          )}
                          {article.relevanceScore && (
                            <span className={styles.relevanceScore}>
                              📊 Relevance: {article.relevanceScore.toFixed(1)}
                            </span>
                          )}
                          <span className={styles.processedTime}>
                            📥 {getProcessedTime(article._creationTime)}
                          </span>
                          {isNewArticle(article._creationTime) && (
                            <span className={styles.newArticleIndicator}>
                              🆕 NEW
                            </span>
                          )}
                        </div>
                      </div>

                      <div className={styles.articleContent}>
                        <p className={styles.summary}>{article.summary}</p>
                        
                        <div className={styles.articleDetails}>
                          <div className={styles.sources}>
                            <strong>Sources:</strong> {article.sources.join(', ')}
                          </div>
                          
                          <div className={styles.classifications}>
                            <span className={styles.classification}>
                              📈 {article.market}
                            </span>
                            <span className={styles.classification}>
                              🏭 {article.industry}
                            </span>
                            <span className={styles.classification}>
                              🎯 {article.sector}
                            </span>
                          </div>

                          {/* Enhanced metadata from hard filters */}
                          {(article.category || article.contentType || article.urgency || article.priority || article.articleScore !== undefined) && (
                            <div className={styles.enhancedMetadata}>
                              {article.category && (
                                <span className={styles.metadata}>
                                  📂 {article.category}
                                </span>
                              )}
                              {article.contentType && (
                                <span className={styles.metadata}>
                                  📄 {article.contentType}
                                </span>
                              )}
                              {article.urgency && (
                                <span className={`${styles.metadata} ${styles[article.urgency?.toLowerCase()]}`}>
                                  ⚡ {article.urgency}
                                </span>
                              )}
                              {article.priority && (
                                <span className={`${styles.metadata} ${styles[`priority${article.priority}`]}`}>
                                  🎯 Priority {article.priority}
                                </span>
                              )}
                              {article.articleScore !== undefined && (
                                <span className={styles.metadata}>
                                  📊 Score: {article.articleScore}/100
                                </span>
                              )}
                            </div>
                          )}

                          {article.tags && article.tags.length > 0 && (
                            <div className={styles.tags}>
                              <strong>Tags:</strong>
                              {article.tags.map(tag => (
                                <span key={tag} className={styles.tag}>
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className={styles.footer}>
        <p>News Stream Platform - Real-time Financial News Processing with Convex</p>
        {stats && (
          <div className={styles.statsBar}>
            <span>Total Articles: {stats.totalArticles}</span>
            <span>Today: {stats.todayArticles}</span>
            <span>Avg Sentiment: {stats.avgSentiment?.toFixed(2) || 'N/A'}</span>
          </div>
        )}
      </footer>
    </div>
  );
}