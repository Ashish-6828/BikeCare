import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import { customerSchema, customerBikeSchema } from '../validators/business.validator.js';
import * as customerController from '../controllers/customer.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', customerController.listCustomers);
router.get('/:id', customerController.getCustomer);
router.post('/', validate(customerSchema), customerController.createCustomer);
router.put('/:id', validate(customerSchema.partial()), customerController.updateCustomer);
router.delete('/:id', authorize('ADMIN'), customerController.deleteCustomer);
router.post('/:id/bikes', validate(customerBikeSchema), customerController.addBike);

export default router;
