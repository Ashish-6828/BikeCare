import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import { createInvoiceSchema } from '../validators/business.validator.js';
import * as salesController from '../controllers/sales.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', salesController.listInvoices);
router.get('/:id', salesController.getInvoice);
router.post('/', validate(createInvoiceSchema), salesController.createInvoice);
router.post('/:id/cancel', salesController.cancelInvoice);

export default router;
