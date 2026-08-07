// routes/webhooks.js
// Flutterwave webhook receiver.
// Mounted at /api/webhooks (no body-parser for the whole app).
// We need the RAW body for signature verification, so this router
// uses express.raw() on this specific path.

const express = require('express');

// Use mock payment service if FLW_SECRET_KEY is not configured
const useMockPayment = !process.env.FLW_SECRET_KEY || process.env.FLW_SECRET_KEY.includes('replace_me');
const flw = useMockPayment ? require('../services/mockPayment') : require('../services/flutterwave');
const Order = require('../models/Order');
const Artwork = require('../models/Artwork');
const Notification = require('../models/Notification');
const User = require('../models/User');

const router = express.Router();

router.post(
  '/flutterwave',
  express.raw({ type: '*/*', limit: '1mb' }),
  async (req, res) => {
    const sig = req.header('verifi-hash') || req.header('Verifi-Hash');
    if (!flw.verifyWebhookSignature(sig)) {
      // eslint-disable-next-line no-console
      console.warn('[webhook] invalid signature');
      return res.status(401).json({ error: 'invalid signature' });
    }

    let payload;
    try {
      payload = JSON.parse(req.body.toString('utf8'));
    } catch (e) {
      return res.status(400).json({ error: 'invalid json' });
    }

    const event = payload && payload.event;
    const data = payload && payload.data;
    const txRef = data && (data.tx_ref || (data.meta && data.meta.tx_ref));
    const flwId = data && data.id;

    // eslint-disable-next-line no-console
    console.log(`[webhook] event=${event} txRef=${txRef} flwId=${flwId} status=${data && data.status}`);

    try {
      if (event === 'charge.completed' && data.status === 'successful') {
        const order = await Order.findOne({ txRef });
        if (order && order.status !== 'completed') {
          order.status = 'completed';
          order.completedAt = new Date();
          if (flwId) order.flwRef = String(flwId);
          await order.save();
          await Artwork.updateOne({ _id: order.artworkId, sold: false }, { sold: true });

          try {
            const art = await Artwork.findById(order.artworkId);
            const buyer = await User.findById(order.buyerId);
            const artTitle = art ? art.title : 'Artwork';
            const buyerUsername = buyer ? buyer.username : 'someone';

            // Notify buyer
            await Notification.create({
              userId: order.buyerId,
              type: 'order_completed',
              title: 'Payment Successful',
              message: `Your payment of RWF ${order.amount.toLocaleString()} for "${artTitle}" was successful!`,
              link: `/order/${order._id}`,
            });

            // Notify artist
            await Notification.create({
              userId: order.artistId,
              type: 'order_completed',
              title: 'Artwork Sold!',
              message: `Congratulations! "${artTitle}" has been sold to @${buyerUsername} for RWF ${order.amount.toLocaleString()}.`,
              link: `/order/${order._id}`,
            });
          } catch (nErr) {
            console.error('[webhook] notification error', nErr.message);
          }
        }
      } else if (event === 'charge.failed' || (event === 'charge.completed' && data.status === 'failed')) {
        const order = await Order.findOne({ txRef });
        if (order && order.status !== 'failed') {
          order.status = 'failed';
          order.errorMessage = (data && data.processor_response) || 'payment failed';
          if (flwId) order.flwRef = String(flwId);
          await order.save();

          try {
            const art = await Artwork.findById(order.artworkId);
            const artTitle = art ? art.title : 'Artwork';

            // Notify buyer
            await Notification.create({
              userId: order.buyerId,
              type: 'order_failed',
              title: 'Payment Failed',
              message: `The payment for "${artTitle}" failed: ${order.errorMessage}.`,
              link: `/order/${order._id}`,
            });
          } catch (nErr) {
            console.error('[webhook] notification error', nErr.message);
          }
        }
      } else if (event === 'charge.cancelled' || event === 'charge.refunded') {
        const order = await Order.findOne({ txRef });
        if (order) {
          order.status = 'cancelled';
          await order.save();
        }
      }
      // Always 200 quickly so Flutterwave doesn't retry endlessly.
      return res.sendStatus(200);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[webhook] handler error', err.message);
      return res.sendStatus(200);
    }
  }
);

module.exports = router;
