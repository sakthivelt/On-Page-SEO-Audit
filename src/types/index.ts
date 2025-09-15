export interface SEOIssue {
  pageUrl: string;
  issueType: 'structural' | 'content' | 'hybrid';
  description: string;
  severity: 'High' | 'Medium' | 'Low';
  suggestion?: string;
  aiSuggestion?: string;
  problemContent?: string; // Actual HTML content that caused the issue
}

export interface PageAnalysis {
  url: string;
  title?: string;
  metaDescription?: string;
  h1Tags: string[];
  h2Tags: string[];
  h3Tags?: string[];
  h1TagsHtml?: string[];  // H1 tags with HTML
  h2TagsHtml?: string[];  // H2 tags with HTML  
  h3TagsHtml?: string[];  // H3 tags with HTML
  content: string;
  rawHtmlContent?: string; // Raw HTML content with tags
  htmlSize: number;
  textToHtmlRatio: number;
  images: ImageInfo[];
  links: LinkInfo[];
  wordCount: number;
  readabilityScore?: number;
}

export interface ImageInfo {
  src: string;
  alt?: string;
  hasAltText: boolean;
}

export interface LinkInfo {
  href: string;
  text: string;
  isInternal: boolean;
  isWorking?: boolean;
}

export interface SEOAuditReport {
  websiteUrl: string;
  analyzedPages: PageAnalysis[];
  issues: SEOIssue[];
  summary: {
    totalPages: number;
    totalIssues: number;
    highSeverityIssues: number;
    mediumSeverityIssues: number;
    lowSeverityIssues: number;
    structuralIssuesPercentage: number;
    contentIssuesPercentage: number;
  };
  recommendations: string[];
  generatedAt: Date;
}

export interface CrawlConfig {
  maxPages?: number;
  respectRobotsTxt?: boolean;
  userAgent?: string;
  delay?: number;
  timeout?: number;
}

export interface DeepSeekRequest {
  model: string;
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
  temperature?: number;
  max_tokens?: number;
}

export interface DeepSeekResponse {
  choices: Array<{
    message: {
      role: string;
      content: string;
    };
  }>;
}