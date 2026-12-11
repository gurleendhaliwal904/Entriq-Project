
const express = require("express");
const router = express.Router();
const db = require("../config/db.cjs");

// GET /api/guard/dashboard
router.get("/dashboard", async (req, res) => {
  try {
    const [[pendingResult]] = await db.query(
      "SELECT COUNT(*) AS count FROM visitors WHERE status = 'Expected'"
    );

    const [[vehicleResult]] = await db.query(
      "SELECT COUNT(DISTINCT vehicle_number) AS count FROM visitors WHERE vehicle_number IS NOT NULL AND vehicle_number != ''"
    );

    res.json({
      pendingVisitors: pendingResult.count,
      totalVehicles: vehicleResult.count,
    });
  } catch (error) {
    console.error("Guard dashboard error:", error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/guard/verify-qr
router.post("/verify-qr", async (req, res) => {
  try {
    const code = String(req.body.qr || "").trim().toUpperCase();

    if (!code) {
      return res.status(400).json({
        verified: false,
        message: "Please provide a pass code.",
      });
    }

    const [rows] = await db.query(
      `SELECT
          v.id,
          v.visitor_name,
          v.phone,
          v.flat_number,
          v.purpose,
          v.passcode,
          v.status AS visitor_status,
          vp.status AS pass_status,
          vp.validFrom,
          vp.validUpto
       FROM visitors v
       INNER JOIN visitor_passes vp ON v.passid = vp.id
       WHERE UPPER(v.passcode) = ?
       LIMIT 1`,
      [code]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        verified: false,
        message: "Visitor pass not found.",
      });
    }

    const visitor = rows[0];

    if (
  visitor.pass_status !== "Active" ||
  !["Expected", "Entered"].includes(visitor.visitor_status)
) {
      return res.status(400).json({
        verified: false,
        message: `Pass is not available for entry. Current status: ${visitor.visitor_status}.`,
      });
    }

    const now = new Date();
    const validFrom = new Date(visitor.validFrom);
    const validUpto = new Date(visitor.validUpto);

    if (now < validFrom || now > validUpto) {
      return res.status(400).json({
        verified: false,
        message: "This visitor pass is outside its valid time.",
      });
    }

    res.json({
      verified: true,
      visitor: {
        id: visitor.id,
        name: visitor.visitor_name,
        phone: visitor.phone,
        flat: visitor.flat_number,
        purpose: visitor.purpose,
        passCode: visitor.passcode,
        status: visitor.visitor_status,
        validFrom: visitor.validFrom,
        validUntil: visitor.validUpto,
      },
    });
  } catch (error) {
    console.error("QR verification error:", error);
    res.status(500).json({
      verified: false,
      message: error.message,
    });
  }
});

module.exports = router;
