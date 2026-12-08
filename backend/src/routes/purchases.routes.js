import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import { createPurchaseSchema, receivePurchaseSchema } from '../validators/purchase.validator.js';
import * as purchaseController from '../controllers/purchase.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', purchaseController.listPurchases);
router.get('/:id', purchaseController.getPurchase);
router.post('/', validate(createPurchaseSchema), purchaseController.createPurchase);
router.patch('/:id/status', purchaseController.updatePurchaseStatus);
router.post('/:id/receive', validate(receivePurchaseSchema), purchaseController.receiveGoods);

export default router;
