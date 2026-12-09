import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import { supplierSchema, supplierPaymentSchema } from '../validators/purchase.validator.js';
import * as supplierController from '../controllers/supplier.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', supplierController.listSuppliers);
router.get('/:id', supplierController.getSupplier);
router.post('/', validate(supplierSchema), supplierController.createSupplier);
router.put('/:id', validate(supplierSchema.partial()), supplierController.updateSupplier);
router.delete('/:id', authorize('ADMIN'), supplierController.deleteSupplier);
router.post('/:id/payments', validate(supplierPaymentSchema), supplierController.recordPayment);

export default router;
