import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import { createServiceJobSchema, updateServiceJobSchema } from '../validators/business.validator.js';
import * as serviceController from '../controllers/service.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', serviceController.listServiceJobs);
router.get('/:id', serviceController.getServiceJob);
router.post('/', validate(createServiceJobSchema), serviceController.createServiceJob);
router.put('/:id', validate(updateServiceJobSchema), serviceController.updateServiceJob);

export default router;
