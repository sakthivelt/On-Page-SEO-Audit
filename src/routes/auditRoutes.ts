import { Router } from 'express';
import {
  createAudit,
  getAuditStatus,
  getAuditReport,
  downloadReport,
  listAudits,
  deleteAudit,
} from '@/controllers/auditController';

const router = Router();

router.post('/', createAudit);

router.get('/', listAudits);

router.get('/:auditId/status', getAuditStatus);

router.get('/:auditId/report', getAuditReport);

router.post('/:auditId/download', downloadReport);

router.delete('/:auditId', deleteAudit);

export default router;