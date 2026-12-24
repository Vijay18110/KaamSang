const secured = [{ bearerAuth: [] }];

const tokenResponse = {
  description: 'Short-lived access token and one-time rotating refresh token',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        required: ['accessToken', 'refreshToken', 'expiresIn'],
        properties: {
          accessToken: { type: 'string', description: 'Use as a Bearer token' },
          token: { type: 'string', description: 'Compatibility alias for accessToken' },
          refreshToken: { type: 'string', description: 'Send to /auth/refresh; replaces previous token' },
          expiresIn: { type: 'integer', example: 900, description: 'Access token lifetime in seconds' },
          user: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              user_code: { type: 'string', example: 'KS9880668' },
            },
          },
        },
      },
    },
  },
};

const jsonSchema = (properties, required = Object.keys(properties)) => ({
  required: true,
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties,
        ...(required.length ? { required } : {}),
      },
    },
  },
});

const s = { type: 'string' };
const n = { type: 'number' };
const b = { type: 'boolean' };

const mapPoint = {
  type: 'object',
  required: ['lat', 'lng'],
  properties: {
    lat: { type: 'number', minimum: -90, maximum: 90 },
    lng: { type: 'number', minimum: -180, maximum: 180 },
  },
};

const addressFields = {
  address: { type: 'string', minLength: 1, maxLength: 300, example: 'Gomti Nagar Sector 4' },
  city: { type: 'string', minLength: 1, maxLength: 100, example: 'Lucknow' },
  state: { type: 'string', minLength: 1, maxLength: 100, example: 'Uttar Pradesh' },
  pincode: { type: 'string', example: '226010' },
  country: { type: 'string', minLength: 1, maxLength: 100, example: 'India' },
};

const bookingRequestFields = {
  paymentId: { type: 'string', description: 'Paid receipt ID from POST /payments/checkout (platform_fee_only or full_advance)' },
  contactPhone: { type: 'string', example: '+919876543210', description: '10-digit Indian mobile or E.164 format (falls back to saved profile phone if omitted)' },
  city: { type: 'string', minLength: 1, maxLength: 100, example: 'Lucknow', description: 'City or area (optional if location/address/saved profile city is set)' },
  location: { type: 'string', maxLength: 200, description: 'Short area/locality label (optional when city or address is provided)' },
  address: { type: 'string', maxLength: 300, example: 'Gomti Nagar Sector 4', description: 'Optional street address' },
  state: { type: 'string', maxLength: 100, example: 'Uttar Pradesh', description: 'Optional state' },
  pincode: { type: 'string', example: '226010', description: 'Optional pincode' },
  country: { type: 'string', maxLength: 100, example: 'India', description: 'Optional country (defaults to India)' },
  startAt: { type: 'string', format: 'date-time', description: 'Optional ISO UTC start time (auto-defaults if omitted)' },
  endAt: { type: 'string', format: 'date-time', description: 'Optional ISO UTC end time (auto-defaults if omitted)' },
  description: { type: 'string', maxLength: 2000, description: 'Optional work note (auto-defaults from target title)' },
  allowNegotiation: { type: 'boolean', default: true },
  saveToProfile: { type: 'boolean', description: 'Save provided contact and address to profile for reuse via user_code' },
};

const assignmentFields = {
  startAt: { type: 'string', format: 'date-time' },
  endAt: { type: 'string', format: 'date-time' },
  description: { type: 'string', minLength: 1, maxLength: 2000 },
  location: { type: 'string', minLength: 1, maxLength: 200 },
  allowNegotiation: { type: 'boolean' },
};

const pathParam = (name, description) => ({
  name,
  in: 'path',
  required: true,
  schema: s,
  ...(description ? { description } : {}),
});

const endpoint = (tag, summary, requestBody, authRequired = false, description) => ({
  tags: [tag],
  summary,
  ...(description ? { description } : {}),
  ...(requestBody ? { requestBody } : {}),
  ...(authRequired ? { security: secured } : {}),
  responses: {
    200: { description: 'Successful response' },
    201: { description: 'Created' },
    400: { description: 'Validation error' },
    401: { description: 'Authentication required' },
    403: { description: 'Forbidden' },
    404: { description: 'Not found' },
    409: { description: 'Conflict' },
  },
});

const searchGeoParams = [
  { name: 'q', in: 'query', schema: { type: 'string', maxLength: 100 }, description: 'Keyword search' },
  { name: 'category', in: 'query', schema: { type: 'string', maxLength: 100 }, description: 'Exact category' },
  { name: 'city', in: 'query', schema: { type: 'string', maxLength: 100 }, description: 'City contains filter' },
  { name: 'locality', in: 'query', schema: { type: 'string', maxLength: 100 }, description: 'Exact locality / village' },
  { name: 'lat', in: 'query', schema: { type: 'number', minimum: -90, maximum: 90 } },
  { name: 'lng', in: 'query', schema: { type: 'number', minimum: -180, maximum: 180 } },
  { name: 'radiusKm', in: 'query', schema: { type: 'number', minimum: 1, maximum: 100, default: 10 } },
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 10000, default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50, default: 50 } },
];

export const spec = {
  openapi: '3.0.3',
  info: {
    title: 'KaamSang API',
    version: '0.2.0',
    description:
      'KaamSang Marketplace & Identity API. Interactive Swagger documentation for web and mobile clients.\n\n' +
      '- Authenticate via `/auth/login`, copy `accessToken`, click **Authorize**, and paste it as Bearer token.\n' +
      '- Every registered member receives a unique reusable `user_code` (`KS#######`).\n' +
      '- All timestamps use UTC ISO 8601 (`YYYY-MM-DDTHH:mm:ss.sssZ`).',
  },
  servers: [{ url: 'http://localhost:4000/api/v1', description: 'Local API server' }, { url: '/api/v1', description: 'Relative path' }],
  tags: [
    { name: 'System', description: 'Health checks and reverse geocoding' },
    { name: 'Auth', description: 'Registration, login, token refresh, and logout' },
    { name: 'Profile & Identity', description: 'Profile details, photo/cover upload, work experiences, and KS member code lookup' },
    { name: 'Listings', description: 'Worker skill listings and search' },
    { name: 'Work Posts', description: 'Hirer job posts and applications' },
    { name: 'Bookings & Chat', description: 'Booking requests, counteroffers, timeline, messages, and reviews' },
    { name: 'Payments', description: 'Platform fee quotes, advance/fee checkout, receipts, and balance settlement' },
    { name: 'Availability & Saved', description: 'Weekly schedules, saved listings, blocks, and notifications' },
    { name: 'Organizations', description: 'Business accounts, team invitations, and member roles' },
    { name: 'Moderation', description: 'Safety reports and admin resolution' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'Token' },
    },
  },
  paths: {
    '/health': {
      get: endpoint('System', 'Health check'),
    },
    '/locations/reverse': {
      get: {
        ...endpoint('System', 'Resolve map coordinates to city & locality'),
        parameters: [
          { name: 'lat', in: 'query', required: true, schema: { type: 'number', minimum: -90, maximum: 90 } },
          { name: 'lng', in: 'query', required: true, schema: { type: 'number', minimum: -180, maximum: 180 } },
        ],
      },
    },
    '/auth/register': {
      post: endpoint('Auth', 'Register a new user (assigns unique KS member code)', jsonSchema({ name: s, email: s, password: { type: 'string', minLength: 8, maxLength: 128 } })),
    },
    '/auth/login': {
      post: {
        ...endpoint('Auth', 'Sign in and receive access + rotating refresh tokens', jsonSchema({ email: s, password: s })),
        responses: { 200: tokenResponse, 401: { description: 'Invalid credentials' } },
      },
    },
    '/auth/refresh': {
      post: {
        ...endpoint('Auth', 'Rotate refresh token for a new access token', jsonSchema({ refreshToken: s })),
        responses: { 200: tokenResponse, 401: { description: 'Invalid or expired refresh token' } },
      },
    },
    '/auth/logout': {
      post: endpoint('Auth', 'Revoke current session', null, true),
    },
    '/me': {
      get: endpoint('Profile & Identity', 'Get current authenticated user profile, member code, address, and experiences', null, true),
      patch: endpoint(
        'Profile & Identity',
        'Update personal details, communication address, primary skill, experience years, and phone preferences',
        jsonSchema(
          {
            name: s,
            bio: s,
            ...addressFields,
            language: s,
            primarySkill: s,
            experienceYears: { type: 'number', minimum: 0, maximum: 70 },
            phone: { type: 'string', example: '+919876543210' },
            phonePublic: b,
            smsEnabled: b,
          },
          []
        ),
        true
      ),
    },
    '/me/avatar': {
      post: endpoint(
        'Profile & Identity',
        'Upload profile photo (base64 JPEG/PNG/WebP data URL under 350k chars)',
        jsonSchema({ avatarDataUrl: { type: 'string', example: 'data:image/jpeg;base64,...' } }),
        true
      ),
      delete: endpoint('Profile & Identity', 'Remove profile photo', null, true),
    },
    '/me/cover': {
      post: endpoint(
        'Profile & Identity',
        'Set profile cover banner (preset ID or compressed base64 image)',
        jsonSchema({ coverUrl: { type: 'string', example: 'preset:awadh-estate' } }),
        true
      ),
      delete: endpoint('Profile & Identity', 'Reset/remove custom profile cover', null, true),
    },
    '/me/experiences': {
      post: endpoint(
        'Profile & Identity',
        'Add work experience entry to your profile',
        jsonSchema(
          {
            title: { type: 'string', example: 'Senior House Electrician' },
            years: { type: 'number', minimum: 0, maximum: 70, example: 5 },
            organization: { type: 'string', example: 'Self-employed' },
            location: { type: 'string', example: 'Sitapur & Lucknow' },
            description: { type: 'string', maxLength: 500 },
          },
          ['title', 'years']
        ),
        true
      ),
    },
    '/me/experiences/{expId}': {
      parameters: [pathParam('expId', 'Experience entry ID')],
      delete: endpoint('Profile & Identity', 'Delete a work experience entry', null, true),
    },
    '/users/code/{code}': {
      parameters: [pathParam('code', 'Unique member code (e.g. KS9880668)')],
      get: endpoint('Profile & Identity', 'Look up reusable member identity details by KS member code', null, true),
    },
    '/listings': {
      get: {
        ...endpoint('Listings', 'Search public skill listings (includes provider_code and experience)'),
        parameters: [
          ...searchGeoParams,
          { name: 'availableNow', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } },
          { name: 'rateType', in: 'query', schema: { type: 'string', enum: ['hour', 'day', 'project', 'month'] } },
          { name: 'minRate', in: 'query', schema: { type: 'number', minimum: 0 } },
          { name: 'maxRate', in: 'query', schema: { type: 'number', minimum: 0 } },
        ],
      },
      post: endpoint(
        'Listings',
        'Create a skill listing (address, city, state, country, and pincode required)',
        jsonSchema(
          {
            title: s,
            category: s,
            ...addressFields,
            locality: s,
            location: mapPoint,
            tags: {type:'array',maxItems:10,items:{type:'string',maxLength:40}},
            serviceRadiusKm: {type:'integer',minimum:1,maximum:100,nullable:true},
            serviceAreas: { type: 'array', items: s },
            experienceYears: { type: 'number', minimum: 0, maximum: 70 },
            experienceNote: { type: 'string', maxLength: 300 },
            description: s,
            rate: n,
            rateType: { type: 'string', enum: ['hour', 'day', 'project', 'month'] },
          },
          ['title', 'category', 'city', 'state', 'country', 'pincode', 'address', 'description', 'rate', 'rateType']
        ),
        true
      ),
    },
    '/listings/{id}/photo': {
      parameters: [pathParam('id')],
      get: endpoint('Listings', 'Read active listing photo as WebP'),
      put: endpoint('Listings', 'Replace own photo with a raw JPEG, PNG or WebP up to 5 MB',null,true),
      delete: endpoint('Listings','Remove own photo',null,true),
    },
    '/listings/{id}': {
      parameters: [pathParam('id')],
      patch: endpoint(
        'Listings',
        'Edit own skill listing',
        jsonSchema(
          {
            title: s,
            category: s,
            ...addressFields,
            locality: s,
            location: mapPoint,
            tags: {type:'array',maxItems:10,items:{type:'string',maxLength:40}},
            serviceRadiusKm: {type:'integer',minimum:1,maximum:100,nullable:true},
            serviceAreas: { type: 'array', items: s },
            experienceYears: { type: 'number', minimum: 0, maximum: 70 },
            experienceNote: s,
            description: s,
            rate: n,
            rateType: { type: 'string', enum: ['hour', 'day', 'project', 'month'] },
            status: { type: 'string', enum: ['active', 'paused'] },
          },
          []
        ),
        true
      ),
    },
    '/me/listings': {
      get: endpoint('Listings', 'List your own skill listings', null, true),
    },
    '/work-posts': {
      get: {
        ...endpoint('Work Posts', 'Search published work posts'),
        parameters: [
          ...searchGeoParams,
          { name: 'workType', in: 'query', schema: { type: 'string', enum: ['hourly', 'daily', 'project', 'part-time', 'full-time'] } },
          { name: 'minBudget', in: 'query', schema: { type: 'number', minimum: 0 } },
          { name: 'maxBudget', in: 'query', schema: { type: 'number', minimum: 0 } },
        ],
      },
      post: endpoint(
        'Work Posts',
        'Create a work post (address, city, state, country, and pincode required)',
        jsonSchema(
          {
            title: s,
            category: s,
            ...addressFields,
            locality: s,
            location: mapPoint,
            description: s,
            applyBy: { type:'string', description:'YYYY-MM-DD inclusive in India, empty to remove' },
            screeningQuestion: { type:'string', maxLength:300 },
            budget: n,
            workType: { type: 'string', enum: ['hourly', 'daily', 'project', 'part-time', 'full-time'] },
            headcount: { type: 'integer', minimum: 1, maximum: 100 },
            organizationId: s,
          },
          ['title', 'category', 'city', 'state', 'country', 'pincode', 'address', 'description', 'budget', 'workType']
        ),
        true
      ),
    },
    '/work-posts/{id}': {
      parameters: [pathParam('id')],
      patch: endpoint(
        'Work Posts',
        'Edit or close own work post',
        jsonSchema(
          {
            title: s,
            category: s,
            ...addressFields,
            locality: s,
            location: mapPoint,
            description: s,
            applyBy: { type:'string', description:'YYYY-MM-DD inclusive in India, empty to remove' },
            screeningQuestion: { type:'string', maxLength:300 },
            budget: n,
            status: { type: 'string', enum: ['published', 'closed', 'cancelled'] },
          },
          []
        ),
        true
      ),
    },
    '/me/work-posts': {
      get: endpoint('Work Posts', 'List your own and organization work posts', null, true),
    },
    '/work-posts/{id}/applications': {
      parameters: [pathParam('id')],
      post: endpoint('Work Posts', 'Apply to a work post', jsonSchema({ message: s, screeningAnswer: {type:'string',maxLength:1000,description:'Required for screened posts'} }, ['message']), true),
    },
    '/work-posts/{id}/booking-requests': {
      parameters: [pathParam('id')],
      post: endpoint(
        'Bookings & Chat',
        'Request a booking on a work post (requires mobile number and full address)',
        jsonSchema(bookingRequestFields, [
          'contactPhone',
          'address',
          'pincode',
          'city',
          'state',
          'country',
          'startAt',
          'endAt',
          'description',
          'allowNegotiation',
        ]),
        true
      ),
    },
    '/applications/{id}/respond': {
      parameters: [pathParam('id')],
      post: endpoint('Work Posts', 'Hirer updates an application status', jsonSchema({ status: { type: 'string', enum: ['viewed', 'shortlisted', 'offered', 'rejected'] } }), true),
    },
    '/applications/{id}/assignment': {
      parameters: [pathParam('id')],
      post: endpoint('Bookings & Chat', 'Create booking assignment from accepted application', jsonSchema(assignmentFields), true),
    },
    '/applications/{id}/offer-response': {
      parameters: [pathParam('id')],
      post: endpoint('Work Posts', 'Applicant accepts or declines job offer', jsonSchema({ status: { type: 'string', enum: ['accepted', 'declined'] } }), true),
    },
    '/applications/{id}/withdraw': {
      parameters: [pathParam('id')],
      post: endpoint('Work Posts', 'Withdraw your own application', null, true),
    },
    '/bookings': {
      post: endpoint(
        'Bookings & Chat',
        'Request a booking on a skill listing (requires pre-booking paymentId + mobile + address)',
        jsonSchema({ listingId: s, ...bookingRequestFields }, [
          'listingId',
          'paymentId',
          'contactPhone',
          'address',
          'pincode',
          'city',
          'state',
          'country',
          'startAt',
          'endAt',
          'description',
          'allowNegotiation',
        ]),
        true
      ),
    },
    '/payments/quote': {
      get: {
        ...endpoint('Payments', 'Get service amount, platform fee (5%, ₹29-₹299), and full advance totals'),
        parameters: [
          { name: 'listingId', in: 'query', schema: s },
          { name: 'workPostId', in: 'query', schema: s },
        ],
      },
    },
    '/payments/config': { get: endpoint('Payments', 'Checkout mode') },
    '/payments/verify': {
      post: endpoint('Payments', 'Verify captured Razorpay order', jsonSchema({
        razorpay_order_id:s, razorpay_payment_id:s, razorpay_signature:s,
      }),true),
    },
    '/me/verification': {
      get: endpoint('Identity', 'Saved phone verification status',null,true),
      post: endpoint('Identity', 'Send SMS or verify submitted code',jsonSchema({code:s},[]),true),
    },
    '/me/push': {
      get: endpoint('Availability & Saved','Browser push settings',null,true),
      put: endpoint('Availability & Saved','Register Firebase token',jsonSchema({token:s}),true),
      delete: endpoint('Availability & Saved','Remove browser push for session',null,true),
    },
    '/payments/checkout': {
      post: endpoint(
        'Payments',
        'Pay platform fee or full advance before booking',
        jsonSchema(
          {
            targetType: { type: 'string', enum: ['listing', 'work_post'] },
            targetId: s,
            startAt: {type:'string',format:'date-time'},
            endAt: {type:'string',format:'date-time'},
            paymentMode: { type: 'string', enum: ['platform_fee_only', 'full_advance'] },
            paymentMethod: { type: 'string', enum: ['upi', 'card', 'netbanking', 'wallet'] },
            paymentAccount: s,
          },
          ['targetType', 'targetId', 'paymentMode']
        ),
        true
      ),
    },
    '/payments': {
      get: endpoint('Payments', 'List your payment & settlement receipts', null, true),
    },
    '/bookings/{id}/settle-balance': {
      parameters: [pathParam('id')],
      post: endpoint(
        'Payments',
        'Settle remaining service balance for fee-only bookings',
        jsonSchema({ paymentMethod: { type: 'string', enum: ['upi', 'card', 'netbanking', 'wallet'] }, paymentAccount: s }),
        true
      ),
    },
    '/bookings/{id}/respond': {
      parameters: [pathParam('id')],
      post: endpoint('Bookings & Chat', 'Recipient confirms or declines booking request', jsonSchema({ status: { type: 'string', enum: ['confirmed', 'declined'] } }), true),
    },
    '/bookings/{id}/counteroffers': {
      parameters: [pathParam('id')],
      post: endpoint('Bookings & Chat', 'Propose new date/time or amount counteroffer', jsonSchema({ startAt: { type: 'string', format: 'date-time' }, endAt: { type: 'string', format: 'date-time' }, amount: n, note: s }, ['startAt', 'endAt', 'amount']), true),
    },
    '/bookings/{id}/counteroffers/{offerId}/respond': {
      parameters: [pathParam('id'), pathParam('offerId')],
      post: endpoint('Bookings & Chat', 'Accept or decline counteroffer', jsonSchema({ status: { type: 'string', enum: ['accepted', 'declined'] } }), true),
    },
    '/bookings/{id}/transition': {
      parameters: [pathParam('id')],
      post: endpoint('Bookings & Chat', 'Start, complete, or cancel booking', jsonSchema({ status: { type: 'string', enum: ['in_progress', 'completed', 'cancelled'] }, reason: s }, ['status']), true),
    },
    '/bookings/{id}/history': {
      parameters: [pathParam('id')],
      get: endpoint('Bookings & Chat', 'Get booking timeline events', null, true),
    },
    '/bookings/{id}/messages': {
      parameters: [pathParam('id')],
      get: endpoint('Bookings & Chat', 'Read booking chat messages', null, true),
      post: endpoint('Bookings & Chat', 'Send booking chat message', jsonSchema({ message: s }), true),
    },
    '/bookings/{id}/reviews': {
      parameters: [pathParam('id')],
      post: endpoint('Bookings & Chat', 'Submit rating and review for completed booking', jsonSchema({ rating: { type: 'integer', minimum: 1, maximum: 5 }, reviewText: s }), true),
    },
    '/users/{id}/reviews': {
      parameters: [pathParam('id')],
      get: endpoint('Bookings & Chat', 'List public reviews for a user'),
    },
    '/contact-requests': {
      post: endpoint('Bookings & Chat', 'Send contact request on a skill listing', jsonSchema({ listingId: s, message: s }), true),
    },
    '/contact-requests/{id}/respond': {
      parameters: [pathParam('id')],
      post: endpoint('Bookings & Chat', 'Accept or decline contact request', jsonSchema({ status: { type: 'string', enum: ['accepted', 'declined'] } }), true),
    },
    '/contact-requests/{id}/contact': {
      parameters: [pathParam('id')],
      get: endpoint('Bookings & Chat', 'Reveal contact details after consent', null, true),
    },
    '/activity': {
      get: endpoint('Bookings & Chat', 'Get all your bookings, applications, and contact requests', null, true),
    },
    '/saved': {
      get: endpoint('Availability & Saved', 'List your saved skill listings', null, true),
    },
    '/saved/{id}': {
      parameters: [pathParam('id')],
      post: endpoint('Availability & Saved', 'Bookmark/save a listing', null, true),
      delete: endpoint('Availability & Saved', 'Remove saved listing', null, true),
    },
    '/availability': {
      get: endpoint('Availability & Saved', 'Get weekly availability slots', null, true),
      put: endpoint(
        'Availability & Saved',
        'Replace weekly availability slots',
        jsonSchema({
          enforceSlots: { type:'boolean', description:'Limit worker bookings to weekly slots in India time' },
          slots: {
            type: 'array',
            items: {
              type: 'object',
              required: ['day', 'start', 'end'],
              properties: {
                day: { type: 'integer', minimum: 0, maximum: 6 },
                start: { type: 'string', example: '09:00' },
                end: { type: 'string', example: '17:00' },
              },
            },
          },
        }, ['slots']),
        true
      ),
    },
    '/notifications': {
      get: endpoint('Availability & Saved', 'List notifications', null, true),
    },
    '/notifications/read-all': {
      post: endpoint('Availability & Saved', 'Mark all your notifications as read', null, true),
    },
    '/notifications/{id}/read': {
      parameters: [pathParam('id')],
      post: endpoint('Availability & Saved', 'Mark notification as read', null, true),
    },
    '/blocks': {
      get: endpoint('Availability & Saved', 'List blocked users', null, true),
    },
    '/blocks/{id}': {
      parameters: [pathParam('id')],
      post: endpoint('Availability & Saved', 'Block an account', null, true),
      delete: endpoint('Availability & Saved', 'Unblock an account', null, true),
    },
    '/organizations': {
      get: endpoint('Organizations', 'List organizations you own or belong to', null, true),
      post: endpoint('Organizations', 'Create organization', jsonSchema({ name: s, businessType: s, city: s, description: s }, ['name', 'businessType', 'city']), true),
    },
    '/organizations/{id}': {
      parameters: [pathParam('id')],
      patch: endpoint('Organizations', 'Edit own organization', jsonSchema({ name: s, businessType: s, city: s, description: s }, []), true),
    },
    '/organizations/{id}/members': {
      parameters: [pathParam('id')],
      get: endpoint('Organizations', 'List organization members', null, true),
    },
    '/organizations/{id}/invitations': {
      parameters: [pathParam('id')],
      post: endpoint('Organizations', 'Invite manager or viewer by user ID', jsonSchema({ userId: s, role: { type: 'string', enum: ['manager', 'viewer'] } }, ['userId']), true),
    },
    '/organizations/{id}/members/{userId}': {
      parameters: [pathParam('id'), pathParam('userId')],
      patch: endpoint('Organizations', 'Update member role', jsonSchema({ role: { type: 'string', enum: ['manager', 'viewer'] } }), true),
      delete: endpoint('Organizations', 'Remove member or invitation', null, true),
    },
    '/organization-invitations': {
      get: endpoint('Organizations', 'List your pending organization invitations', null, true),
    },
    '/organization-invitations/{id}/respond': {
      parameters: [pathParam('id')],
      post: endpoint('Organizations', 'Accept or decline organization invitation', jsonSchema({ status: { type: 'string', enum: ['accepted', 'declined'] } }), true),
    },
    '/reports': {
      post: endpoint('Moderation', 'Submit a safety report', jsonSchema({ reason: s, targetType: { type: 'string', enum: ['user', 'listing', 'work_post', 'booking', 'review'] }, targetId: s }), true),
    },
    '/admin/reports': {
      get: {
        ...endpoint('Moderation', 'List safety reports (admin only)', null, true),
        parameters: [{ name: 'status', in: 'query', schema: { type: 'string', enum: ['open', 'resolved', 'dismissed'] } }],
      },
    },
    '/admin/reports/{id}/resolve': {
      parameters: [pathParam('id')],
      post: endpoint('Moderation', 'Resolve or dismiss report (admin only)', jsonSchema({ status: { type: 'string', enum: ['resolved', 'dismissed'] }, note: s, hideTarget:{type:'boolean'} }, ['status','note']), true),
    },
    '/admin/audit': {
      get: endpoint('Moderation', 'List moderation audit logs (admin only)', null, true),
    },
  },
};
