const express = require('express');
const cors = require('cors');
require('dotenv').config();

const stripeRoutes = require('./routes/stripe');

const app = express();
const PORT = process.env.PORT || 3000;

// Validate environment variables
if (!process.env.STRIPE_SECRET_KEY) {
    console.error('⚠️  ERROR: STRIPE_SECRET_KEY is not set in environment variables');
    console.error('Please create a .env file in the root directory with:');
    console.error('STRIPE_SECRET_KEY=sk_test_your_key_here');
    console.error('Get your API key from: https://dashboard.stripe.com/apikeys');
} else {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key.startsWith('sk_test_') && !key.startsWith('sk_live_')) {
        console.warn('⚠️  Warning: STRIPE_SECRET_KEY format looks invalid');
        console.warn('Stripe keys should start with sk_test_ (test) or sk_live_ (live)');
    } else {
        console.log('✅ Stripe API key configured');
    }
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.get('/', (req, res) => {
  res.json({ 
    message: 'Stripe Backend API is running!',
    version: '1.0.0',
    endpoints: {
      health: '/api/health',
      createPaymentIntent: '/api/stripe/create-payment-intent',
      createCheckoutSession: '/api/stripe/create-checkout-session',
      webhook: '/api/stripe/webhook'
    }
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

app.use('/api/stripe', stripeRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: {
      message: err.message || 'Internal Server Error',
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.listen(PORT, () => {
  console.log(`\n🚀 Server is running on http://localhost:${PORT}`);
  console.log(`📋 API endpoints available at http://localhost:${PORT}/api/stripe\n`);
});

module.exports = app;

