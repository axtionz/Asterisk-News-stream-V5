#!/usr/bin/env node

// Setup script for initializing Convex deployment
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🚀 Setting up Convex for News Stream Platform...\n');

try {
  // Check if Convex CLI is installed
  console.log('📦 Checking Convex CLI installation...');
  try {
    execSync('npx convex --version', { stdio: 'ignore' });
    console.log('✅ Convex CLI is available\n');
  } catch (error) {
    console.log('⚠️ Convex CLI not found, installing...');
    execSync('npm install -g convex', { stdio: 'inherit' });
    console.log('✅ Convex CLI installed\n');
  }

  // Initialize Convex if not already done
  if (!fs.existsSync('.convex')) {
    console.log('🔧 Initializing Convex project...');
    execSync('npx convex dev --once', { stdio: 'inherit' });
    console.log('✅ Convex project initialized\n');
  } else {
    console.log('✅ Convex project already initialized\n');
  }

  // Read the generated .env.local file for CONVEX_URL
  const envPath = '.env.local';
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    const convexUrlMatch = envContent.match(/CONVEX_URL=(.+)/);
    
    if (convexUrlMatch) {
      const convexUrl = convexUrlMatch[1];
      console.log(`🔗 Convex URL found: ${convexUrl}`);
      
      // Update main .env file
      const mainEnvContent = fs.readFileSync('.env', 'utf8');
      const updatedEnv = mainEnvContent.replace(
        'CONVEX_URL=https://your-deployment.convex.cloud',
        `CONVEX_URL=${convexUrl}`
      );
      fs.writeFileSync('.env', updatedEnv);
      
      // Update frontend .env.local
      const frontendEnvContent = fs.readFileSync('frontend/.env.local', 'utf8');
      const updatedFrontendEnv = frontendEnvContent.replace(
        'NEXT_PUBLIC_CONVEX_URL=https://your-deployment.convex.cloud',
        `NEXT_PUBLIC_CONVEX_URL=${convexUrl}`
      );
      fs.writeFileSync('frontend/.env.local', updatedFrontendEnv);
      
      console.log('✅ Environment files updated with Convex URL\n');
    }
  }

  console.log('🎉 Convex setup complete!');
  console.log('\nNext steps:');
  console.log('1. Run "npm install" to install dependencies');
  console.log('2. Run "npm run dev" to start the development server');
  console.log('3. Run "cd frontend && npm install && npm run dev" for the frontend');
  console.log('4. Your RSS feeds will be processed automatically every 5 minutes');
  console.log('\nAPI will be available at: http://localhost:3001/api/news');
  console.log('Frontend will be available at: http://localhost:3000');

} catch (error) {
  console.error('❌ Setup failed:', error.message);
  console.log('\nManual setup instructions:');
  console.log('1. Run "npx convex dev" to set up Convex');
  console.log('2. Update CONVEX_URL in .env and frontend/.env.local');
  console.log('3. Install dependencies with "npm install"');
  process.exit(1);
}