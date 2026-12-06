import { Router } from 'express';
import multer from 'multer';
import * as userController from '../../controllers/user.controller.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { updateProfileSchema } from '../../validators/auth.validator.js';
import { passengerSchema, savedRouteSchema } from '../../validators/user.validator.js';
import { AppError } from '../../utils/AppError.js';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) return cb(null, true);
    return cb(new AppError('Only JPG, PNG, WEBP, or GIF images are allowed', 400, 'INVALID_FILE_TYPE'));
  },
});

router.use(requireAuth);

router.get('/dashboard', userController.getDashboardOverview);
router.put('/profile', validate(updateProfileSchema), userController.updateProfile);
router.post('/avatar', upload.single('avatar'), userController.uploadAvatar);

router.get('/passengers', userController.listPassengers);
router.post('/passengers', validate(passengerSchema), userController.createPassenger);
router.put('/passengers/:id', validate(passengerSchema), userController.updatePassenger);
router.delete('/passengers/:id', userController.deletePassenger);

router.get('/saved-routes', userController.listSavedRoutes);
router.post('/saved-routes', validate(savedRouteSchema), userController.createSavedRoute);
router.delete('/saved-routes/:id', userController.deleteSavedRoute);

router.get('/recent-searches', userController.getRecentSearches);

export default router;
