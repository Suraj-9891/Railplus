import { z } from 'zod';
import { SupportTicket } from '../models/SupportTicket.js';
import { Booking } from '../models/Booking.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { generateReference } from '../utils/crypto.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';
import { escapeHtml } from '../utils/sanitize.js';
import { notifyUser } from '../services/notification.service.js';
import { emitToStaff } from '../sockets/socket.js';
import { sendEmail } from '../services/email.service.js';

export const createTicketSchema = z.object({
  subject: z.string().trim().min(4).max(200),
  category: z
    .enum(['BOOKING', 'PAYMENT', 'REFUND', 'PNR_DISCREPANCY', 'ACCOUNT', 'TECHNICAL', 'GENERAL'])
    .default('GENERAL'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  bookingId: z.string().trim().optional().nullable(),
  message: z.string().trim().min(5).max(3000),
  guestName: z.string().trim().max(80).optional(),
  guestEmail: z.string().trim().email().optional(),
});

export const replyTicketSchema = z.object({
  message: z.string().trim().min(1).max(3000),
});

export const createTicket = asyncHandler(async (req, res) => {
  const { subject, category, priority, bookingId, message, guestName, guestEmail } = req.body;
  if (!req.user && (!guestEmail || !guestName)) {
    throw new AppError('Name and email are required for contact submissions', 400, 'GUEST_INFO_REQUIRED');
  }

  let verifiedBookingId = null;
  if (bookingId) {
    if (!req.user) {
      throw new AppError('Please sign in to link a booking to your support ticket', 401, 'UNAUTHORIZED');
    }
    const isStaff = req.user.role === 'admin' || req.user.role === 'support_agent';
    const ownsBooking = await Booking.exists(
      isStaff ? { _id: bookingId } : { _id: bookingId, userId: req.user._id }
    );
    if (!ownsBooking) {
      throw new AppError('Referenced booking not found on your account', 403, 'FORBIDDEN_BOOKING_REF');
    }
    verifiedBookingId = bookingId;
  }

  const ticket = await SupportTicket.create({
    ticketNumber: generateReference('TKT'),
    userId: req.user?._id || null,
    guestName: req.user?.name || guestName || '',
    guestEmail: req.user?.email || guestEmail || '',
    bookingId: verifiedBookingId,
    category,
    priority,
    status: 'OPEN',
    subject,
    messages: [
      {
        senderId: req.user?._id || null,
        senderName: req.user?.name || guestName || 'Guest',
        senderRole: req.user?.role || 'guest',
        body: message,
      },
    ],
  });

  emitToStaff('support:new_ticket', {
    ticketNumber: ticket.ticketNumber,
    subject: ticket.subject,
    priority: ticket.priority,
  });

  if (req.user) {
    await notifyUser({
      userId: req.user._id,
      type: 'SUPPORT',
      title: `Support Ticket ${ticket.ticketNumber} Created`,
      message: `We received your query "${ticket.subject}". Our support team will respond shortly.`,
      link: `/dashboard/support`,
      sendEmailAlert: true,
    });
  } else if (guestEmail) {
    await sendEmail({
      to: guestEmail,
      subject: `Ticket ${ticket.ticketNumber} Received - RailPulse Support`,
      text: `Hello ${guestName}, we received your inquiry (${ticket.ticketNumber}): ${subject}`,
      html: `<p>Hello ${escapeHtml(guestName)},</p><p>We received your support request <strong>${escapeHtml(ticket.ticketNumber)}</strong> regarding <em>${escapeHtml(subject)}</em>.</p>`,
    });
  }

  res.status(201).json({ success: true, data: { ticket } });
});

export const listMyTickets = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { userId: req.user._id };
  if (req.query.status) filter.status = req.query.status;

  const [items, total] = await Promise.all([
    SupportTicket.find(filter)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('bookingId', 'bookingReference trainNumber pnr'),
    SupportTicket.countDocuments(filter),
  ]);

  res.status(200).json({ success: true, data: buildPaginatedResponse(items, total, { page, limit }) });
});

export const getTicket = asyncHandler(async (req, res) => {
  const isStaff = req.user.role === 'admin' || req.user.role === 'support_agent';
  const filter = isStaff ? { _id: req.params.id } : { _id: req.params.id, userId: req.user._id };
  const ticket = await SupportTicket.findOne(filter).populate(
    'bookingId',
    'bookingReference trainNumber trainName status pnr'
  );
  if (!ticket) throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');
  res.status(200).json({ success: true, data: { ticket } });
});

export const replyToTicket = asyncHandler(async (req, res) => {
  const isStaff = req.user.role === 'admin' || req.user.role === 'support_agent';
  const filter = isStaff ? { _id: req.params.id } : { _id: req.params.id, userId: req.user._id };
  const ticket = await SupportTicket.findOne(filter);
  if (!ticket) throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');

  ticket.messages.push({
    senderId: req.user._id,
    senderName: req.user.name,
    senderRole: req.user.role,
    body: req.body.message,
  });

  ticket.status = isStaff ? 'WAITING_ON_CUSTOMER' : 'OPEN';
  await ticket.save();

  if (isStaff && ticket.userId) {
    await notifyUser({
      userId: ticket.userId,
      type: 'SUPPORT',
      title: `Reply on Ticket ${ticket.ticketNumber}`,
      message: `${req.user.name} replied to "${ticket.subject}".`,
      link: `/dashboard/support`,
      sendEmailAlert: true,
    });
  } else if (isStaff && ticket.guestEmail) {
    await sendEmail({
      to: ticket.guestEmail,
      subject: `Update on Ticket ${ticket.ticketNumber} - RailPulse Support`,
      text: req.body.message,
      html: `<p>Update on ticket <strong>${escapeHtml(ticket.ticketNumber)}</strong>:</p><p>${escapeHtml(req.body.message)}</p>`,
    });
  }

  res.status(200).json({ success: true, data: { ticket } });
});
