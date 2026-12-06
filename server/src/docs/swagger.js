import swaggerJsdoc from 'swagger-jsdoc';

const swaggerDefinition = {
  openapi: '3.0.3',
  info: {
    title: 'RailPulse Tatkal Platform API',
    version: '1.0.0',
    description:
      'Production-grade MERN API integrating RailKit SDK for Indian Railways data, Razorpay for payments/refunds, and an Authorized Booking Provider Adapter.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'accessToken',
      },
    },
  },
  paths: {
    '/health': { get: { summary: 'Basic API health check', responses: { 200: { description: 'Healthy' } } } },
    '/health/deep': { get: { summary: 'Deep dependency check (Mongo, Redis, RailKit, Provider)', responses: { 200: { description: 'Status report' } } } },
    '/auth/register': { post: { summary: 'Register customer account & send email OTP', responses: { 201: { description: 'Registered' } } } },
    '/auth/verify-otp': { post: { summary: 'Verify email OTP and issue HTTP-only JWT cookies', responses: { 200: { description: 'Verified' } } } },
    '/auth/login': { post: { summary: 'Login with email & password', responses: { 200: { description: 'Authenticated' } } } },
    '/rail/capabilities': { get: { summary: 'Inspect RailKit & BookingProvider capabilities', responses: { 200: { description: 'Capabilities' } } } },
    '/rail/stations/search': { get: { summary: 'Autocomplete stations via RailKit', responses: { 200: { description: 'Stations' } } } },
    '/rail/trains/search': { get: { summary: 'Search trains between stations via RailKit', responses: { 200: { description: 'Trains list' } } } },
    '/rail/availability': { get: { summary: 'Check live seat/Tatkal availability & fare', responses: { 200: { description: 'Availability' } } } },
    '/rail/pnr/{pnr}': { get: { summary: 'Check 10-digit PNR status via RailKit', responses: { 200: { description: 'PNR Status' } } } },
    '/bookings/draft': { post: { summary: 'Create idempotent Tatkal/General booking draft', security: [{ cookieAuth: [] }], responses: { 201: { description: 'Draft created' } } } },
    '/payments/order': { post: { summary: 'Create Razorpay order for booking', security: [{ cookieAuth: [] }], responses: { 201: { description: 'Order created' } } } },
    '/payments/verify': { post: { summary: 'Verify Razorpay signature & dispatch authorized booking', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Booking processed' } } } },
    '/payments/webhook': { post: { summary: 'Razorpay HMAC-verified webhook handler', responses: { 200: { description: 'Processed' } } } },
    '/admin/analytics': { get: { summary: 'Admin dashboard analytics KPIs & time series', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Analytics' } } } },
  },
};

export const swaggerSpec = swaggerJsdoc({
  definition: swaggerDefinition,
  apis: [],
});
