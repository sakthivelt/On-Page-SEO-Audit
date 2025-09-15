import { SEOAnalyzer } from '@/services/seoAnalyzer';
import { PageAnalysis } from '@/types';

describe('SEOAnalyzer', () => {
  let seoAnalyzer: SEOAnalyzer;

  beforeEach(() => {
    seoAnalyzer = new SEOAnalyzer();
  });

  describe('analyzeStructuralIssues', () => {
    it('should detect missing title', async () => {
      const pageAnalysis: PageAnalysis = {
        url: 'https://example.com',
        title: '',
        metaDescription: 'Valid meta description',
        h1Tags: ['Main heading'],
        h2Tags: ['Sub heading'],
        content: 'Some content',
        htmlSize: 5000,
        textToHtmlRatio: 0.2,
        images: [],
        links: [],
        wordCount: 100,
      };

      const issues = await seoAnalyzer.analyzeStructuralIssues(pageAnalysis);

      expect(issues).toHaveLength(1);
      expect(issues[0].description).toBe('Missing <title> tag');
      expect(issues[0].severity).toBe('High');
    });

    it('should detect title too short', async () => {
      const pageAnalysis: PageAnalysis = {
        url: 'https://example.com',
        title: 'Short',
        metaDescription: 'Valid meta description that meets requirements',
        h1Tags: ['Main heading'],
        h2Tags: ['Sub heading'],
        content: 'Some content',
        htmlSize: 5000,
        textToHtmlRatio: 0.2,
        images: [],
        links: [],
        wordCount: 100,
      };

      const issues = await seoAnalyzer.analyzeStructuralIssues(pageAnalysis);

      expect(issues).toHaveLength(1);
      expect(issues[0].description).toBe('Title too short');
      expect(issues[0].severity).toBe('Medium');
    });

    it('should detect missing H1 tag', async () => {
      const pageAnalysis: PageAnalysis = {
        url: 'https://example.com',
        title: 'Valid title that meets length requirements',
        metaDescription: 'Valid meta description that meets requirements',
        h1Tags: [],
        h2Tags: ['Sub heading'],
        content: 'Some content',
        htmlSize: 5000,
        textToHtmlRatio: 0.2,
        images: [],
        links: [],
        wordCount: 100,
      };

      const issues = await seoAnalyzer.analyzeStructuralIssues(pageAnalysis);

      expect(issues).toHaveLength(1);
      expect(issues[0].description).toBe('Missing <h1> tag');
      expect(issues[0].severity).toBe('High');
    });

    it('should detect images without alt text', async () => {
      const pageAnalysis: PageAnalysis = {
        url: 'https://example.com',
        title: 'Valid title that meets length requirements',
        metaDescription: 'Valid meta description that meets requirements',
        h1Tags: ['Main heading'],
        h2Tags: ['Sub heading'],
        content: 'Some content',
        htmlSize: 5000,
        textToHtmlRatio: 0.2,
        images: [
          { src: 'image1.jpg', hasAltText: false },
          { src: 'image2.jpg', hasAltText: true, alt: 'Alt text' },
          { src: 'image3.jpg', hasAltText: false },
        ],
        links: [],
        wordCount: 100,
      };

      const issues = await seoAnalyzer.analyzeStructuralIssues(pageAnalysis);

      expect(issues).toHaveLength(1);
      expect(issues[0].description).toBe('2 images without alt text');
      expect(issues[0].severity).toBe('High');
    });

    it('should detect thin content', async () => {
      const pageAnalysis: PageAnalysis = {
        url: 'https://example.com',
        title: 'Valid title that meets length requirements',
        metaDescription: 'Valid meta description that meets requirements',
        h1Tags: ['Main heading'],
        h2Tags: ['Sub heading'],
        content: 'Very short content',
        htmlSize: 5000,
        textToHtmlRatio: 0.2,
        images: [],
        links: [],
        wordCount: 50,
      };

      const issues = await seoAnalyzer.analyzeStructuralIssues(pageAnalysis);

      expect(issues).toHaveLength(1);
      expect(issues[0].description).toBe('Thin content (50 words)');
      expect(issues[0].severity).toBe('High');
    });
  });

  describe('analyzeLinks', () => {
    it('should detect non-descriptive anchor texts', async () => {
      const pageAnalysis: PageAnalysis = {
        url: 'https://example.com',
        title: 'Valid title',
        metaDescription: 'Valid meta description',
        h1Tags: ['Main heading'],
        h2Tags: ['Sub heading'],
        content: 'Some content',
        htmlSize: 5000,
        textToHtmlRatio: 0.2,
        images: [],
        links: [
          { href: 'https://example.com/page1', text: 'click here', isInternal: true },
          { href: 'https://example.com/page2', text: 'Descriptive link text', isInternal: true },
          { href: 'https://example.com/page3', text: 'here', isInternal: true },
        ],
        wordCount: 300,
      };

      const issues = await seoAnalyzer.analyzeLinks(pageAnalysis);

      expect(issues).toHaveLength(1);
      expect(issues[0].description).toBe('2 non-descriptive anchor texts found');
      expect(issues[0].severity).toBe('Medium');
    });

    it('should detect HTTP links', async () => {
      const pageAnalysis: PageAnalysis = {
        url: 'https://example.com',
        title: 'Valid title',
        metaDescription: 'Valid meta description',
        h1Tags: ['Main heading'],
        h2Tags: ['Sub heading'],
        content: 'Some content',
        htmlSize: 5000,
        textToHtmlRatio: 0.2,
        images: [],
        links: [
          { href: 'http://external.com/page1', text: 'External HTTP link', isInternal: false },
          { href: 'https://external.com/page2', text: 'External HTTPS link', isInternal: false },
        ],
        wordCount: 300,
      };

      const issues = await seoAnalyzer.analyzeLinks(pageAnalysis);

      expect(issues).toHaveLength(1);
      expect(issues[0].description).toBe('1 outgoing HTTP links found');
      expect(issues[0].severity).toBe('Low');
    });
  });
});