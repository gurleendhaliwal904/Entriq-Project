
const express = require("express");
const router = express.Router();
const db = require("../config/db.cjs");

// Generate a unique passcode
function generatePassCode() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "PASS-";

  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  return code;
}

// Convert datetime-local into MySQL DATETIME format
function toMySQLDateTime(value) {
  if (!value) return null;

  return value.replace("T", " ") +
    (value.length === 16 ? ":00" : "");
}


// GET: Fetch all passes belonging to one resident
router.get("/:residentId", async (req, res) => {
  try {
    const residentId = req.params.residentId;

    const [rows] = await db.query(
      `SELECT *
       FROM visitor_passes
       WHERE residentId = ?
       ORDER BY id DESC`,
      [residentId]
    );

    res.json(rows);

  } catch (error) {
    console.error("Fetch Visitor Passes Error:", error);

    res.status(500).json({
      error: "Failed to fetch visitor passes"
    });
  }
});


// POST: Generate a visitor pass and add visitor to shared visitors table
router.post("/", async (req, res) => {
  console.log("VISITOR PASS REQUEST:", req.body);
  const {
    residentId,
    residentid,
    visitorName,
    visitorPhone,
    visitorType,
    validFrom,
    validUntil
  } = req.body;

  const activeResidentId = residentId || residentid;

  if (!activeResidentId || !visitorName?.trim() || !visitorPhone?.trim()) {
    return res.status(400).json({
      error: "Resident ID, visitor name and phone number are required"
    });
  }

  const phone = visitorPhone.trim();

  if (!/^[0-9+\-\s]{10,15}$/.test(phone)) {
    return res.status(400).json({
      error: "Please enter a valid visitor phone number"
    });
  }

  if (!validFrom || !validUntil) {
    return res.status(400).json({
      error: "Valid From and Valid Until dates are required"
    });
  }

  const mysqlValidFrom = toMySQLDateTime(validFrom);
  const mysqlValidUntil = toMySQLDateTime(validUntil);

  if (
    !mysqlValidFrom ||
    !mysqlValidUntil ||
    new Date(mysqlValidUntil) <= new Date(mysqlValidFrom)
  ) {
    return res.status(400).json({
      error: "Valid Until must be later than Valid From"
    });
  }

  const passCode = generatePassCode();
  const visitorPurpose = visitorType || "Guest";

  let connection;

  try {
    connection = await db.getConnection();
    const [dbCheck] = await connection.query(
  "SELECT DATABASE() AS db, @@hostname AS host"
);
console.log("POST DATABASE CHECK:", dbCheck);

    await connection.beginTransaction();

    // 1. Verify that the resident exists and get their flat number
    const [residents] = await connection.query(
      `SELECT residentId, unit
       FROM resident
       WHERE residentId = ?`,
      [activeResidentId]
    );

    if (residents.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        error: "Resident not found"
      });
    }

    const flatNumber = residents[0].unit;

    // 2. Insert the pass using the actual visitor_passes columns
    const [passResult] = await connection.query(
      `INSERT INTO visitor_passes
       (residentId, visName, visPhone, passCode, type,
        validFrom, validUpto, status, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Active', NOW())`,
      [
        activeResidentId,
        visitorName.trim(),
        phone,
        passCode,
        visitorPurpose,
        mysqlValidFrom,
        mysqlValidUntil
      ]
    );

    const passId = passResult.insertId;

    // 3. Insert the same visitor into the shared visitors table
    const [visitorResult] = await connection.query(
      `INSERT INTO visitors
       (visitor_name, phone, flat_number, resident_id,
        purpose, passid, passcode, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Expected')`,
      [
        visitorName.trim(),
        phone,
        flatNumber,
        activeResidentId,
        visitorPurpose,
        passId,
        passCode
      ]
    );

    // 4. Commit both inserts together
    await connection.commit();
    const [savedPass] = await connection.query(
  "SELECT * FROM visitor_passes WHERE id = ?",
  [passId]
);

const [savedVisitor] = await connection.query(
  "SELECT * FROM visitors WHERE id = ?",
  [visitorResult.insertId]
);

console.log("SAVED PASS:", savedPass);
console.log("SAVED VISITOR:", savedVisitor);

    res.status(201).json({
      message: "Visitor pass generated successfully",
      id: passId,
      passId,
      visitorId: visitorResult.insertId,
      passCode,
      passcode: passCode,
      visitorName: visitorName.trim(),
      visitorPhone: phone,
      status: "Active"
    });

  } catch (error) {

    if (connection) {
      await connection.rollback();
    }

    console.error("Create Visitor Pass Error:", error);

    res.status(500).json({
      error: "Failed to generate visitor pass",
      details: error.message
    });

  } finally {

    if (connection) {
      connection.release();
    }

  }
});


// PUT: Cancel a visitor pass
router.put("/revoke/:id", async (req, res) => {
  try {
    const passId = req.params.id;

    const [result] = await db.query(
      `UPDATE visitor_passes
       SET status = 'Cancelled'
       WHERE id = ?`,
      [passId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        error: "Visitor pass not found"
      });
    }

    res.json({
      message: "Visitor pass cancelled successfully"
    });

  } catch (error) {
    console.error("Cancel Visitor Pass Error:", error);

    res.status(500).json({
      error: "Failed to cancel visitor pass"
    });
  }
});


module.exports = router;
