import { railkitService } from '../integrations/railkit/railkitClient.js';
import { evaluateTatkalWindow } from '../services/tatkalRules.service.js';
import { computePlatformFees } from '../services/booking.service.js';
import { SystemSetting } from '../models/SystemSetting.js';
import { User } from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getCapabilities = asyncHandler(async (_req, res) => {
  res.status(200).json({ success: true, data: railkitService.getCapabilities() });
});

export const searchStations = asyncHandler(async (req, res) => {
  const result = await railkitService.searchStationsByName(req.query.q, req.correlationId);
  res.status(200).json({ success: true, data: result });
});

export const getStationDetails = asyncHandler(async (req, res) => {
  const code = req.params.code;
  const [stationRes, amenitiesRes] = await Promise.allSettled([
    railkitService.getStationByCode(code, req.correlationId),
    railkitService.getStationAmenities(code, req.correlationId),
  ]);
  res.status(200).json({
    success: true,
    data: {
      station: stationRes.status === 'fulfilled' ? stationRes.value.station : null,
      amenities: amenitiesRes.status === 'fulfilled' ? amenitiesRes.value.amenities : null,
    },
  });
});

export const getLiveStationBoard = asyncHandler(async (req, res) => {
  const hours = [2, 4, 8].includes(Number(req.query.hours)) ? Number(req.query.hours) : 2;
  const result = await railkitService.getLiveAtStation(req.params.code, hours, req.correlationId);
  res.status(200).json({ success: true, data: result });
});

export const searchTrains = asyncHandler(async (req, res) => {
  const { from, to, date, travelClass, quota } = req.query;
  const result = await railkitService.searchTrainsBetweenStations(from, to, date, req.correlationId);

  if (req.user) {
    await User.findByIdAndUpdate(req.user._id, {
      $push: {
        recentSearches: {
          $each: [
            {
              fromCode: from,
              fromName: result.trains[0]?.fromStationName || from,
              toCode: to,
              toName: result.trains[0]?.toStationName || to,
              date: date || '',
              travelClass: travelClass || '3A',
              quota: quota || 'TQ',
              searchedAt: new Date(),
            },
          ],
          $position: 0,
          $slice: 8,
        },
      },
    }).catch(() => {});
  }

  res.status(200).json({ success: true, data: result });
});

export const lookupTrains = asyncHandler(async (req, res) => {
  const result = await railkitService.lookupTrains(req.query.q || '', req.correlationId);
  res.status(200).json({ success: true, data: result });
});

export const getTrainSchedule = asyncHandler(async (req, res) => {
  const result = await railkitService.getTrainInfo(req.params.trainNumber, req.correlationId);
  res.status(200).json({ success: true, data: result });
});

export const getTrainDelays = asyncHandler(async (req, res) => {
  const result = await railkitService.getTrainDelays(req.params.trainNumber, req.correlationId);
  res.status(200).json({ success: true, data: result });
});

export const trackTrain = asyncHandler(async (req, res) => {
  const date = req.query.date;
  const version = req.query.version === 'v2' ? 'v2' : 'v1';
  const result = await railkitService.trackTrainLive(
    req.params.trainNumber,
    date,
    version,
    req.correlationId
  );
  res.status(200).json({ success: true, data: result });
});

export const checkSeatAvailability = asyncHandler(async (req, res) => {
  const { trainNo, from, to, date, coach, quota } = req.query;
  const [avail, tatkalWindow, settings] = await Promise.all([
    railkitService.getSeatAvailability(
      { trainNo, fromCode: from, toCode: to, date, coach, quota },
      req.correlationId
    ),
    evaluateTatkalWindow({ journeyDate: date, travelClass: coach, quota }),
    SystemSetting.getGlobal(),
  ]);

  const fees = computePlatformFees(avail.fare?.totalFare || 0, settings);
  res.status(200).json({
    success: true,
    data: {
      ...avail,
      tatkalWindow,
      platformFeePreview: fees,
    },
  });
});

export const checkFare = asyncHandler(async (req, res) => {
  const { trainNo, from, to, date, travelClass, quota } = req.query;
  const [fareRes, settings] = await Promise.all([
    railkitService.getFareEnquiry(
      { trainNo, fromCode: from, toCode: to, date, travelClass, quota },
      req.correlationId
    ),
    SystemSetting.getGlobal(),
  ]);
  const fees = computePlatformFees(fareRes.fare?.totalFare || 0, settings);
  res.status(200).json({
    success: true,
    data: {
      ...fareRes,
      platformFeePreview: fees,
    },
  });
});

export const checkPnr = asyncHandler(async (req, res) => {
  const result = await railkitService.checkPnrStatus(req.params.pnr, req.correlationId);
  res.status(200).json({ success: true, data: result });
});

export const getCancelledTrains = asyncHandler(async (req, res) => {
  const result = await railkitService.getCancelledTrains(req.correlationId);
  res.status(200).json({ success: true, data: result });
});

export const getTatkalWindowStatus = asyncHandler(async (req, res) => {
  const result = await evaluateTatkalWindow(req.query);
  res.status(200).json({ success: true, data: result });
});
