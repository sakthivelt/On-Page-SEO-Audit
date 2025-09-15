import { PageAnalysis, SEOIssue } from '@/types';
import { prisma } from '@/config/database';

export class SEOAnalyzer {

  public async analyzeStructuralIssues(pageAnalysis: PageAnalysis): Promise<SEOIssue[]> {
    const issues: SEOIssue[] = [];

    this.checkTitle(pageAnalysis, issues);
    this.checkMetaDescription(pageAnalysis, issues);
    this.checkHeadingTags(pageAnalysis, issues);
    this.checkImages(pageAnalysis, issues);
    this.checkPageSize(pageAnalysis, issues);
    this.checkTextToHtmlRatio(pageAnalysis, issues);
    this.checkContentLength(pageAnalysis, issues);

    return issues;
  }

  private checkTitle(pageAnalysis: PageAnalysis, issues: SEOIssue[]): void {
    const { title, url, rawHtmlContent } = pageAnalysis;

    // Extract title tag from HTML content
    const titleMatch = rawHtmlContent?.match(/<title[^>]*>(.*?)<\/title>/i);
    const titleHtml = titleMatch ? titleMatch[0] : '<title>No title tag found</title>';

    if (!title || title.trim().length === 0) {
      issues.push({
        pageUrl: url,
        issueType: 'structural',
        description: 'Missing <title> tag',
        severity: 'High',
        suggestion: 'Add a descriptive title tag (50-60 characters recommended)',
        problemContent: titleHtml,
      });
    } else if (title.length < 30) {
      issues.push({
        pageUrl: url,
        issueType: 'structural',
        description: 'Title too short',
        severity: 'Medium',
        suggestion: 'Extend title to 30-60 characters for better SEO impact',
        problemContent: titleHtml,
      });
    } else if (title.length > 60) {
      issues.push({
        pageUrl: url,
        issueType: 'structural',
        description: 'Title too long',
        severity: 'Medium',
        suggestion: 'Shorten title to under 60 characters to prevent truncation in search results',
        problemContent: titleHtml,
      });
    }
  }

  private checkMetaDescription(pageAnalysis: PageAnalysis, issues: SEOIssue[]): void {
    const { metaDescription, url, rawHtmlContent } = pageAnalysis;

    // Extract meta description tag from HTML content
    const metaMatch = rawHtmlContent?.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i);
    const metaHtml = metaMatch ? metaMatch[0] : '<meta name="description" content="No meta description found">';

    if (!metaDescription || metaDescription.trim().length === 0) {
      issues.push({
        pageUrl: url,
        issueType: 'structural',
        description: 'Missing meta description',
        severity: 'High',
        suggestion: 'Add a compelling meta description (150-160 characters recommended)',
        problemContent: metaHtml,
      });
    } else if (metaDescription.length < 120) {
      issues.push({
        pageUrl: url,
        issueType: 'structural',
        description: 'Meta description too short',
        severity: 'Medium',
        suggestion: 'Extend meta description to 120-160 characters for better SERP visibility',
        problemContent: metaHtml,
      });
    } else if (metaDescription.length > 160) {
      issues.push({
        pageUrl: url,
        issueType: 'structural',
        description: 'Meta description too long',
        severity: 'Medium',
        suggestion: 'Shorten meta description to under 160 characters to prevent truncation',
        problemContent: metaHtml,
      });
    }
  }

  private checkHeadingTags(pageAnalysis: PageAnalysis, issues: SEOIssue[]): void {
    const { h1Tags, h2Tags, url, h1TagsHtml, h2TagsHtml } = pageAnalysis;

    if (h1Tags.length === 0) {
      issues.push({
        pageUrl: url,
        issueType: 'structural',
        description: 'Missing <h1> tag',
        severity: 'High',
        suggestion: 'Add a single, descriptive H1 tag that clearly describes the page content',
        problemContent: 'No H1 tags found on this page',
      });
    } else if (h1Tags.length > 1) {
      // Show all H1 tags found
      const allH1s = h1TagsHtml?.join('\n') || h1Tags.join(', ');
      issues.push({
        pageUrl: url,
        issueType: 'structural',
        description: 'Multiple <h1> tags found',
        severity: 'Medium',
        suggestion: 'Use only one H1 tag per page. Convert additional H1s to H2 or H3 tags',
        problemContent: allH1s,
      });
    }

    if (h2Tags.length === 0 && pageAnalysis.wordCount > 300) {
      issues.push({
        pageUrl: url,
        issueType: 'structural',
        description: 'No <h2> tags found on content-heavy page',
        severity: 'Low',
        suggestion: 'Add H2 tags to structure your content and improve readability',
        problemContent: 'No H2 tags found on this content-heavy page',
      });
    }
  }

  private checkImages(pageAnalysis: PageAnalysis, issues: SEOIssue[]): void {
    const imagesWithoutAlt = pageAnalysis.images.filter(img => !img.hasAltText);

    if (imagesWithoutAlt.length > 0) {
      // Generate HTML for all images without alt text
      const problemImages = imagesWithoutAlt.map(img => {
        if (img.alt && img.alt.trim() !== '') {
          return `<img src="${img.src}" alt="${img.alt}">`;
        } else {
          return `<img src="${img.src}">`;
        }
      }).join('\n');

      issues.push({
        pageUrl: pageAnalysis.url,
        issueType: 'structural',
        description: `${imagesWithoutAlt.length} images without alt text`,
        severity: 'High',
        suggestion: 'Add descriptive alt text to all images for accessibility and SEO',
        problemContent: problemImages,
      });
    }
  }

  private checkPageSize(pageAnalysis: PageAnalysis, issues: SEOIssue[]): void {
    const { htmlSize, url } = pageAnalysis;
    const sizeInKB = htmlSize / 1024;

    if (sizeInKB > 500) {
      issues.push({
        pageUrl: url,
        issueType: 'structural',
        description: `Large HTML size (${sizeInKB.toFixed(1)}KB)`,
        severity: 'Medium',
        suggestion: 'Optimize HTML size by minifying code, removing unnecessary elements, or compressing resources',
      });
    }
  }

  private checkTextToHtmlRatio(pageAnalysis: PageAnalysis, issues: SEOIssue[]): void {
    const { textToHtmlRatio, url } = pageAnalysis;
    const ratioPercentage = textToHtmlRatio * 100;

    if (ratioPercentage < 15) {
      issues.push({
        pageUrl: url,
        issueType: 'structural',
        description: `Low text-to-HTML ratio (${ratioPercentage.toFixed(1)}%)`,
        severity: 'Medium',
        suggestion: 'Increase text content or reduce HTML markup. Aim for 15-25% text-to-HTML ratio',
      });
    }
  }

  private checkContentLength(pageAnalysis: PageAnalysis, issues: SEOIssue[]): void {
    const { wordCount, url } = pageAnalysis;

    if (wordCount < 300) {
      issues.push({
        pageUrl: url,
        issueType: 'content',
        description: `Thin content (${wordCount} words)`,
        severity: 'High',
        suggestion: 'Expand content to at least 300 words. Add valuable information that addresses user intent',
      });
    }
  }

  public async analyzeLinks(pageAnalysis: PageAnalysis): Promise<SEOIssue[]> {
    const issues: SEOIssue[] = [];

    const nonDescriptiveLinks = pageAnalysis.links.filter(link => {
      const text = link.text.toLowerCase().trim();
      return ['click here', 'here', 'more', 'read more', 'link', 'this'].includes(text) || text.length < 3;
    });

    if (nonDescriptiveLinks.length > 0) {
      issues.push({
        pageUrl: pageAnalysis.url,
        issueType: 'content',
        description: `${nonDescriptiveLinks.length} non-descriptive anchor texts found`,
        severity: 'Medium',
        suggestion: 'Use descriptive anchor text that clearly indicates the link destination',
      });
    }

    const httpLinks = pageAnalysis.links.filter(link =>
      link.href.startsWith('http://') && !link.isInternal
    );

    if (httpLinks.length > 0) {
      issues.push({
        pageUrl: pageAnalysis.url,
        issueType: 'structural',
        description: `${httpLinks.length} outgoing HTTP links found`,
        severity: 'Low',
        suggestion: 'Update HTTP links to HTTPS for better security and SEO',
      });
    }

    return issues;
  }

  public async saveIssues(auditId: string, pageId: string, issues: SEOIssue[]): Promise<void> {
    if (issues.length > 0) {
      await prisma.issue.createMany({
        data: issues.map(issue => ({
          auditId,
          pageId,
          issueType: issue.issueType,
          description: issue.description,
          severity: issue.severity,
          suggestion: issue.suggestion,
          aiSuggestion: issue.aiSuggestion,
          ...(issue.problemContent && { problemContent: issue.problemContent }),
        })),
      });
    }
  }

  public async analyzePage(auditId: string, pageAnalysis: PageAnalysis): Promise<SEOIssue[]> {
    const structuralIssues = await this.analyzeStructuralIssues(pageAnalysis);
    const linkIssues = await this.analyzeLinks(pageAnalysis);

    const allIssues = [...structuralIssues, ...linkIssues];

    const page = await prisma.page.findUnique({
      where: { url: pageAnalysis.url }
    });

    if (page) {
      await this.saveIssues(auditId, page.id, allIssues);
    }

    return allIssues;
  }
}