# System Audit Recommendations

## Critical Security Issues
1. **OpenAI API key exposed** in .env file line 2 - MUST relocate to .env.local or remove
2. **CORS policy too permissive** - restrict origins for production (server.js:26)
3. **Rate limiting** could be enhanced with user-based limits

## Package Updates Available
- convex: 1.8.1 → 1.25.4
- express: 4.18.2 → 5.1.0  
- natural: 6.10.0 → 8.1.0
- compression: 1.7.4 → 1.8.1
- concurrently: 8.2.2 → 9.2.0
- dotenv: 16.3.1 → 17.2.1
- express-rate-limit: 7.1.5 → 8.0.1
- helmet: 7.1.0 → 8.1.0
- nodemon: 3.0.2 → 3.1.10

## Performance Optimizations
1. RSS processing interval too aggressive (1 min) - change to 5-15 minutes
2. Add response caching headers to API endpoints
3. Consider dependency cleanup (178MB node_modules)

## Cleanup Tasks
1. Remove empty `nul` file from root directory
2. Move test-*.js files to /tests directory
3. Consider .gitignore improvements

## Commands to Execute
```bash
# Security fixes
mv .env .env.backup
grep -v "OPENAI_API_KEY" .env.backup > .env
echo "OPENAI_API_KEY=your_key_here" >> .env.local

# Package updates
npx npm-check-updates -u
npm install

# Cleanup
rm nul
mkdir tests
mv test-*.js tests/

# Performance fix - change RSS_INTERVAL in server.js from 1*60*1000 to 5*60*1000
```

Last updated: 2025-08-16