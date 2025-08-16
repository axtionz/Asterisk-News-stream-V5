const { SummarizerManager } = require('node-summarizer');
const OpenAI = require('openai');

// Initialize OpenAI client with improved error handling
let openai = null;
let openaiInitialized = false;

async function initializeOpenAIClient() {
    if (openaiInitialized) return openai;
    
    try {
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey || apiKey.trim() === '') {
            console.log('OpenAI API key not found. AI polishing will be disabled.');
            return null;
        }
        
        openai = new OpenAI({
            apiKey: apiKey.trim()
        });
        
        // Test the client with a simple API call
        await openai.models.list();
        console.log('OpenAI client initialized successfully.');
        openaiInitialized = true;
        
        return openai;
    } catch (error) {
        console.warn('OpenAI client initialization failed. AI polishing will be disabled:', error.message);
        openai = null;
        openaiInitialized = false;
        return null;
    }
}

/**
 * Clean and preprocess article text
 * @param {string} text - Raw article text
 * @returns {string} - Cleaned text
 */
function cleanText(text) {
    if (!text || typeof text !== 'string') return '';
    
    // Remove HTML tags
    let cleaned = text.replace(/<[^>]*>/g, ' ');
    
    // Decode HTML entities
    cleaned = cleaned
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&nbsp;/g, ' ')
        .replace(/&ldquo;/g, '"')
        .replace(/&rdquo;/g, '"')
        .replace(/&lsquo;/g, "'")
        .replace(/&rsquo;/g, "'")
        .replace(/&mdash;/g, '—')
        .replace(/&ndash;/g, '–')
        .replace(/&#x27;/g, "'")
        .replace(/&#(\d+);/g, (match, dec) => String.fromCharCode(dec))
        .replace(/&#x([0-9a-f]+);/gi, (match, hex) => String.fromCharCode(parseInt(hex, 16)));
    
    // Enhanced boilerplate pattern removal
    const boilerplatePatterns = [
        // Navigation and subscription patterns
        /Read more at .*/gi,
        /Click here to .*/gi,
        /Subscribe to .*/gi,
        /Sign up for .*/gi,
        /Follow us on .*/gi,
        /Download our app.*/gi,
        /Get our newsletter.*/gi,
        
        // Legal and copyright
        /Copyright \d{4}.*/gi,
        /All rights reserved.*/gi,
        /Terms of service.*/gi,
        /Privacy policy.*/gi,
        /Disclaimer:.*/gi,
        
        // Social media and sharing
        /Share this article.*/gi,
        /Tweet this.*/gi,
        /Like us on Facebook.*/gi,
        /Share on LinkedIn.*/gi,
        
        // Comments and metadata
        /\d+\s*(comments?|shares?|likes?|views?)\s*$/gi,
        /By\s+[A-Z][a-z]+\s+[A-Z][a-z]+$/gi, // Author bylines at end
        /Published\s+\d+.*/gi,
        /Updated\s+\d+.*/gi,
        
        // Advertisements and sponsored content
        /Advertisement/gi,
        /Sponsored content/gi,
        /Paid promotion/gi,
        
        // News agency attributions (keep contextual ones)
        /^\s*\(Reuters\)\s*$/gi,
        /^\s*\(AP\)\s*$/gi,
        /^\s*\(Bloomberg\)\s*$/gi,
        
        // Brackets and metadata
        /\[.*?\]/g,
        /\(Photo:.*/gi,
        /\(Image:.*/gi,
        
        // Contact and source info
        /For more information.*/gi,
        /Contact us at.*/gi,
        /Source:.*/gi
    ];
    
    boilerplatePatterns.forEach(pattern => {
        cleaned = cleaned.replace(pattern, ' ');
    });
    
    // Normalize whitespace
    cleaned = cleaned.replace(/\s+/g, ' ').trim();
    
    // Remove very short fragments (less than 10 characters)
    const sentences = cleaned.split(/[.!?]+/);
    const filteredSentences = sentences.filter(sentence => 
        sentence.trim().length > 10 && 
        !/^\s*\d+\s*$/.test(sentence) // Remove standalone numbers
    );
    
    return filteredSentences.join('. ').trim();
}

/**
 * Generate extractive summary using node-summarizer TextRank algorithm
 * @param {string} text - Cleaned article text
 * @returns {Promise<string>} - Extractive summary
 */
async function generateExtractiveSummary(text) {
    try {
        if (!text || typeof text !== 'string' || text.length < 100) {
            return text || ''; // Return original if too short to summarize
        }
        
        // Initialize summarizer with 5 sentences max
        const summarizer = new SummarizerManager(text, 5);
        
        let summary = null;
        
        // Try TextRank algorithm first (better for news)
        try {
            const summaryResult = await summarizer.getSummaryByRank();
            summary = summaryResult.summary;
        } catch (rankError) {
            console.log('TextRank failed, trying frequency-based approach:', rankError.message);
            
            // Fallback to frequency-based approach
            try {
                const freqResult = summarizer.getSummaryByFrequency();
                summary = freqResult.summary;
            } catch (freqError) {
                console.log('Frequency-based approach also failed:', freqError.message);
                throw new Error('Both summarization methods failed');
            }
        }
        
        // Validate and clean up summary
        if (summary && typeof summary === 'string' && summary.length > 0) {
            // Remove any error messages that might be in the summary
            if (summary.includes('Error:') || summary.includes('not enough')) {
                throw new Error('Invalid summary generated');
            }
            
            // Ensure we don't return truncated sentences - find last complete sentence
            const lastPeriod = summary.lastIndexOf('.');
            const lastExclamation = summary.lastIndexOf('!');
            const lastQuestion = summary.lastIndexOf('?');
            const lastSentenceEnd = Math.max(lastPeriod, lastExclamation, lastQuestion);
            
            if (lastSentenceEnd > 0 && lastSentenceEnd < summary.length - 50) {
                return summary.substring(0, lastSentenceEnd + 1);
            }
            
            return summary;
        }
        
        throw new Error('No valid summary generated');
        
    } catch (error) {
        console.warn('Extractive summarization failed, using intelligent fallback:', error.message);
        
        // Smart fallback: extract first few sentences instead of truncating
        const fallbackSummary = createSmartFallbackSummary(text);
        console.log('Fallback summary generated:', fallbackSummary.substring(0, 100) + '...');
        return fallbackSummary;
    }
}

/**
 * Create a smart fallback summary by extracting key sentences
 * @param {string} text - Original text
 * @returns {string} - Fallback summary
 */
function createSmartFallbackSummary(text) {
    if (!text || typeof text !== 'string') return 'No content available for summarization.';
    
    // Clean the text first to remove HTML entities
    text = cleanText(text);
    
    // Improved sentence boundary detection
    const sentences = improvedSentenceSplit(text);
    const validSentences = sentences
        .map(s => s.trim())
        .filter(s => {
            // More sophisticated filtering
            if (s.length < 15) return false; // Too short
            if (/^\d+\.?$/.test(s)) return false; // Just numbers
            if (/^\s*(ad|advertisement|sponsored)\s*$/i.test(s)) return false; // Ads
            if (/^\s*by\s+[a-z\s]+$/i.test(s) && s.length < 30) return false; // Short bylines
            if (s.split(' ').length < 4) return false; // Too few words
            return true;
        })
        .slice(0, 5); // Take first 5 sentences max
    
    if (validSentences.length === 0) {
        // If no sentences found, try splitting by line breaks
        const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 15);
        if (lines.length > 0) {
            // Take first 2-3 meaningful lines and ensure proper sentence endings
            let summary = '';
            for (let i = 0; i < Math.min(lines.length, 2); i++) {
                let line = lines[i].trim();
                // Ensure line ends with proper punctuation
                if (!line.match(/[.!?]$/)) {
                    line += '.';
                }
                if (summary.length + line.length > 400) break;
                summary += line + ' ';
            }
            return summary.trim() || createFallbackTruncation(text);
        }
        
        return createFallbackTruncation(text);
    }
    
    // Check if this appears to be market/financial content
    const marketInfo = detectMarketContent(text);
    
    // Use market-specific summarization if applicable
    if (marketInfo.isMarketContent && marketInfo.prioritizedSentences.length > 0) {
        let summary = concatenateWithProperSpacing(marketInfo.prioritizedSentences.slice(0, 3));
        if (summary.length > 50) {
            return cleanHtmlEntities(summary);
        }
    }
    
    // Build summary with complete sentences and proper spacing
    let summary = '';
    const selectedSentences = [];
    
    for (let i = 0; i < validSentences.length; i++) {
        const sentence = validSentences[i];
        // Stop if adding this sentence would make it too long
        if (summary.length + sentence.length > 400 && summary.length > 100) {
            break;
        }
        selectedSentences.push(sentence);
        summary = concatenateWithProperSpacing(selectedSentences);
        
        // Stop after 2-3 sentences if we have enough content
        if ((i >= 1 && summary.length > 200) || i >= 2) {
            break;
        }
    }
    
    const result = cleanHtmlEntities(summary);
    return result || createFallbackTruncation(text);
}

/**
 * Create a fallback truncation that respects word boundaries
 * @param {string} text - Original text
 * @returns {string} - Truncated text
 */
function createFallbackTruncation(text) {
    if (text.length <= 300) return text;
    
    // Find a good breaking point (word boundary) before 300 characters
    const truncated = text.substring(0, 280);
    const lastSpace = truncated.lastIndexOf(' ');
    const lastPeriod = truncated.lastIndexOf('.');
    
    // Prefer breaking at a sentence end, then word boundary
    const breakPoint = lastPeriod > 200 ? lastPeriod + 1 : 
                      lastSpace > 200 ? lastSpace : 280;
    
    return cleanHtmlEntities(text.substring(0, breakPoint).trim()) + '...';
}

/**
 * Polish summary using GPT-4o-mini
 * @param {string} extractiveSummary - The extractive summary to polish
 * @returns {Promise<string>} - Polished summary
 */
async function polishWithAI(extractiveSummary) {
    try {
        // Initialize OpenAI client if needed
        const client = await initializeOpenAIClient();
        if (!client) {
            console.log('OpenAI client not available - skipping AI polishing');
            return extractiveSummary;
        }
        const prompt = `You are an expert news summarizer. Create a clear, informative summary that helps readers quickly understand the key information.

CRITICAL REQUIREMENTS:
- Write 2-4 complete sentences ONLY
- Include WHO, WHAT, WHEN, WHERE relevant to the story
- Explain WHY this matters or what the impact is
- Use clear, professional language
- DO NOT repeat the headline
- DO NOT end mid-sentence
- DO NOT use phrases like "according to reports" unless essential
- Decode any HTML entities properly

FORMAT: Write as a flowing paragraph with complete sentences ending in proper punctuation.

FOCUS ON:
1. What actually happened (main event/development)
2. Key people, companies, or organizations involved
3. Important numbers, dates, or scale if relevant
4. Why this is significant or what it means

Text to summarize: ${extractiveSummary}

Summary:`;

        const completion = await client.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [
                {
                    role: "user",
                    content: prompt
                }
            ],
            max_tokens: 200,
            temperature: 0.3
        });

        const aiSummary = completion.choices[0]?.message?.content?.trim() || extractiveSummary;
        
        // Final cleanup pass for any remaining HTML entities
        return cleanHtmlEntities(aiSummary);
        
    } catch (error) {
        console.warn('AI polishing failed, using extractive summary:', error.message);
        return extractiveSummary;
    }
}

/**
 * Improved sentence boundary detection
 * @param {string} text - Text to split into sentences
 * @returns {Array<string>} - Array of sentences
 */
function improvedSentenceSplit(text) {
    if (!text || typeof text !== 'string') return [];
    
    // Enhanced regex for sentence boundaries that handles decimals and abbreviations
    const sentenceRegex = /(?<![A-Z][a-z]\.)\s*(?<!\b(?:Mr|Mrs|Dr|Ms|Prof|Inc|Ltd|Corp|vs|etc|approx)\.)(?<!\d\.\d)(?<=\.|\!|\?)\s+(?=[A-Z])|(?<=\.|\!|\?)\s*$/g;
    
    // Split by sentence boundaries but preserve the sentence endings
    let sentences = text.split(sentenceRegex).filter(s => s && s.trim().length > 0);
    
    // Fallback: if regex didn't work well, use simpler approach
    if (sentences.length <= 1) {
        sentences = text.match(/[^.!?]*[.!?]+/g) || [text];
    }
    
    return sentences.map(s => s.trim()).filter(s => s.length > 0);
}

/**
 * Detect market/financial content and extract relevant entities
 * @param {string} text - Text to analyze
 * @returns {Object} - Market analysis results
 */
function detectMarketContent(text) {
    const marketKeywords = [
        // Financial terms
        'stock', 'shares', 'trading', 'market', 'nasdaq', 'dow', 'sp 500', 's&p',
        'earnings', 'revenue', 'profit', 'loss', 'dividend', 'investor', 'investment',
        'portfolio', 'hedge fund', 'mutual fund', 'etf', 'ipo', 'merger', 'acquisition',
        'sec', 'fed', 'federal reserve', 'interest rate', 'inflation', 'gdp',
        
        // Market indicators
        'bull market', 'bear market', 'volatility', 'volume', 'price target',
        'analyst', 'upgrade', 'downgrade', 'buy rating', 'sell rating',
        
        // Currency and commodities
        'dollar', 'euro', 'bitcoin', 'crypto', 'gold', 'oil', 'commodity'
    ];
    
    const companyPatterns = [
        /\b[A-Z]{2,5}\b/g, // Stock tickers (2-5 capital letters)
        /\b(?:Apple|Microsoft|Google|Amazon|Tesla|Meta|Netflix|Nvidia|Intel|IBM|Oracle)\b/gi,
        /\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:Inc|Corp|LLC|Ltd|Co)\b/g // Company names
    ];
    
    const percentagePattern = /\b\d+(?:\.\d+)?%/g;
    const moneyPattern = /\$\d+(?:,\d+)*(?:\.\d+)?(?:\s*(?:million|billion|trillion|k|M|B|T))?/gi;
    
    const lowerText = text.toLowerCase();
    const keywordCount = marketKeywords.filter(keyword => lowerText.includes(keyword)).length;
    
    const companies = [];
    companyPatterns.forEach(pattern => {
        const matches = text.match(pattern);
        if (matches) companies.push(...matches);
    });
    
    const percentages = text.match(percentagePattern) || [];
    const moneyAmounts = text.match(moneyPattern) || [];
    
    const isMarketContent = keywordCount >= 2 || companies.length >= 1 || 
                           (percentages.length >= 1 && moneyAmounts.length >= 1);
    
    // If market content, prioritize sentences containing market entities
    let prioritizedSentences = [];
    if (isMarketContent) {
        const sentences = improvedSentenceSplit(text);
        const allEntities = [...companies, ...percentages, ...moneyAmounts];
        
        prioritizedSentences = sentences.filter(sentence => {
            return allEntities.some(entity => 
                sentence.toLowerCase().includes(entity.toLowerCase())
            ) || marketKeywords.some(keyword => 
                sentence.toLowerCase().includes(keyword)
            );
        });
    }
    
    return {
        isMarketContent,
        keywordCount,
        entities: {
            companies: [...new Set(companies)],
            percentages: [...new Set(percentages)],
            moneyAmounts: [...new Set(moneyAmounts)]
        },
        prioritizedSentences
    };
}

/**
 * Concatenate sentences with proper spacing and punctuation
 * @param {Array<string>} sentences - Array of sentences
 * @returns {string} - Properly spaced text
 */
function concatenateWithProperSpacing(sentences) {
    if (!sentences || sentences.length === 0) return '';
    
    const cleaned = [];
    
    for (let sentence of sentences) {
        sentence = sentence.trim();
        if (!sentence) continue;
        
        // Ensure proper sentence ending
        if (!sentence.match(/[.!?]$/)) {
            // Don't add period if sentence ends with a colon (likely incomplete)
            if (!sentence.endsWith(':')) {
                sentence += '.';
            }
        }
        
        // Clean up spacing issues
        sentence = sentence.replace(/\s+/g, ' '); // Multiple spaces to single
        sentence = sentence.replace(/\s+([.!?])/g, '$1'); // Remove space before punctuation
        sentence = sentence.replace(/([.!?])\s*([a-z])/g, '$1 $2'); // Ensure space after punctuation
        
        cleaned.push(sentence);
    }
    
    return cleaned.join(' ');
}

/**
 * Clean HTML entities from text
 * @param {string} text - Text with potential HTML entities
 * @returns {string} - Cleaned text
 */
function cleanHtmlEntities(text) {
    if (!text || typeof text !== 'string') return text;
    
    return text
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&#34;/g, '"')
        .replace(/&nbsp;/g, ' ')
        .replace(/&ldquo;/g, '"')
        .replace(/&rdquo;/g, '"')
        .replace(/&lsquo;/g, "'")
        .replace(/&rsquo;/g, "'")
        .replace(/&mdash;/g, '—')
        .replace(/&ndash;/g, '–')
        .replace(/&#x27;/g, "'")
        .replace(/&#(\d+);/g, (match, dec) => String.fromCharCode(dec))
        .replace(/&#x([0-9a-f]+);/gi, (match, hex) => String.fromCharCode(parseInt(hex, 16)));
}

/**
 * Count words in text
 * @param {string} text - Text to count
 * @returns {number} - Word count
 */
function countWords(text) {
    if (!text || typeof text !== 'string') return 0;
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

/**
 * Determine if AI polishing is needed
 * @param {string} summary - Extractive summary
 * @returns {boolean} - True if AI polishing is needed
 */
function needsAIPolishing(summary) {
    if (!summary) return true; // Always polish if no summary
    
    const charCount = summary.length;
    const wordCount = countWords(summary);
    
    // Polish if:
    // - Longer than 350 characters (too verbose)
    // - Fewer than 15 words (too brief) 
    // - Contains HTML entities (needs cleaning)
    // - Appears truncated (ends abruptly without punctuation)
    // - Contains common extraction artifacts
    return charCount > 350 || 
           wordCount < 15 ||
           summary.includes('&#') ||
           summary.includes('&amp;') ||
           summary.includes('&quot;') ||
           !summary.match(/[.!?]$/) ||
           summary.includes('...') ||
           summary.includes('[') ||
           summary.length < 50; // Very short summaries likely need improvement
}

/**
 * Main summarization function - 2-stage pipeline
 * @param {string} articleText - Raw article text
 * @returns {Promise<string>} - Final summary
 */
async function summarizeArticle(articleText) {
    try {
        // Stage 0: Clean and preprocess text
        const cleanedText = cleanText(articleText);
        
        if (!cleanedText || cleanedText.length < 50) {
            return articleText || 'No content available for summarization.';
        }
        
        // Stage 1: Extractive summarization (always runs, costs $0)
        const extractiveSummary = await generateExtractiveSummary(cleanedText);
        
        // Stage 2: Conditional AI polishing (only if needed, costs money)
        if (needsAIPolishing(extractiveSummary)) {
            console.log(`AI polishing triggered - Length: ${extractiveSummary.length} chars, Words: ${countWords(extractiveSummary)}`);
            const polishedSummary = await polishWithAI(extractiveSummary);
            return polishedSummary;
        }
        
        // Return cleaned extractive summary if AI polishing not needed
        return cleanHtmlEntities(extractiveSummary);
        
    } catch (error) {
        console.error('Summarization pipeline failed:', error.message);
        // Fallback to simple truncation if everything fails
        const fallback = articleText.length > 300 ? 
            articleText.substring(0, 297) + '...' : 
            articleText;
        return cleanHtmlEntities(fallback);
    }
}

/**
 * Get summarization statistics (for monitoring)
 * @param {string} originalText - Original article text
 * @param {string} summary - Final summary
 * @returns {object} - Statistics object
 */
function getSummarizationStats(originalText, summary) {
    const originalWords = countWords(originalText);
    const summaryWords = countWords(summary);
    const compressionRatio = originalWords > 0 ? (summaryWords / originalWords) : 0;
    
    return {
        originalLength: originalText.length,
        summaryLength: summary.length,
        originalWords,
        summaryWords,
        compressionRatio: Math.round(compressionRatio * 100) / 100,
        reductionPercentage: Math.round((1 - compressionRatio) * 100)
    };
}

module.exports = { summarizeArticle, getSummarizationStats };