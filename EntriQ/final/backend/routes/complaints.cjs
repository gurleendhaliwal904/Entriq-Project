
const express = require("express");
const router = express.Router();
const db = require("../config/db.cjs");

// Get all complaints
router.get("/", async (req, res) => {
  try {
    const [results] = await db.query(
      "SELECT * FROM complaints ORDER BY created_at DESC"
    );

    res.json(results);
  } catch (err) {
    console.error("Failed to fetch complaints:", err);

    res.status(500).json({
      message: "Failed to fetch complaints"
    });
  }
});

// Add a new complaint
router.post("/", async (req, res) => {
  const { resident_name, flat_no, description, category } = req.body;

  if (
    !resident_name?.trim() ||
    !flat_no?.trim() ||
    !description?.trim() ||
    !category?.trim()
  ) {
    return res.status(400).json({
      message: "Name, flat number, description and category are required"
    });
  }

  try {
    const [result] = await db.query(
      `INSERT INTO complaints
       (resident_name, flat_no, description, category)
       VALUES (?, ?, ?, ?)`,
      [
        resident_name.trim(),
        flat_no.trim().toUpperCase(),
        description.trim(),
        category.trim()
      ]
    );

    res.status(201).json({
      message: "Complaint added successfully",
      id: result.insertId
    });

  } catch (err) {
    console.error("Failed to add complaint:", err);

    res.status(500).json({
      message: "Failed to add complaint"
    });
  }
});

// Resolve a complaint
router.patch("/:id/resolve", async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await db.query(
      `UPDATE complaints
       SET status = 'Resolved'
       WHERE id = ? AND status = 'Pending'`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Pending complaint not found"
      });
    }

    res.json({
      message: "Complaint resolved successfully"
    });

  } catch (err) {
    console.error("Failed to resolve complaint:", err);

    res.status(500).json({
      message: "Failed to resolve complaint"
    });
  }
});

// Delete a complaint
router.delete("/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await db.query(
      "DELETE FROM complaints WHERE id = ?",
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Complaint not found"
      });
    }

    res.json({
      message: "Complaint deleted successfully"
    });

  } catch (err) {
    console.error("Failed to delete complaint:", err);

    res.status(500).json({
      message: "Failed to delete complaint"
    });
  }
});

module.exports = router;
