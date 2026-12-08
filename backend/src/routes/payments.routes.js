import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import { collectPaymentSchema, expenseSchema } from '../validators/business.validator.js';
import * as paymentController from '../controllers/payment.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', paymentController.getReceivables);
router.post('/collect', validate(collectPaymentSchema), paymentController.collectPayment);
router.get('/expenses', paymentController.listExpenses);
router.post('/expenses', validate(expenseSchema), paymentController.createExpense);
router.delete('/expenses/:id', paymentController.deleteExpense);
router.get('/:id/receipt', paymentController.getReceipt);

export default router;
