import axios, { AxiosInstance } from 'axios';
import { config } from '@/config';
import { DeepSeekRequest, DeepSeekResponse } from '@/types';

export class DeepSeekService {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: config.deepseek.baseUrl,
      headers: {
        'Authorization': `Bearer ${config.deepseek.apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });
  }

  public async generateResponse(messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>): Promise<string> {
    try {
      const request: DeepSeekRequest = {
        model: config.deepseek.model,
        messages,
        temperature: 0.3,
        max_tokens: 1500,
      };

      const response = await this.client.post<DeepSeekResponse>('/chat/completions', request);

      if (response.data.choices && response.data.choices.length > 0) {
        return response.data.choices[0].message.content.trim();
      }

      throw new Error('No response from DeepSeek API');
    } catch (error) {
      console.error('DeepSeek API Error:', error);
      throw new Error(`Failed to get response from DeepSeek: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  public async generateMetaDescription(title: string, content: string, keywords: string[]): Promise<string> {
    const messages = [
      {
        role: 'system' as const,
        content: 'You are an SEO expert. Generate compelling meta descriptions that are 150-160 characters long, include the target keywords naturally, and accurately describe the page content.',
      },
      {
        role: 'user' as const,
        content: `Generate a meta description for a page with:
Title: "${title}"
Target Keywords: ${keywords.join(', ')}
Content Preview: "${content.substring(0, 500)}..."

Requirements:
- 150-160 characters long
- Include primary keywords naturally
- Be compelling and click-worthy
- Accurately represent the page content
- Return only the meta description text, no additional formatting`,
      },
    ];

    return this.generateResponse(messages);
  }

  public async generateImprovedTitle(currentTitle: string, content: string, keywords: string[]): Promise<string> {
    const messages = [
      {
        role: 'system' as const,
        content: 'You are an SEO expert. Generate improved page titles that are 50-60 characters long, include target keywords, and are compelling for both users and search engines.',
      },
      {
        role: 'user' as const,
        content: `Improve this page title:
Current Title: "${currentTitle}"
Target Keywords: ${keywords.join(', ')}
Content Preview: "${content.substring(0, 500)}..."

Requirements:
- 50-60 characters long
- Include primary keywords naturally
- Be compelling and descriptive
- Match the page content
- Return only the improved title text, no additional formatting`,
      },
    ];

    return this.generateResponse(messages);
  }

  public async generateBetterAnchorText(currentText: string, linkUrl: string, context: string): Promise<string> {
    const messages = [
      {
        role: 'system' as const,
        content: 'You are an SEO expert. Generate descriptive anchor text that clearly indicates what users will find when they click the link.',
      },
      {
        role: 'user' as const,
        content: `Improve this anchor text:
Current Text: "${currentText}"
Link URL: "${linkUrl}"
Context: "${context.substring(0, 200)}..."

Requirements:
- Be descriptive and specific
- Indicate what the user will find
- Keep it concise (2-5 words typically)
- Avoid generic terms like "click here" or "read more"
- Return only the improved anchor text, no additional formatting`,
      },
    ];

    return this.generateResponse(messages);
  }

  public async expandThinContent(currentContent: string, keywords: string[], businessDescription: string): Promise<string> {
    const messages = [
      {
        role: 'system' as const,
        content: 'You are an SEO content expert. Expand thin content by adding valuable, relevant information that serves user intent while naturally incorporating target keywords.',
      },
      {
        role: 'user' as const,
        content: `Expand this thin content:
Current Content: "${currentContent}"
Target Keywords: ${keywords.join(', ')}
Business Context: "${businessDescription}"

Requirements:
- Expand to at least 300 words
- Add valuable, relevant information
- Naturally incorporate target keywords
- Maintain the original meaning and tone
- Address user intent and questions
- Return only the expanded content, no additional formatting or headers`,
      },
    ];

    return this.generateResponse(messages);
  }

  public async improveReadability(content: string): Promise<string> {
    const messages = [
      {
        role: 'system' as const,
        content: 'You are a content expert focused on readability. Simplify complex content while maintaining its meaning and value.',
      },
      {
        role: 'user' as const,
        content: `Improve the readability of this content:
"${content}"

Requirements:
- Use shorter sentences (under 20 words)
- Use simpler vocabulary where possible
- Break up long paragraphs
- Maintain the original meaning
- Keep the same length approximately
- Return only the improved content, no additional formatting`,
      },
    ];

    return this.generateResponse(messages);
  }

  public async generateSemanticTopics(keywords: string[], businessDescription: string): Promise<string[]> {
    const messages = [
      {
        role: 'system' as const,
        content: 'You are an SEO expert. Generate semantic topics and related keywords that should be covered to match user intent and improve topical authority.',
      },
      {
        role: 'user' as const,
        content: `Generate semantic topics for:
Target Keywords: ${keywords.join(', ')}
Business Context: "${businessDescription}"

Requirements:
- List 5-10 related topics/subtopics
- Include semantically related keywords
- Focus on user intent
- Consider the business context
- Return as a simple comma-separated list, no formatting`,
      },
    ];

    const response = await this.generateResponse(messages);
    return response.split(',').map(topic => topic.trim()).filter(topic => topic.length > 0);
  }

  public async analyzeContentQuality(content: string, keywords: string[]): Promise<{
    readabilityScore: number;
    keywordDensity: { [key: string]: number };
    suggestions: string[];
  }> {
    const messages = [
      {
        role: 'system' as const,
        content: 'You are an SEO content analyst. Analyze content quality and provide actionable suggestions for improvement.',
      },
      {
        role: 'user' as const,
        content: `Analyze this content:
"${content.substring(0, 1000)}..."
Target Keywords: ${keywords.join(', ')}

Provide analysis in this exact JSON format:
{
  "readabilityScore": <number 1-10>,
  "suggestions": ["suggestion1", "suggestion2", "suggestion3"]
}

Focus on:
- Readability and clarity
- Keyword usage and density
- Content structure
- User value and intent matching`,
      },
    ];

    try {
      const response = await this.generateResponse(messages);
      // Clean the response by removing markdown code block syntax
      const cleanResponse = response.replace(/```json\n|\n```|```/g, '').trim();
      const analysis = JSON.parse(cleanResponse);

      const keywordDensity: { [key: string]: number } = {};
      const contentLower = content.toLowerCase();
      const totalWords = content.split(/\s+/).length;

      keywords.forEach(keyword => {
        const keywordLower = keyword.toLowerCase();
        const occurrences = (contentLower.match(new RegExp(keywordLower, 'g')) || []).length;
        keywordDensity[keyword] = (occurrences / totalWords) * 100;
      });

      return {
        readabilityScore: analysis.readabilityScore || 5,
        keywordDensity,
        suggestions: analysis.suggestions || [],
      };
    } catch (error) {
      console.error('Error analyzing content quality:', error);
      return {
        readabilityScore: 5,
        keywordDensity: {},
        suggestions: ['Unable to analyze content quality due to API error'],
      };
    }
  }
}