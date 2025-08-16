const { summarizeArticle, getSummarizationStats } = require('./intelligentSummarizer');
require('dotenv').config();

// Test article samples
const testArticles = [
    {
        title: "Short article test",
        content: "This is a very short article with minimal content to test the system."
    },
    {
        title: "Medium length article",
        content: "Stock markets rallied today as investors showed renewed confidence in technology stocks. The NASDAQ composite gained 2.3% while the S&P 500 rose 1.8%. Major tech companies like Apple, Microsoft, and Google led the gains after reporting better-than-expected quarterly earnings. Analysts believe this positive momentum could continue into the next quarter, driven by strong consumer demand and improved supply chain conditions. However, some economists warn that inflation concerns and potential interest rate hikes by the Federal Reserve could dampen future growth prospects."
    },
    {
        title: "Long article test",
        content: `<div class="article-content">
        <p>The Federal Reserve announced today that it will maintain its current interest rate policy, keeping the federal funds rate between 5.25% and 5.50%. This decision comes after months of speculation about potential rate cuts as inflation continues to moderate.</p>
        
        <p>According to Fed Chair Jerome Powell, the central bank wants to see more consistent evidence that inflation is moving sustainably toward the 2% target before making any adjustments to monetary policy. "We are encouraged by recent data showing cooling price pressures, but we need to be cautious and patient," Powell said during the press conference following the Federal Open Market Committee meeting.</p>
        
        <p>The latest Consumer Price Index data showed annual inflation at 3.2%, down from a peak of over 9% in 2022 but still above the Fed's target. Core inflation, which excludes volatile food and energy prices, remained at 3.8%.</p>
        
        <p>Markets initially declined following the announcement, with the Dow Jones falling 150 points in after-hours trading. Bond yields also moved higher as investors adjusted their expectations for future rate cuts.</p>
        
        <p>Several committee members indicated they remain divided on the path forward, with some advocating for rate cuts to support economic growth while others prefer to maintain the current restrictive stance to ensure inflation continues declining.</p>
        
        <p>The Fed will next meet in six weeks to reassess economic conditions and monetary policy. Economists expect the central bank to closely monitor employment data, consumer spending patterns, and global economic developments before making its next move.</p>
        
        <p>Advertisement: Click here to subscribe to our newsletter</p>
        </div>`
    }
];

async function runTests() {
    console.log('🧪 Testing Intelligent Summarization System\n');
    
    for (let i = 0; i < testArticles.length; i++) {
        const article = testArticles[i];
        console.log(`\n--- Test ${i + 1}: ${article.title} ---`);
        console.log(`Original length: ${article.content.length} characters`);
        
        try {
            const startTime = Date.now();
            const summary = await summarizeArticle(article.content);
            const duration = Date.now() - startTime;
            
            const stats = getSummarizationStats(article.content, summary);
            
            console.log(`\n📝 Summary (${duration}ms):`);
            console.log(summary);
            console.log(`\n📊 Stats:`);
            console.log(`- Original: ${stats.originalWords} words, ${stats.originalLength} chars`);
            console.log(`- Summary: ${stats.summaryWords} words, ${stats.summaryLength} chars`);
            console.log(`- Compression: ${stats.compressionRatio} (${stats.reductionPercentage}% reduction)`);
            
        } catch (error) {
            console.error(`❌ Error summarizing article ${i + 1}:`, error.message);
        }
        
        console.log('\n' + '='.repeat(60));
    }
    
    console.log('\n✅ Summarization tests completed!');
}

// Run tests if this file is executed directly
if (require.main === module) {
    runTests().catch(console.error);
}

module.exports = { runTests };