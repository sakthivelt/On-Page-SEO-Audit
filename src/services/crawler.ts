import { PlaywrightCrawler, RequestQueue } from 'crawlee';
import { Page } from 'playwright';
import { config } from '@/config';
import { PageAnalysis, ImageInfo, LinkInfo } from '@/types';
import { prisma } from '@/config/database';
import * as cheerio from 'cheerio';

export class WebsiteCrawler {
  private crawler!: PlaywrightCrawler;
  private requestQueue!: RequestQueue;
  private websiteId: string;
  private crawlSessionId: string;
  private baseUrl: string;
  private crawledPages: PageAnalysis[] = [];

  constructor(websiteId: string, crawlSessionId: string, baseUrl: string) {
    this.websiteId = websiteId;
    this.crawlSessionId = crawlSessionId;
    this.baseUrl = baseUrl;
    this.setupCrawler();
  }

  private async setupCrawler(): Promise<void> {
    this.requestQueue = await RequestQueue.open();

    this.crawler = new PlaywrightCrawler({
      requestQueue: this.requestQueue,
      maxConcurrency: config.crawling.maxConcurrentRequests,
      requestHandlerTimeoutSecs: config.crawling.crawlTimeoutMs / 1000,
      maxRequestsPerMinute: 60 / (config.crawling.requestDelayMs / 1000),

      requestHandler: async ({ request, page, enqueueLinks, log }) => {
        await this.handleRequest(request, page, enqueueLinks, log);
      },

      failedRequestHandler: ({ request, log }) => {
        log.error(`Request ${request.url} failed too many times`);
      },
    });
  }

  private async handleRequest(request: any, page: Page, enqueueLinks: any, log: any): Promise<void> {
    try {
      log.info(`Processing ${request.url}`);

      await page.waitForLoadState('networkidle', { timeout: 10000 });

      const content = await page.content();
      const $ = cheerio.load(content);

      const pageAnalysis = await this.analyzePage(request.url, content, $, page);
      this.crawledPages.push(pageAnalysis);

      await this.savePageToDatabase(pageAnalysis);

      await this.updateCrawlSession();

      if (this.isInternalLink(request.url) && this.crawledPages.length < config.crawling.maxPages) {
        await enqueueLinks({
          selector: 'a[href]',
          baseUrl: request.url,
          exclude: [/\.(jpg|jpeg|png|gif|svg|pdf|doc|docx|zip|exe)$/i],
        });
      }

    } catch (error) {
      log.error(`Error processing ${request.url}:`, error);
    }
  }

  private async analyzePage(url: string, content: string, $: cheerio.CheerioAPI, page: Page): Promise<PageAnalysis> {
    const title = $('title').text().trim();
    const metaDescription = $('meta[name="description"]').attr('content')?.trim();

    // Extract text content of heading tags
    const h1Tags = $('h1').map((_, el) => $(el).text().trim()).get();
    const h2Tags = $('h2').map((_, el) => $(el).text().trim()).get();
    const h3Tags = $('h3').map((_, el) => $(el).text().trim()).get();

    // Extract HTML content of heading tags with complete HTML structure
    const h1TagsHtml = $('h1').map((_, el) => $.html(el)).get();
    const h2TagsHtml = $('h2').map((_, el) => $.html(el)).get();
    const h3TagsHtml = $('h3').map((_, el) => $.html(el)).get();

    const textContent = $('body').text().replace(/\s+/g, ' ').trim();
    
    // Extract raw HTML content of the body (preserving HTML structure)
    const rawHtmlContent = $('body').html() || '';
    
    const htmlSize = Buffer.byteLength(content, 'utf8');
    const textToHtmlRatio = textContent.length / htmlSize;
    const wordCount = textContent.split(/\s+/).filter(word => word.length > 0).length;

    const images = this.extractImages($);
    const links = await this.extractLinks($, url);

    return {
      url,
      title,
      metaDescription,
      h1Tags,
      h2Tags,
      h3Tags,
      h1TagsHtml,
      h2TagsHtml,
      h3TagsHtml,
      content: textContent,
      rawHtmlContent,
      htmlSize,
      textToHtmlRatio,
      images,
      links,
      wordCount,
    };
  }

  private extractImages($: cheerio.CheerioAPI): ImageInfo[] {
    const images: ImageInfo[] = [];

    $('img').each((_, element) => {
      const $img = $(element);
      const src = $img.attr('src') || '';
      const alt = $img.attr('alt');

      images.push({
        src,
        alt,
        hasAltText: !!alt && alt.trim().length > 0,
      });
    });

    return images;
  }

  private async extractLinks($: cheerio.CheerioAPI, baseUrl: string): Promise<LinkInfo[]> {
    const links: LinkInfo[] = [];

    $('a[href]').each((_, element) => {
      const $link = $(element);
      const href = $link.attr('href') || '';
      const text = $link.text().trim();

      if (href && !href.startsWith('#')) {
        const absoluteUrl = new URL(href, baseUrl).href;

        links.push({
          href: absoluteUrl,
          text,
          isInternal: this.isInternalLink(absoluteUrl),
        });
      }
    });

    return links;
  }

  private isInternalLink(url: string): boolean {
    try {
      const urlObj = new URL(url);
      const baseUrlObj = new URL(this.baseUrl);
      return urlObj.hostname === baseUrlObj.hostname;
    } catch {
      return false;
    }
  }

  private async savePageToDatabase(pageAnalysis: PageAnalysis): Promise<void> {
    try {
      const page = await prisma.page.upsert({
        where: { url: pageAnalysis.url },
        update: {
          title: pageAnalysis.title,
          metaDescription: pageAnalysis.metaDescription,
          h1Tags: pageAnalysis.h1Tags,
          h2Tags: pageAnalysis.h2Tags,
          h3Tags: pageAnalysis.h3Tags || [],
          h1TagsHtml: pageAnalysis.h1TagsHtml || [],
          h2TagsHtml: pageAnalysis.h2TagsHtml || [],
          h3TagsHtml: pageAnalysis.h3TagsHtml || [],
          content: pageAnalysis.content,
          rawHtmlContent: pageAnalysis.rawHtmlContent,
          htmlSize: pageAnalysis.htmlSize,
          textToHtmlRatio: pageAnalysis.textToHtmlRatio,
          wordCount: pageAnalysis.wordCount,
          lastCrawled: new Date(),
        },
        create: {
          url: pageAnalysis.url,
          title: pageAnalysis.title,
          metaDescription: pageAnalysis.metaDescription,
          h1Tags: pageAnalysis.h1Tags,
          h2Tags: pageAnalysis.h2Tags,
          h3Tags: pageAnalysis.h3Tags || [],
          h1TagsHtml: pageAnalysis.h1TagsHtml || [],
          h2TagsHtml: pageAnalysis.h2TagsHtml || [],
          h3TagsHtml: pageAnalysis.h3TagsHtml || [],
          content: pageAnalysis.content,
          rawHtmlContent: pageAnalysis.rawHtmlContent,
          htmlSize: pageAnalysis.htmlSize,
          textToHtmlRatio: pageAnalysis.textToHtmlRatio,
          wordCount: pageAnalysis.wordCount,
          lastCrawled: new Date(),
          websiteId: this.websiteId,
        },
      });

      await Promise.all([
        this.saveImages(page.id, pageAnalysis.images),
        this.saveLinks(page.id, pageAnalysis.links),
      ]);

    } catch (error) {
      console.error('Error saving page to database:', error);
    }
  }

  private async saveImages(pageId: string, images: ImageInfo[]): Promise<void> {
    await prisma.image.deleteMany({ where: { pageId } });

    if (images.length > 0) {
      await prisma.image.createMany({
        data: images.map(img => ({
          pageId,
          src: img.src,
          alt: img.alt,
          hasAltText: img.hasAltText,
        })),
      });
    }
  }

  private async saveLinks(pageId: string, links: LinkInfo[]): Promise<void> {
    await prisma.link.deleteMany({ where: { pageId } });

    if (links.length > 0) {
      await prisma.link.createMany({
        data: links.map(link => ({
          pageId,
          href: link.href,
          text: link.text,
          isInternal: link.isInternal,
        })),
      });
    }
  }

  private async updateCrawlSession(): Promise<void> {
    await prisma.crawlSession.update({
      where: { id: this.crawlSessionId },
      data: {
        pagesCrawled: this.crawledPages.length,
      },
    });
  }

  public async crawl(): Promise<PageAnalysis[]> {
    try {
      await this.setupCrawler(); // Ensure crawler is set up
      await this.requestQueue.addRequest({ url: this.baseUrl });
      await this.crawler.run();

      await prisma.crawlSession.update({
        where: { id: this.crawlSessionId },
        data: {
          status: 'completed',
          completedAt: new Date(),
        },
      });

      return this.crawledPages;
    } catch (error) {
      await prisma.crawlSession.update({
        where: { id: this.crawlSessionId },
        data: {
          status: 'failed',
          errors: [error instanceof Error ? error.message : String(error)],
        },
      });
      throw error;
    }
  }
}