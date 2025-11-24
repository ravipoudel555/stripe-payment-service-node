# Stripe Backend API

A Node.js backend server for handling Stripe payments with Express.js.

## Features

- Create Payment Intents for one-time payments
- Create Checkout Sessions for Stripe-hosted checkout pages
- Webhook handling for Stripe events
- Retrieve payment information
- Error handling middleware
- CORS enabled for frontend integration

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- Stripe account with API keys

## Installation

1. Clone the repository and navigate to the project directory:
```bash
cd stripe-backend
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the root directory:
```bash
cp .env.example .env
```

4. Add your Stripe API keys to the `.env` file:
```
PORT=3000
NODE_ENV=development
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key_here
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret_here
```

You can find your Stripe API keys in the [Stripe Dashboard](https://dashboard.stripe.com/apikeys).

## Running the Server

Start the server:
```bash
npm start
```

The server will run on `http://localhost:3000` (or the PORT specified in your `.env` file).

## API Endpoints

### Base URL
```
http://localhost:3000
```

### 1. Create Payment Intent
**POST** `/api/stripe/create-payment-intent`

Create a payment intent for one-time payments.

**Request Body:**
```json
{
  "amount": 100.00,
  "currency": "usd",
  "metadata": {
    "orderId": "12345"
  }
}
```

**Response:**
```json
{
  "clientSecret": "pi_xxx_secret_xxx",
  "paymentIntentId": "pi_xxx"
}
```

### 2. Retrieve Payment Intent
**GET** `/api/stripe/payment-intent/:id`

Get details of a payment intent by ID.

### 3. Create Checkout Session
**POST** `/api/stripe/create-checkout-session`

Create a Stripe Checkout session for hosted checkout pages.

**Request Body:**
```json
{
  "line_items": [
    {
      "name": "Product Name",
      "description": "Product Description",
      "price": 100.00,
      "currency": "usd",
      "quantity": 1,
      "images": ["https://example.com/image.jpg"]
    }
  ],
  "mode": "payment",
  "success_url": "https://yoursite.com/success",
  "cancel_url": "https://yoursite.com/cancel",
  "customer_email": "customer@example.com",
  "metadata": {
    "orderId": "12345"
  }
}
```

**Response:**
```json
{
  "sessionId": "cs_test_xxx",
  "url": "https://checkout.stripe.com/pay/cs_test_xxx"
}
```

### 4. Webhook Endpoint
**POST** `/api/stripe/webhook`

Handle Stripe webhook events. Make sure to configure the webhook URL in your Stripe Dashboard.

**Note:** For local development, use [Stripe CLI](https://stripe.com/docs/stripe-cli) to forward webhooks:
```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

### 5. Get Payment Methods
**GET** `/api/stripe/payment-methods/:customerId`

Retrieve all payment methods for a customer.

## Testing with Stripe CLI

For local webhook testing, install and use Stripe CLI:

1. Install Stripe CLI: https://stripe.com/docs/stripe-cli
2. Login: `stripe login`
3. Forward webhooks: `stripe listen --forward-to localhost:3000/api/stripe/webhook`
4. The CLI will provide a webhook signing secret - add it to your `.env` file

## Frontend Integration

### Using Payment Intent (Stripe Elements)

1. Create a payment intent from your frontend:
```javascript
const response = await fetch('http://localhost:3000/api/stripe/create-payment-intent', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ amount: 100.00 })
});
const { clientSecret } = await response.json();
```

2. Use the `clientSecret` with Stripe.js on your frontend to confirm the payment.

### Using Checkout Session

1. Create a checkout session:
```javascript
const response = await fetch('http://localhost:3000/api/stripe/create-checkout-session', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    line_items: [...],
    success_url: 'https://yoursite.com/success',
    cancel_url: 'https://yoursite.com/cancel'
  })
});
const { url } = await response.json();
```

2. Redirect the user to the `url` to complete payment.

## Environment Variables

- `PORT` - Server port (default: 3000)
- `NODE_ENV` - Environment (development/production)
- `STRIPE_SECRET_KEY` - Your Stripe secret key (starts with `sk_test_` or `sk_live_`)
- `STRIPE_WEBHOOK_SECRET` - Webhook signing secret from Stripe Dashboard or CLI

## Security Notes

- Never commit your `.env` file to version control
- Use test keys for development and live keys only in production
- Always verify webhook signatures in production
- Use HTTPS in production
- Validate and sanitize all user inputs

## License

ISC

