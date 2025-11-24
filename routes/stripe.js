const express = require('express');
const router = express.Router();

// Validate Stripe secret key before initializing
if (!process.env.STRIPE_SECRET_KEY) {
    console.error('ERROR: STRIPE_SECRET_KEY is not set in environment variables');
    console.error('Please create a .env file with your Stripe secret key');
}

// Initialize Stripe client
const stripe = process.env.STRIPE_SECRET_KEY
    ? require('stripe')(process.env.STRIPE_SECRET_KEY)
    : null;

// Middleware to check if Stripe is configured
const checkStripeConfig = (req, res, next) => {
    if (!stripe || !process.env.STRIPE_SECRET_KEY) {
        return res.status(500).json({
            error: 'Stripe is not configured. Please set STRIPE_SECRET_KEY in your .env file',
            hint: 'Get your API key from https://dashboard.stripe.com/apikeys'
        });
    }

    // Check if the key looks valid (starts with sk_test_ or sk_live_)
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key.startsWith('sk_test_') && !key.startsWith('sk_live_')) {
        return res.status(500).json({
            error: 'Invalid Stripe secret key format',
            hint: 'Stripe secret keys should start with sk_test_ (test) or sk_live_ (live)'
        });
    }

    next();
};

// Create Payment Intent
router.post('/create-payment-intent', checkStripeConfig, async (req, res) => {
    try {
        const { amount, currency = 'usd', metadata = {} } = req.body;

        if (!amount || amount <= 0) {
            return res.status(400).json({ error: 'Amount is required and must be greater than 0' });
        }

        // Stripe amounts are in cents, so multiply by 100
        const paymentIntent = await stripe.paymentIntents.create({
            amount: Math.round(amount * 100), // Convert to cents
            currency: currency.toLowerCase(),
            metadata: metadata,
            automatic_payment_methods: {
                enabled: true,

            },
        });

        res.json({
            clientSecret: paymentIntent.client_secret,
            paymentIntentId: paymentIntent.id,
        });
    } catch (error) {
        console.error('Error creating payment intent:', error);

        // Provide more helpful error messages
        if (error.type === 'StripeAuthenticationError') {
            return res.status(401).json({
                error: 'Invalid Stripe API key',
                message: 'Please check your STRIPE_SECRET_KEY in the .env file',
                hint: 'Get your API key from https://dashboard.stripe.com/apikeys'
            });
        }

        res.status(500).json({
            error: error.message,
            type: error.type || 'StripeError'
        });
    }
});

// Retrieve Payment Intent
router.get('/payment-intent/:id', checkStripeConfig, async (req, res) => {
    try {
        const { id } = req.params;
        const paymentIntent = await stripe.paymentIntents.retrieve(id);
        res.json(paymentIntent);
    } catch (error) {
        console.error('Error retrieving payment intent:', error);

        if (error.type === 'StripeAuthenticationError') {
            return res.status(401).json({
                error: 'Invalid Stripe API key',
                message: 'Please check your STRIPE_SECRET_KEY in the .env file',
                hint: 'Get your API key from https://dashboard.stripe.com/apikeys'
            });
        }

        res.status(500).json({
            error: error.message,
            type: error.type || 'StripeError'
        });
    }
});

// Create Checkout Session
router.post('/create-checkout-session', checkStripeConfig, async (req, res) => {
    try {
        const {
            line_items,
            mode = 'payment',
            success_url,
            cancel_url,
            customer_email,
            metadata = {}
        } = req.body;

        if (!line_items || !Array.isArray(line_items) || line_items.length === 0) {
            return res.status(400).json({ error: 'line_items array is required' });
        }

        if (!success_url || !cancel_url) {
            return res.status(400).json({ error: 'success_url and cancel_url are required' });
        }

        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            line_items: line_items.map(item => ({
                price_data: {
                    currency: item.currency || 'usd',
                    product_data: {
                        name: item.name,
                        description: item.description,
                        images: item.images || [],
                    },
                    unit_amount: Math.round((item.price || 0) * 100), // Convert to cents
                },
                quantity: item.quantity || 1,
            })),
            mode: mode,
            success_url: success_url,
            cancel_url: cancel_url,
            customer_email: customer_email,
            metadata: metadata,
        });

        res.json({
            sessionId: session.id,
            url: session.url,
        });
    } catch (error) {
        console.error('Error creating checkout session:', error);

        if (error.type === 'StripeAuthenticationError') {
            return res.status(401).json({
                error: 'Invalid Stripe API key',
                message: 'Please check your STRIPE_SECRET_KEY in the .env file',
                hint: 'Get your API key from https://dashboard.stripe.com/apikeys'
            });
        }

        res.status(500).json({
            error: error.message,
            type: error.type || 'StripeError'
        });
    }
});

// Webhook endpoint (for handling Stripe events)
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    let event;

    try {
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err) {
        console.error('Webhook signature verification failed:', err.message);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Handle the event
    switch (event.type) {
        case 'payment_intent.succeeded':
            const paymentIntent = event.data.object;
            console.log('PaymentIntent was successful!', paymentIntent.id);
            // Handle successful payment (e.g., update database, send confirmation email)
            break;
        case 'payment_intent.payment_failed':
            const failedPayment = event.data.object;
            console.log('PaymentIntent failed!', failedPayment.id);
            // Handle failed payment
            break;
        case 'checkout.session.completed':
            const session = event.data.object;
            console.log('Checkout session completed!', session.id);
            // Handle completed checkout
            break;
        default:
            console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
});

// Create Customer
router.post('/create-customer', checkStripeConfig, async (req, res) => {
    try {
        const { email, name, phone, metadata = {} } = req.body;

        if (!email) {
            return res.status(400).json({ error: 'Email is required' });
        }

        const customer = await stripe.customers.create({
            email: email,
            name: name,
            phone: phone,
            metadata: metadata,
        });

        res.json({
            customerId: customer.id,
            email: customer.email,
            name: customer.name,
        });
    } catch (error) {
        console.error('Error creating customer:', error);

        if (error.type === 'StripeAuthenticationError') {
            return res.status(401).json({
                error: 'Invalid Stripe API key',
                message: 'Please check your STRIPE_SECRET_KEY in the .env file',
                hint: 'Get your API key from https://dashboard.stripe.com/apikeys'
            });
        }

        res.status(500).json({
            error: error.message,
            type: error.type || 'StripeError'
        });
    }
});

// Get Customer
router.get('/customer/:id', checkStripeConfig, async (req, res) => {
    try {
        const { id } = req.params;
        const customer = await stripe.customers.retrieve(id);
        res.json(customer);
    } catch (error) {
        console.error('Error retrieving customer:', error);

        if (error.type === 'StripeAuthenticationError') {
            return res.status(401).json({
                error: 'Invalid Stripe API key',
                message: 'Please check your STRIPE_SECRET_KEY in the .env file',
                hint: 'Get your API key from https://dashboard.stripe.com/apikeys'
            });
        }

        res.status(500).json({
            error: error.message,
            type: error.type || 'StripeError'
        });
    }
});

// Get all payment methods for a customer (optional)
router.get('/payment-methods/:customerId', checkStripeConfig, async (req, res) => {
    try {
        const { customerId } = req.params;
        const paymentMethods = await stripe.paymentMethods.list({
            customer: customerId,
            type: 'card',
        });
        res.json(paymentMethods);
    } catch (error) {
        console.error('Error retrieving payment methods:', error);

        if (error.type === 'StripeAuthenticationError') {
            return res.status(401).json({
                error: 'Invalid Stripe API key',
                message: 'Please check your STRIPE_SECRET_KEY in the .env file',
                hint: 'Get your API key from https://dashboard.stripe.com/apikeys'
            });
        }

        res.status(500).json({
            error: error.message,
            type: error.type || 'StripeError'
        });
    }
});

module.exports = router;

