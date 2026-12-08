import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import { uploadCsv } from '../config/cloudinary.js';
import { stockAdjustSchema, categorySchema } from '../validators/inventory.validator.js';
import * as inventoryController from '../controllers/inventory.controller.js';

const router = Router();
router.use(authenticate);

router.get('/valuation', inventoryController.getValuation);
router.get('/transactions', inventoryController.getStockHistory);
router.post('/adjust', validate(stockAdjustSchema), inventoryController.adjustStock);
router.get('/export', inventoryController.exportCsv);
router.post('/import', uploadCsv.single('file'), inventoryController.importCsv);

router.get('/categories', inventoryController.listCategories);
router.post('/categories', validate(categorySchema), inventoryController.createCategory);
router.delete('/categories/:id', inventoryController.deleteCategory);

export default router;
