import { Router } from 'express';
import auditRoutes from './auditRoutes';

const router = Router();

router.use('/audits', auditRoutes);

router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'SEO Auditor API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

export default router;