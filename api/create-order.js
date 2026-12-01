const Razorpay = require("razorpay");

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

module.exports = async (req, res) => {
  // Allow CORS from Flutter
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { bookingId, totalAmount, ownerAccountId } = req.body;

    if (!bookingId || !totalAmount || !ownerAccountId) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Calculate 95.5% Owner Share & 4.5% Platform Commission (in paise)
    const totalPaise = Math.round(Number(totalAmount) * 100);
    const ownerSharePaise = Math.round(totalPaise * 0.955);
    const platformFeePaise = totalPaise - ownerSharePaise;

    const order = await razorpay.orders.create({
      amount: totalPaise,
      currency: "INR",
      receipt: `rcpt_${bookingId.slice(0, 12)}`,
      transfers: [
        {
          account: ownerAccountId,
          amount: ownerSharePaise,
          currency: "INR",
          on_hold: 0,
          notes: {
            booking_id: bookingId,
            split: "95.5_owner_4.5_platform",
          },
        },
      ],
    });

    return res.status(200).json({
      orderId: order.id,
      amount: totalPaise,
      currency: "INR",
      keyId: process.env.RAZORPAY_KEY_ID,
      ownerPayoutAmount: ownerSharePaise / 100,
      platformFee: platformFeePaise / 100,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};