import { Router } from 'express';
import * as railController from '../../controllers/rail.controller.js';
import { optionalAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { railSearchLimiter } from '../../middleware/rateLimit.middleware.js';
import {
  stationQuerySchema,
  trainSearchSchema,
  availabilityQuerySchema,
  fareQuerySchema,
  tatkalWindowQuerySchema,
  stationParamSchema,
  trainNumberParamSchema,
  pnrParamSchema,
} from '../../validators/rail.validator.js';

const router = Router();

router.get('/capabilities', railController.getCapabilities);
router.get('/tatkal-window', validate(tatkalWindowQuerySchema, 'query'), railController.getTatkalWindowStatus);

router.use(railSearchLimiter);

router.get('/stations/search', validate(stationQuerySchema, 'query'), railController.searchStations);
router.get('/stations/:code', validate(stationParamSchema, 'params'), railController.getStationDetails);
router.get('/stations/:code/live', validate(stationParamSchema, 'params'), railController.getLiveStationBoard);

router.get('/trains/search', optionalAuth, validate(trainSearchSchema, 'query'), railController.searchTrains);
router.get('/trains/lookup', railController.lookupTrains);
router.get('/trains/cancelled', railController.getCancelledTrains);
router.get('/trains/:trainNumber/info', validate(trainNumberParamSchema, 'params'), railController.getTrainSchedule);
router.get('/trains/:trainNumber/delays', validate(trainNumberParamSchema, 'params'), railController.getTrainDelays);
router.get('/trains/:trainNumber/track', validate(trainNumberParamSchema, 'params'), railController.trackTrain);

router.get('/availability', validate(availabilityQuerySchema, 'query'), railController.checkSeatAvailability);
router.get('/fare', validate(fareQuerySchema, 'query'), railController.checkFare);
router.get('/pnr/:pnr', validate(pnrParamSchema, 'params'), railController.checkPnr);

export default router;
