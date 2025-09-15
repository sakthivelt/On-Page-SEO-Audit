import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3000'),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',

  deepseek: {
    apiKey: process.env.DEEPSEEK_API_KEY || '',
    baseUrl: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    model: 'deepseek-chat',
  },

  crawling: {
    maxConcurrentRequests: parseInt(process.env.MAX_CONCURRENT_REQUESTS || '5'),
    requestDelayMs: parseInt(process.env.REQUEST_DELAY_MS || '1000'),
    crawlTimeoutMs: parseInt(process.env.CRAWL_TIMEOUT_MS || '30000'),
    userAgent: 'SEO-Auditor-Bot/1.0',
    respectRobotsTxt: true,
    maxPages: 50,
  },
};

export function validateConfig(): void {
  const required = [
    'DATABASE_URL',
    'DEEPSEEK_API_KEY',
  ];

  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0) {
    console.error(`❌ Missing required environment variables: ${missing.join(', ')}`);
    console.error('Please check your .env file');
    process.exit(1);
  }
}