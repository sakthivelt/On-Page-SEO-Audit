import { DeepSeekService } from './deepseekService';
import { PageAnalysis, SEOIssue } from '@/types';
import { prisma } from '@/config/database';

export class ContentEnhancer {
  private deepseekService: DeepSeekService;

  constructor() {
    this.deepseekService = new DeepSeekService();
  }

  public async enhanceContent(
    pageAnalysis: PageAnalysis,
    keywords: string[],
    businessDescription: string
  ): Promise<SEOIssue[]> {
    const issues: SEOIssue[] = [];

    await Promise.all([
      this.enhanceTitle(pageAnalysis, keywords, issues),
      this.enhanceMetaDescription(pageAnalysis, keywords, issues),
      this.enhanceAnchorTexts(pageAnalysis, issues),
      this.enhanceThinContent(pageAnalysis, keywords, businessDescription, issues),
      this.analyzeReadability(pageAnalysis, issues),
    ]);

    return issues;
  }

  private async enhanceTitle(
    pageAnalysis: PageAnalysis,
    keywords: string[],
    issues: SEOIssue[]
  ): Promise<void> {
    const { title, content, url } = pageAnalysis;

    if (!title || title.length < 30 || title.length > 60) {
      try {
        const improvedTitle = await this.deepseekService.generateImprovedTitle(
          title || '',
          content,
          keywords
        );

        issues.push({
          pageUrl: url,
          issueType: 'hybrid',
          description: title ? 'Title needs optimization' : 'Missing title tag',
          severity: 'High',
          suggestion: 'Optimize title for SEO and user engagement',
          aiSuggestion: `Suggested title: "${improvedTitle}"`,
        });
      } catch (error) {
        console.error('Error generating improved title:', error);
      }
    }
  }

  private async enhanceMetaDescription(
    pageAnalysis: PageAnalysis,
    keywords: string[],
    issues: SEOIssue[]
  ): Promise<void> {
    const { metaDescription, content, url } = pageAnalysis;

    if (!metaDescription || metaDescription.length < 120 || metaDescription.length > 160) {
      try {
        const improvedDescription = await this.deepseekService.generateMetaDescription(
          pageAnalysis.title || '',
          content,
          keywords
        );

        issues.push({
          pageUrl: url,
          issueType: 'hybrid',
          description: metaDescription ? 'Meta description needs optimization' : 'Missing meta description',
          severity: 'High',
          suggestion: 'Optimize meta description for better SERP performance',
          aiSuggestion: `Suggested meta description: "${improvedDescription}"`,
        });
      } catch (error) {
        console.error('Error generating meta description:', error);
      }
    }
  }

  private async enhanceAnchorTexts(pageAnalysis: PageAnalysis, issues: SEOIssue[]): Promise<void> {
    const nonDescriptiveLinks = pageAnalysis.links.filter(link => {
      const text = link.text.toLowerCase().trim();
      return ['click here', 'here', 'more', 'read more', 'link', 'this'].includes(text) || text.length < 3;
    });

    if (nonDescriptiveLinks.length > 0) {
      const improvementPromises = nonDescriptiveLinks.slice(0, 3).map(async (link) => {
        try {
          const betterAnchorText = await this.deepseekService.generateBetterAnchorText(
            link.text,
            link.href,
            pageAnalysis.content
          );

          return `"${link.text}" → "${betterAnchorText}"`;
        } catch (error) {
          console.error('Error generating better anchor text:', error);
          return null;
        }
      });

      const improvements = (await Promise.all(improvementPromises)).filter(Boolean);

      if (improvements.length > 0) {
        issues.push({
          pageUrl: pageAnalysis.url,
          issueType: 'hybrid',
          description: `${nonDescriptiveLinks.length} non-descriptive anchor texts found`,
          severity: 'Medium',
          suggestion: 'Use descriptive anchor text that clearly indicates link destination',
          aiSuggestion: `Suggested improvements: ${improvements.join(', ')}`,
        });
      }
    }
  }

  private async enhanceThinContent(
    pageAnalysis: PageAnalysis,
    keywords: string[],
    businessDescription: string,
    issues: SEOIssue[]
  ): Promise<void> {
    if (pageAnalysis.wordCount < 300) {
      try {
        const expandedContent = await this.deepseekService.expandThinContent(
          pageAnalysis.content,
          keywords,
          businessDescription
        );

        const semanticTopics = await this.deepseekService.generateSemanticTopics(
          keywords,
          businessDescription
        );

        issues.push({
          pageUrl: pageAnalysis.url,
          issueType: 'hybrid',
          description: `Thin content (${pageAnalysis.wordCount} words)`,
          severity: 'High',
          suggestion: 'Expand content to provide more value to users',
          aiSuggestion: `Expanded content: "${expandedContent.substring(0, 500)}..." | Related topics to cover: ${semanticTopics.slice(0, 5).join(', ')}`,
        });
      } catch (error) {
        console.error('Error expanding thin content:', error);
      }
    }
  }

  private async analyzeReadability(pageAnalysis: PageAnalysis, issues: SEOIssue[]): Promise<void> {
    try {
      const contentQuality = await this.deepseekService.analyzeContentQuality(
        pageAnalysis.content,
        []
      );

      if (contentQuality.readabilityScore < 6) {
        const improvedContent = await this.deepseekService.improveReadability(
          pageAnalysis.content.substring(0, 1000)
        );

        issues.push({
          pageUrl: pageAnalysis.url,
          issueType: 'hybrid',
          description: `Low readability score (${contentQuality.readabilityScore}/10)`,
          severity: 'Medium',
          suggestion: 'Improve content readability for better user experience',
          aiSuggestion: `Readability improvements: ${contentQuality.suggestions.join('; ')} | Sample improved content: "${improvedContent.substring(0, 300)}..."`,
        });
      }

      await this.updatePageReadabilityScore(pageAnalysis.url, contentQuality.readabilityScore);

    } catch (error) {
      console.error('Error analyzing readability:', error);
    }
  }

  private async updatePageReadabilityScore(url: string, score: number): Promise<void> {
    try {
      await prisma.page.update({
        where: { url },
        data: { readabilityScore: score },
      });
    } catch (error) {
      console.error('Error updating readability score:', error);
    }
  }

  public async enhancePageContent(
    auditId: string,
    pageAnalysis: PageAnalysis,
    keywords: string[],
    businessDescription: string
  ): Promise<SEOIssue[]> {
    const contentIssues = await this.enhanceContent(pageAnalysis, keywords, businessDescription);

    const page = await prisma.page.findUnique({
      where: { url: pageAnalysis.url }
    });

    if (page && contentIssues.length > 0) {
      await prisma.issue.createMany({
        data: contentIssues.map(issue => ({
          auditId,
          pageId: page.id,
          issueType: issue.issueType,
          description: issue.description,
          severity: issue.severity,
          suggestion: issue.suggestion,
          aiSuggestion: issue.aiSuggestion,
          ...(issue.problemContent && { problemContent: issue.problemContent }),
        })),
      });
    }

    return contentIssues;
  }

  public async generateKeywordStrategy(
    keywords: string[],
    businessDescription: string,
    pageContents: string[]
  ): Promise<{
    primaryKeywords: string[];
    secondaryKeywords: string[];
    semanticKeywords: string[];
    contentGaps: string[];
  }> {
    try {
      const allContent = pageContents.join(' ').toLowerCase();

      const semanticTopicsPromises = keywords.map(keyword =>
        this.deepseekService.generateSemanticTopics([keyword], businessDescription)
      );

      const semanticTopicsResults = await Promise.all(semanticTopicsPromises);
      const semanticKeywords = [...new Set(semanticTopicsResults.flat())];

      const primaryKeywords = keywords.filter(keyword =>
        allContent.includes(keyword.toLowerCase())
      );

      const secondaryKeywords = keywords.filter(keyword =>
        !primaryKeywords.includes(keyword)
      );

      const contentGaps = semanticKeywords.filter(keyword =>
        !allContent.includes(keyword.toLowerCase())
      );

      return {
        primaryKeywords,
        secondaryKeywords,
        semanticKeywords,
        contentGaps: contentGaps.slice(0, 10),
      };
    } catch (error) {
      console.error('Error generating keyword strategy:', error);
      return {
        primaryKeywords: keywords,
        secondaryKeywords: [],
        semanticKeywords: [],
        contentGaps: [],
      };
    }
  }
}