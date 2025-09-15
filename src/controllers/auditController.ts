import { Request, Response } from 'express';
import { AuditService } from '@/services/auditService';
import { ReportService } from '@/services/reportService';
import Joi from 'joi';

const auditService = new AuditService();
const reportService = new ReportService();

const createAuditSchema = Joi.object({
  websiteUrl: Joi.string().uri().required(),
  targetKeywords: Joi.array().items(Joi.string()).min(1).required(),
  businessDescription: Joi.string().optional(),
  targetLocation: Joi.string().optional(),
  crawlConfig: Joi.object({
    maxPages: Joi.number().min(1).max(100).optional(),
    respectRobotsTxt: Joi.boolean().optional(),
    userAgent: Joi.string().optional(),
    delay: Joi.number().min(500).max(5000).optional(),
    timeout: Joi.number().min(10000).max(60000).optional(),
  }).optional(),
});

export const createAudit = async (req: Request, res: Response): Promise<void> => {
  try {
    const { error, value } = createAuditSchema.validate(req.body);

    if (error) {
      res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.details.map(d => d.message),
      });
      return;
    }

    const { websiteUrl, targetKeywords, businessDescription, targetLocation, crawlConfig } = value;

    const auditId = await auditService.createAudit(
      websiteUrl,
      targetKeywords,
      businessDescription,
      targetLocation,
      crawlConfig
    );

    res.status(201).json({
      success: true,
      data: {
        auditId,
        message: 'Audit started successfully',
      },
    });
  } catch (error) {
    console.error('Error creating audit:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create audit',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const getAuditStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { auditId } = req.params;

    if (!auditId) {
      res.status(400).json({
        success: false,
        error: 'Audit ID is required',
      });
      return;
    }

    const status = await auditService.getAuditStatus(auditId);

    if (!status) {
      res.status(404).json({
        success: false,
        error: 'Audit not found',
      });
      return;
    }

    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    console.error('Error getting audit status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get audit status',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const getAuditReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { auditId } = req.params;
    const { format = 'json' } = req.query;

    if (!auditId) {
      res.status(400).json({
        success: false,
        error: 'Audit ID is required',
      });
      return;
    }

    const report = await auditService.getAuditReport(auditId);

    if (!report) {
      res.status(404).json({
        success: false,
        error: 'Audit report not found',
      });
      return;
    }

    switch (format) {
      case 'json':
        res.json({
          success: true,
          data: report,
        });
        break;

      case 'markdown':
        const markdown = reportService.generateMarkdownReport(report);
        res.setHeader('Content-Type', 'text/markdown');
        res.setHeader('Content-Disposition', `attachment; filename="seo-audit-${auditId}.md"`);
        res.send(markdown);
        break;

      case 'html':
        const html = reportService.generateHTMLReport(report);
        res.setHeader('Content-Type', 'text/html');
        res.send(html);
        break;

      case 'excel':
        const excelBuffer = reportService.generateExcelReport(report);
        const filename = `seo-audit-${new URL(report.websiteUrl).hostname}-${auditId}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(excelBuffer);
        break;

      default:
        res.status(400).json({
          success: false,
          error: 'Invalid format. Supported formats: json, markdown, html, excel',
        });
    }
  } catch (error) {
    console.error('Error getting audit report:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get audit report',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const downloadReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { auditId } = req.params;
    const { format = 'json' } = req.query;

    if (!auditId) {
      res.status(400).json({
        success: false,
        error: 'Audit ID is required',
      });
      return;
    }

    if (!['json', 'markdown', 'html'].includes(format as string)) {
      res.status(400).json({
        success: false,
        error: 'Invalid format. Supported formats: json, markdown, html',
      });
      return;
    }

    const report = await auditService.getAuditReport(auditId);

    if (!report) {
      res.status(404).json({
        success: false,
        error: 'Audit report not found',
      });
      return;
    }

    const outputDir = './reports';
    const filePath = await reportService.saveReport(report, format as 'json' | 'markdown' | 'html', outputDir);

    res.json({
      success: true,
      data: {
        filePath,
        downloadUrl: `/api/reports/download/${filePath.split('/').pop()}`,
      },
    });
  } catch (error) {
    console.error('Error downloading report:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to download report',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const listAudits = async (req: Request, res: Response): Promise<void> => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const audits = await auditService['prisma'].audit.findMany({
      skip,
      take: Number(limit),
      include: {
        website: {
          select: {
            url: true,
            domain: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const total = await auditService['prisma'].audit.count();

    res.json({
      success: true,
      data: {
        audits: audits.map((audit: any) => ({
          id: audit.id,
          websiteUrl: audit.website.url,
          domain: audit.website.domain,
          status: audit.status,
          targetKeywords: audit.targetKeywords,
          totalPages: audit.totalPages,
          totalIssues: audit.totalIssues,
          highSeverityIssues: audit.highSeverityIssues,
          createdAt: audit.createdAt,
          completedAt: audit.completedAt,
        })),
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          totalPages: Math.ceil(total / Number(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Error listing audits:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to list audits',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const deleteAudit = async (req: Request, res: Response): Promise<void> => {
  try {
    const { auditId } = req.params;

    if (!auditId) {
      res.status(400).json({
        success: false,
        error: 'Audit ID is required',
      });
      return;
    }

    const audit = await auditService['prisma'].audit.findUnique({
      where: { id: auditId },
    });

    if (!audit) {
      res.status(404).json({
        success: false,
        error: 'Audit not found',
      });
      return;
    }

    await auditService['prisma'].audit.delete({
      where: { id: auditId },
    });

    res.json({
      success: true,
      message: 'Audit deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting audit:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete audit',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};