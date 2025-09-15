# SEO Auditor API Documentation

## Overview

The SEO Auditor API provides comprehensive website analysis combining automated structural checks with AI-powered content enhancement suggestions. The API crawls websites, analyzes SEO issues, and generates detailed reports with actionable recommendations.

## Base URL

```
http://localhost:3000/api
```

## Authentication

Currently, no authentication is required. Rate limiting is implemented to prevent abuse.

## Rate Limits

- **General API**: 60 requests per minute per IP
- **Audit Creation**: 5 audits per 15 minutes per IP

## API Endpoints

### Health Check

**GET** `/health`

Check if the API is running.

**Response:**
```json
{
  "success": true,
  "message": "SEO Auditor API is running",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "version": "1.0.0"
}
```

### Create Audit

**POST** `/audits`

Start a new SEO audit for a website.

**Request Body:**
```json
{
  "websiteUrl": "https://example.com",
  "targetKeywords": ["seo", "optimization", "website"],
  "businessDescription": "Digital marketing agency specializing in SEO",
  "targetLocation": "United States",
  "crawlConfig": {
    "maxPages": 50,
    "respectRobotsTxt": true,
    "userAgent": "SEO-Auditor-Bot/1.0",
    "delay": 1000,
    "timeout": 30000
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "auditId": "clp123abc456def789",
    "message": "Audit started successfully"
  }
}
```

### Get Audit Status

**GET** `/audits/{auditId}/status`

Check the status of a running audit.

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "running",
    "progress": 75
  }
}
```

**Possible Status Values:**
- `pending` - Audit queued but not started
- `running` - Audit in progress
- `completed` - Audit finished successfully
- `failed` - Audit failed due to an error

### Get Audit Report

**GET** `/audits/{auditId}/report?format={format}`

Retrieve the audit report in the specified format.

**Query Parameters:**
- `format` (optional): `json` (default), `markdown`, `html`, or `excel`

**JSON Response:**
```json
{
  "success": true,
  "data": {
    "websiteUrl": "https://example.com",
    "analyzedPages": [...],
    "issues": [...],
    "summary": {
      "totalPages": 25,
      "totalIssues": 47,
      "highSeverityIssues": 12,
      "mediumSeverityIssues": 20,
      "lowSeverityIssues": 15,
      "structuralIssuesPercentage": 60.5,
      "contentIssuesPercentage": 39.5
    },
    "recommendations": [
      "Priority: Address 12 high-severity issues first",
      "Focus on optimizing page titles across the website"
    ],
    "generatedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

**Excel Response:**
When `format=excel`, the endpoint returns a comprehensive Excel workbook (.xlsx) with multiple sheets:

1. **Summary** - Overview of audit results and key metrics
2. **All Issues** - Complete list of all identified issues with categories
3. **High Priority Issues** - Filtered view of critical issues requiring immediate attention
4. **Pages Analysis** - Detailed analysis of each crawled page including H1, H2, H3 counts
5. **H1 Tags** - All H1 tags with both text and HTML content
6. **H2 Tags** - All H2 tags with both text and HTML content
7. **H3 Tags** - All H3 tags with both text and HTML content
8. **Raw HTML Content** - Complete HTML content with character counts
9. **Meta Descriptions** - Meta description analysis with character counts and status
10. **Recommendations** - AI-powered recommendations categorized by type
11. **Images Analysis** - Image optimization analysis with alt text status
12. **Links Analysis** - Internal and external link analysis

The Excel file is automatically downloaded with a filename format: `seo-audit-{domain}-{auditId}.xlsx`

**Enhanced JSON Data Structure:**
The JSON response now includes additional HTML content fields for detailed analysis:

**Page Analysis Fields:**
- `h3Tags`: Array of H3 tag text content
- `h1TagsHtml`, `h2TagsHtml`, `h3TagsHtml`: Complete HTML markup for heading tags
- `rawHtmlContent`: Full HTML content of the page body with all tags preserved

**Issue Analysis Fields:**
- `problemContent`: The actual HTML content that caused the SEO issue

Example enhanced page data:
```json
{
  "url": "https://example.com",
  "title": "Homepage",
  "h1Tags": ["Welcome to Example.com"],
  "h1TagsHtml": ["<h1 class=\"main-title\">Welcome to Example.com</h1>"],
  "h2Tags": ["About Us", "Our Services"],
  "h2TagsHtml": ["<h2>About Us</h2>", "<h2>Our Services</h2>"],
  "h3Tags": ["Our History", "Contact Info"],
  "h3TagsHtml": ["<h3>Our History</h3>", "<h3>Contact Info</h3>"],
  "rawHtmlContent": "<div class=\"container\"><h1 class=\"main-title\">Welcome...</h1></div>",
  "content": "Welcome to our website...",
  "wordCount": 150
}
```

Example enhanced issue data:
```json
{
  "pageUrl": "https://example.com",
  "issueType": "structural",
  "description": "Multiple <h1> tags found",
  "severity": "Medium", 
  "suggestion": "Use only one H1 tag per page. Convert additional H1s to H2 or H3 tags",
  "problemContent": "<h1 class=\"main-title\">Welcome to Example.com</h1>\n<h1 class=\"subtitle\">Subtitle Here</h1>"
}
```

### Download Report

**POST** `/audits/{auditId}/download?format={format}`

Generate and save a report file for download.

**Response:**
```json
{
  "success": true,
  "data": {
    "filePath": "./reports/seo-audit-example.com-2024-01-15T10-30-00.json",
    "downloadUrl": "/api/reports/download/seo-audit-example.com-2024-01-15T10-30-00.json"
  }
}
```

### List Audits

**GET** `/audits?page={page}&limit={limit}`

Get a paginated list of all audits.

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Results per page (default: 10, max: 50)

**Response:**
```json
{
  "success": true,
  "data": {
    "audits": [
      {
        "id": "clp123abc456def789",
        "websiteUrl": "https://example.com",
        "domain": "example.com",
        "status": "completed",
        "targetKeywords": ["seo", "optimization"],
        "totalPages": 25,
        "totalIssues": 47,
        "highSeverityIssues": 12,
        "createdAt": "2024-01-15T10:00:00.000Z",
        "completedAt": "2024-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 25,
      "totalPages": 3
    }
  }
}
```

### Delete Audit

**DELETE** `/audits/{auditId}`

Delete an audit and all its associated data.

**Response:**
```json
{
  "success": true,
  "message": "Audit deleted successfully"
}
```

## Data Models

### SEO Issue

```json
{
  "pageUrl": "https://example.com/page",
  "issueType": "structural",
  "description": "Missing <title> tag",
  "severity": "High",
  "suggestion": "Add a descriptive title tag (50-60 characters recommended)",
  "aiSuggestion": "Suggested title: 'Professional SEO Services | Example Company'"
}
```

**Issue Types:**
- `structural` - Technical/HTML structure issues
- `content` - Content quality and optimization issues
- `hybrid` - Issues combining logic-detected problems with AI suggestions

**Severity Levels:**
- `High` - Critical issues affecting SEO performance
- `Medium` - Important issues with moderate impact
- `Low` - Minor optimizations and best practices

### Page Analysis

```json
{
  "url": "https://example.com/page",
  "title": "Page Title",
  "metaDescription": "Page meta description",
  "h1Tags": ["Main Heading"],
  "h2Tags": ["Sub Heading 1", "Sub Heading 2"],
  "content": "Full page text content...",
  "htmlSize": 45670,
  "textToHtmlRatio": 0.23,
  "wordCount": 750,
  "readabilityScore": 7.2,
  "images": [
    {
      "src": "image.jpg",
      "alt": "Image description",
      "hasAltText": true
    }
  ],
  "links": [
    {
      "href": "https://example.com/other-page",
      "text": "Link text",
      "isInternal": true,
      "isWorking": true
    }
  ]
}
```

## Error Responses

All error responses follow this format:

```json
{
  "success": false,
  "error": "Error message",
  "details": ["Additional error details if available"]
}
```

**Common HTTP Status Codes:**
- `400` - Bad Request (validation errors)
- `404` - Not Found (audit or resource not found)
- `429` - Too Many Requests (rate limit exceeded)
- `500` - Internal Server Error

## Usage Examples

### cURL Examples

**Create an audit:**
```bash
curl -X POST http://localhost:3000/api/audits \
  -H "Content-Type: application/json" \
  -d '{
    "websiteUrl": "https://example.com",
    "targetKeywords": ["seo", "optimization"],
    "businessDescription": "Digital marketing agency"
  }'
```

**Check audit status:**
```bash
curl http://localhost:3000/api/audits/clp123abc456def789/status
```

**Get HTML report:**
```bash
curl "http://localhost:3000/api/audits/clp123abc456def789/report?format=html"
```

### JavaScript/Node.js Example

```javascript
const axios = require('axios');

async function runSEOAudit() {
  try {
    // Create audit
    const auditResponse = await axios.post('http://localhost:3000/api/audits', {
      websiteUrl: 'https://example.com',
      targetKeywords: ['seo', 'optimization', 'website'],
      businessDescription: 'E-commerce website selling organic products'
    });

    const auditId = auditResponse.data.data.auditId;
    console.log('Audit started:', auditId);

    // Wait for completion
    let status = 'running';
    while (status === 'running' || status === 'pending') {
      await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10 seconds

      const statusResponse = await axios.get(`http://localhost:3000/api/audits/${auditId}/status`);
      status = statusResponse.data.data.status;
      console.log('Status:', status);
    }

    if (status === 'completed') {
      // Get report
      const reportResponse = await axios.get(`http://localhost:3000/api/audits/${auditId}/report`);
      console.log('Audit completed!');
      console.log('Total issues:', reportResponse.data.data.summary.totalIssues);
      console.log('High severity:', reportResponse.data.data.summary.highSeverityIssues);
    } else {
      console.log('Audit failed');
    }

  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
  }
}

runSEOAudit();
```

## Performance Considerations

- **Crawling Speed**: Audits respect rate limits and robots.txt by default
- **Concurrent Requests**: Limited to 5 concurrent requests per crawler
- **Memory Usage**: Large websites may require more memory for content analysis
- **AI Processing**: DeepSeek API calls add latency but provide valuable insights

## Best Practices

1. **Target Keywords**: Provide 3-5 relevant keywords for best AI suggestions
2. **Business Description**: Include context for more relevant content recommendations
3. **Crawl Limits**: Set reasonable `maxPages` limits for large sites
4. **Report Formats**: Use JSON for programmatic access, HTML for human review
5. **Status Polling**: Check status every 10-30 seconds for running audits

## Support

For issues, feature requests, or questions about the API, please refer to the project documentation or create an issue in the project repository.