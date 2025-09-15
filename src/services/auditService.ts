import { WebsiteCrawler } from './crawler';
import { SEOAnalyzer } from './seoAnalyzer';
import { ContentEnhancer } from './contentEnhancer';
import { SEOAuditReport, PageAnalysis, SEOIssue, CrawlConfig } from '@/types';
import { prisma } from '@/config/database';

export class AuditService {
  private seoAnalyzer: SEOAnalyzer;
  private contentEnhancer: ContentEnhancer;
  public prisma = prisma;

  constructor() {
    this.seoAnalyzer = new SEOAnalyzer();
    this.contentEnhancer = new ContentEnhancer();
  }

  public async createAudit(
    websiteUrl: string,
    targetKeywords: string[],
    businessDescription?: string,
    targetLocation?: string,
    crawlConfig?: CrawlConfig
  ): Promise<string> {
    try {
      const websiteId = await this.getOrCreateWebsite(websiteUrl);

      const audit = await prisma.audit.create({
        data: {
          websiteId,
          targetKeywords,
          businessDescription,
          targetLocation,
          status: 'pending',
        },
      });

      const crawlSession = await prisma.crawlSession.create({
        data: {
          websiteUrl,
          status: 'pending',
        },
      });

      await this.runAudit(audit.id, websiteId, crawlSession.id, websiteUrl, targetKeywords, businessDescription || '');

      return audit.id;
    } catch (error) {
      console.error('Error creating audit:', error);
      throw new Error(`Failed to create audit: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async getOrCreateWebsite(url: string): Promise<string> {
    const domain = new URL(url).hostname;

    const existingWebsite = await prisma.website.findUnique({
      where: { url }
    });

    if (existingWebsite) {
      return existingWebsite.id;
    }

    const website = await prisma.website.create({
      data: {
        url,
        domain,
      },
    });

    return website.id;
  }

  private async runAudit(
    auditId: string,
    websiteId: string,
    crawlSessionId: string,
    websiteUrl: string,
    targetKeywords: string[],
    businessDescription: string
  ): Promise<void> {
    try {
      await prisma.audit.update({
        where: { id: auditId },
        data: {
          status: 'running',
          startedAt: new Date(),
        },
      });

      await prisma.crawlSession.update({
        where: { id: crawlSessionId },
        data: {
          status: 'running',
          startedAt: new Date(),
        },
      });

      const crawler = new WebsiteCrawler(websiteId, crawlSessionId, websiteUrl);
      const crawledPages = await crawler.crawl();

      console.log(`Crawled ${crawledPages.length} pages`);

      // Collect all issues and page updates in memory
      const allIssues: SEOIssue[] = [];
      const pageUpdates: { url: string; readabilityScore: number }[] = [];

      // First, get all page IDs in a single query
      const pageRecords = await Promise.all(
        crawledPages.map(page => 
          prisma.page.findUnique({
            where: { url: page.url },
            select: { id: true, url: true }
          })
        )
      );

      // Create a map of URLs to page IDs
      const pageIdMap = new Map(
        pageRecords.map(page => [page?.url, page?.id])
      );

      // Process pages in parallel with a reasonable concurrency limit
      const batchSize = 3; // Process 3 pages at a time
      for (let i = 0; i < crawledPages.length; i += batchSize) {
        const batch = crawledPages.slice(i, i + batchSize);
        const batchResults = await Promise.all(
          batch.map(async (pageAnalysis) => {
            console.log(`Analyzing page: ${pageAnalysis.url}`);
            const pageId = pageIdMap.get(pageAnalysis.url);
            if (!pageId) {
              console.error(`No page ID found for URL: ${pageAnalysis.url}`);
              return null;
            }

            const [structuralIssues, contentIssues] = await Promise.all([
              this.seoAnalyzer.analyzePage(auditId, pageAnalysis),
              this.contentEnhancer.enhancePageContent(auditId, pageAnalysis, targetKeywords, businessDescription),
            ]);

            return {
              url: pageAnalysis.url,
              pageId,
              issues: [...structuralIssues, ...contentIssues].map(issue => ({
                ...issue,
                pageId
              })),
              readabilityScore: pageAnalysis.readabilityScore
            };
          })
        );

        // Collect results from batch
        batchResults.forEach(result => {
          if (result) {
            allIssues.push(...result.issues);
            if (result.readabilityScore !== undefined) {
              pageUpdates.push({
                url: result.url,
                readabilityScore: result.readabilityScore
              });
            }
          }
        });
      }

      const hybridFixes = await this.generateHybridFixes(auditId, allIssues, targetKeywords, businessDescription);
      allIssues.push(...hybridFixes);

      // Batch update pages with readability scores
      if (pageUpdates.length > 0) {
        await Promise.all(
          pageUpdates.map(update =>
            prisma.page.update({
              where: { url: update.url },
              data: { 
                readabilityScore: update.readabilityScore,
                updatedAt: new Date()
              }
            })
          )
        );
      }

      // Batch insert all issues
      if (allIssues.length > 0) {
        // Find page IDs for each issue
        const issuesWithPageIds = allIssues.map(issue => {
          const pageId = pageIdMap.get(issue.pageUrl);
          if (!pageId) {
            console.warn(`No page ID found for URL: ${issue.pageUrl}`);
            return null;
          }
          return {
            description: issue.description,
            severity: issue.severity,
            issueType: issue.issueType,
            suggestion: issue.suggestion,
            aiSuggestion: issue.aiSuggestion,
            problemContent: issue.problemContent,
            pageId: pageId,
            auditId,
            createdAt: new Date(),
            updatedAt: new Date(),
            fixed: false
          };
        }).filter((issue): issue is NonNullable<typeof issue> => issue !== null);

        // Split into chunks to avoid "too many parameters" error
        const chunkSize = 100;
        for (let i = 0; i < issuesWithPageIds.length; i += chunkSize) {
          const chunk = issuesWithPageIds.slice(i, i + chunkSize);
          await prisma.issue.createMany({
            data: chunk
          });
        }
      }

      await this.updateAuditSummary(auditId, crawledPages, allIssues);

      await prisma.audit.update({
        where: { id: auditId },
        data: {
          status: 'completed',
          completedAt: new Date(),
        },
      });

      console.log(`Audit completed with ${allIssues.length} issues found`);

    } catch (error) {
      console.error('Error running audit:', error);

      await Promise.all([
        prisma.audit.update({
          where: { id: auditId },
          data: { status: 'failed' },
        }),
        prisma.crawlSession.update({
          where: { id: crawlSessionId },
          data: { status: 'failed' },
        }),
      ]);

      throw error;
    }
  }

  private async generateHybridFixes(
    auditId: string,
    allIssues: SEOIssue[],
    targetKeywords: string[],
    businessDescription: string
  ): Promise<SEOIssue[]> {
    const hybridIssues: SEOIssue[] = [];

    const issuesByPage = this.groupIssuesByPage(allIssues);

    for (const [pageUrl, pageIssues] of Object.entries(issuesByPage)) {
      const structuralIssues = pageIssues.filter(issue => issue.issueType === 'structural');
      const contentIssues = pageIssues.filter(issue => issue.issueType === 'content');

      if (structuralIssues.length > 0 && contentIssues.length > 0) {
        const combinedFix = await this.generateCombinedFix(
          pageUrl,
          structuralIssues,
          contentIssues,
          targetKeywords,
          businessDescription
        );

        if (combinedFix) {
          hybridIssues.push(combinedFix);
        }
      }

      const missingElementFixes = await this.generateMissingElementFixes(
        pageUrl,
        structuralIssues,
        targetKeywords,
        businessDescription
      );

      hybridIssues.push(...missingElementFixes);
    }

    return hybridIssues;
  }

  private groupIssuesByPage(issues: SEOIssue[]): { [pageUrl: string]: SEOIssue[] } {
    return issues.reduce((acc, issue) => {
      if (!acc[issue.pageUrl]) {
        acc[issue.pageUrl] = [];
      }
      acc[issue.pageUrl].push(issue);
      return acc;
    }, {} as { [pageUrl: string]: SEOIssue[] });
  }

  private async generateCombinedFix(
    pageUrl: string,
    structuralIssues: SEOIssue[],
    contentIssues: SEOIssue[],
    targetKeywords: string[],
    businessDescription: string
  ): Promise<SEOIssue | null> {
    try {
      const hasTitle = structuralIssues.some(issue => issue.description.includes('title'));
      const hasMeta = structuralIssues.some(issue => issue.description.includes('meta'));
      const hasContent = contentIssues.some(issue => issue.description.includes('content'));

      if (hasTitle && hasMeta && hasContent) {
        return {
          pageUrl,
          issueType: 'hybrid',
          description: 'Page requires comprehensive SEO optimization',
          severity: 'High',
          suggestion: 'This page needs both structural improvements and content enhancement',
          aiSuggestion: `Priority fixes: 1) Optimize title and meta description with target keywords (${targetKeywords.slice(0, 3).join(', ')}), 2) Improve content quality and depth, 3) Ensure proper heading structure. Consider the business context: ${businessDescription}`,
        };
      }

      return null;
    } catch (error) {
      console.error('Error generating combined fix:', error);
      return null;
    }
  }

  private async generateMissingElementFixes(
    pageUrl: string,
    structuralIssues: SEOIssue[],
    targetKeywords: string[],
    businessDescription: string
  ): Promise<SEOIssue[]> {
    const fixes: SEOIssue[] = [];

    const missingTitle = structuralIssues.some(issue => issue.description.includes('Missing <title>'));
    const missingMeta = structuralIssues.some(issue => issue.description.includes('Missing meta description'));

    if (missingTitle || missingMeta) {
      try {
        const page = await prisma.page.findUnique({
          where: { url: pageUrl },
        });

        if (page) {
          if (missingTitle) {
            const suggestedTitle = await this.contentEnhancer['deepseekService'].generateImprovedTitle(
              '',
              page.content || '',
              targetKeywords
            );

            fixes.push({
              pageUrl,
              issueType: 'hybrid',
              description: 'Missing title tag - AI suggestion available',
              severity: 'High',
              suggestion: 'Add a descriptive title tag that includes target keywords',
              aiSuggestion: `Suggested title: "${suggestedTitle}"`,
            });
          }

          if (missingMeta) {
            const suggestedMeta = await this.contentEnhancer['deepseekService'].generateMetaDescription(
              page.title || '',
              page.content || '',
              targetKeywords
            );

            fixes.push({
              pageUrl,
              issueType: 'hybrid',
              description: 'Missing meta description - AI suggestion available',
              severity: 'High',
              suggestion: 'Add a compelling meta description that summarizes the page content',
              aiSuggestion: `Suggested meta description: "${suggestedMeta}"`,
            });
          }
        }
      } catch (error) {
        console.error('Error generating missing element fixes:', error);
      }
    }

    return fixes;
  }

  private async updateAuditSummary(auditId: string, pages: PageAnalysis[], issues: SEOIssue[]): Promise<void> {
    const highSeverityIssues = issues.filter(issue => issue.severity === 'High').length;
    const mediumSeverityIssues = issues.filter(issue => issue.severity === 'Medium').length;
    const lowSeverityIssues = issues.filter(issue => issue.severity === 'Low').length;

    const structuralIssues = issues.filter(issue => issue.issueType === 'structural').length;
    const contentIssues = issues.filter(issue => issue.issueType === 'content').length;

    const structuralIssuesPercentage = issues.length > 0 ? (structuralIssues / issues.length) * 100 : 0;
    const contentIssuesPercentage = issues.length > 0 ? (contentIssues / issues.length) * 100 : 0;

    const recommendations = this.generateRecommendations(issues, pages);

    await prisma.audit.update({
      where: { id: auditId },
      data: {
        totalPages: pages.length,
        totalIssues: issues.length,
        highSeverityIssues,
        mediumSeverityIssues,
        lowSeverityIssues,
        structuralIssuesPercentage,
        contentIssuesPercentage,
        recommendations,
      },
    });
  }

  private generateRecommendations(issues: SEOIssue[], pages: PageAnalysis[]): string[] {
    const recommendations: string[] = [];

    const highSeverityCount = issues.filter(issue => issue.severity === 'High').length;
    const titleIssues = issues.filter(issue => issue.description.includes('title')).length;
    const metaIssues = issues.filter(issue => issue.description.includes('meta')).length;
    const contentIssues = issues.filter(issue => issue.description.includes('content')).length;
    const imageIssues = issues.filter(issue => issue.description.includes('alt')).length;

    if (highSeverityCount > 0) {
      recommendations.push(`Priority: Address ${highSeverityCount} high-severity issues first`);
    }

    if (titleIssues > pages.length * 0.5) {
      recommendations.push('Focus on optimizing page titles across the website');
    }

    if (metaIssues > pages.length * 0.5) {
      recommendations.push('Implement meta descriptions for better SERP performance');
    }

    if (contentIssues > 0) {
      recommendations.push('Enhance content quality and depth for better user engagement');
    }

    if (imageIssues > 0) {
      recommendations.push('Add alt text to images for accessibility and SEO');
    }

    if (recommendations.length === 0) {
      recommendations.push('Website shows good SEO health - focus on content optimization and link building');
    }

    return recommendations;
  }

  public async getAuditReport(auditId: string): Promise<SEOAuditReport | null> {
    try {
      // Ensure auditId is properly sanitized and formatted
      if (!auditId || typeof auditId !== 'string') {
        throw new Error('Invalid audit ID');
      }

      const audit = await prisma.audit.findUnique({
        where: {
          id: auditId.trim() // Ensure no whitespace
        },
        include: {
          website: true,
          issues: {
            include: {
              page: {
                select: {
                  id: true,
                  url: true,
                  title: true,
                  metaDescription: true,
                  h1Tags: true,
                  h2Tags: true,
                  h3Tags: true,
                  content: true,
                  htmlSize: true,
                  textToHtmlRatio: true,
                  wordCount: true,
                  readabilityScore: true,
                  statusCode: true,
                  lastCrawled: true
                }
              }
            }
          }
        },
      });

      if (!audit) {
        return null;
      }

      const pages = await prisma.page.findMany({
        where: { websiteId: audit.websiteId },
        include: {
          images: true,
          links: true,
        },
      });

      const pageAnalyses: PageAnalysis[] = pages.map(page => ({
        url: page.url,
        title: page.title || undefined,
        metaDescription: page.metaDescription || undefined,
        h1Tags: page.h1Tags,
        h2Tags: page.h2Tags,
        h3Tags: page.h3Tags || [],
        h1TagsHtml: page.h1TagsHtml || [],
        h2TagsHtml: page.h2TagsHtml || [],
        h3TagsHtml: page.h3TagsHtml || [],
        content: page.content || '',
        rawHtmlContent: page.rawHtmlContent || undefined,
        htmlSize: page.htmlSize || 0,
        textToHtmlRatio: page.textToHtmlRatio || 0,
        wordCount: page.wordCount || 0,
        readabilityScore: page.readabilityScore || undefined,
        images: page.images.map(img => ({
          src: img.src,
          alt: img.alt || undefined,
          hasAltText: img.hasAltText,
        })),
        links: page.links.map(link => ({
          href: link.href,
          text: link.text,
          isInternal: link.isInternal,
          isWorking: link.isWorking || undefined,
        })),
      }));

      const issues: SEOIssue[] = audit.issues.map(issue => ({
        pageUrl: issue.page.url,
        issueType: issue.issueType as 'structural' | 'content' | 'hybrid',
        description: issue.description,
        severity: issue.severity as 'High' | 'Medium' | 'Low',
        suggestion: issue.suggestion || undefined,
        aiSuggestion: issue.aiSuggestion || undefined,
        problemContent: issue.problemContent || undefined,
      }));

      return {
        websiteUrl: audit.website.url,
        analyzedPages: pageAnalyses,
        issues,
        summary: {
          totalPages: audit.totalPages,
          totalIssues: audit.totalIssues,
          highSeverityIssues: audit.highSeverityIssues,
          mediumSeverityIssues: audit.mediumSeverityIssues,
          lowSeverityIssues: audit.lowSeverityIssues,
          structuralIssuesPercentage: audit.structuralIssuesPercentage,
          contentIssuesPercentage: audit.contentIssuesPercentage,
        },
        recommendations: audit.recommendations,
        generatedAt: audit.createdAt,
      };
    } catch (error) {
      console.error('Error getting audit report:', error);
      throw new Error(`Failed to get audit report: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  public async getAuditStatus(auditId: string): Promise<{ status: string; progress?: number } | null> {
    try {
      const audit = await prisma.audit.findUnique({
        where: { id: auditId },
        select: {
          status: true,
          totalPages: true,
        },
      });

      if (!audit) {
        return null;
      }

      let progress = undefined;
      if (audit.status === 'running' && audit.totalPages > 0) {
        const completedPages = await prisma.page.count({
          where: {
            website: {
              audits: {
                some: { id: auditId },
              },
            },
          },
        });
        progress = Math.round((completedPages / audit.totalPages) * 100);
      }

      return {
        status: audit.status,
        progress,
      };
    } catch (error) {
      console.error('Error getting audit status:', error);
      return null;
    }
  }
}