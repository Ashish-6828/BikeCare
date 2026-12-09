import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import { uploadImage } from '../config/cloudinary.js';
import { productSchema, updateProductSchema } from '../validators/inventory.validator.js';
import * as inventoryController from '../controllers/inventory.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', inventoryController.listProducts);
router.get('/:id', inventoryController.getProduct);
router.post(
  '/',
  uploadImage.single('image'),
  validate(productSchema),
  inventoryController.createProduct
);
router.put(
  '/:id',
  uploadImage.single('image'),
  validate(updateProductSchema),
  inventoryController.updateProduct
);
router.delete('/:id', authorize('ADMIN'), inventoryController.deleteProduct);

export default router;
