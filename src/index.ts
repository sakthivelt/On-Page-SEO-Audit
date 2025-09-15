import { config, validateConfig } from '@/config';
import { startServer } from '@/app';
import { disconnectDatabase } from '@/config/database';

validateConfig();

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  await disconnectDatabase();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  await disconnectDatabase();
  process.exit(0);
});

console.log('🔧 Starting SEO Auditor Application...');
console.log(`📋 Configuration loaded for ${config.nodeEnv} environment`);

startServer().catch((error) => {
  console.error('Failed to start application:', error);
  process.exit(1);
});