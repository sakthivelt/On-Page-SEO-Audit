import { config } from '@/config';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test_user:test_password@localhost:5433/test_seo_auditor';
process.env.DEEPSEEK_API_KEY = 'test-api-key';

beforeAll(async () => {
  console.log('Setting up test environment');
});

afterAll(async () => {
  console.log('Cleaning up test environment');
});

beforeEach(() => {
  jest.clearAllMocks();
});

export const mockDeepSeekResponse = {
  choices: [
    {
      message: {
        role: 'assistant',
        content: 'Mock AI response',
      },
    },
  ],
};