import { Router } from "express";
import simpleSchema from "../models/simpleSchema.js";
import mysqlConnection from "../connections/mySql.js";

const router = Router();

// =============================================================================
// TRANSACTIONS ENDPOINTS
// =============================================================================

// GET /transactions - Get transactions for user
router.get("/transactions", async (req, res) => {
  try {
    const userId = parseInt(req.query.user_id) || 1;
    const {
      type: transactionType,
      category,
      startDate,
      endDate,
      limit = 100,
      offset = 0
    } = req.query;

    const transactions = await simpleSchema.getTransactions(userId, {
      type: transactionType,
      category,
      startDate,
      endDate,
      limit: parseInt(limit)
    });

    res.json({
      success: true,
      data: transactions
    });
  } catch (error) {
    console.error("Error fetching transactions:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch transactions"
    });
  }
});

// POST /transactions - Add new transaction
router.post("/transactions", async (req, res) => {
  try {
    const transactionData = req.body;
    
    // Validate required fields
    if (!transactionData.amount || !transactionData.description || !transactionData.type) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: amount, description, or type"
      });
    }

    // Add transaction using simpleSchema
    const newTransactionId = await simpleSchema.addTransaction({
      userId: transactionData.user_id || 1,
      type: transactionData.type,
      amount: Math.abs(parseFloat(transactionData.amount)),
      description: transactionData.description,
      category: transactionData.category || 'Others',
      paymentMethod: transactionData.payment_method || 'Cash',
      incomeSource: transactionData.income_source || 'Other',
      date: transactionData.date || new Date().toISOString().split('T')[0],
      notes: transactionData.notes || null
    });

    // Fetch the created transaction to return it
    const conn = await mysqlConnection.getConnection();
    try {
      const [rows] = await conn.query("SELECT * FROM transactions WHERE id = ?", [newTransactionId]);
      const createdTransaction = rows[0];
      
      res.status(201).json({
        success: true,
        data: createdTransaction,
        message: "Transaction added successfully"
      });
    } finally {
      conn.release();
    }

  } catch (error) {
    console.error("Error adding transaction:", error);
    res.status(500).json({
      success: false,
      error: "Failed to add transaction",
      details: error.message
    });
  }
});

// PUT /transactions/:id - Update transaction
router.put("/transactions/:id", async (req, res) => {
  try {
    const transactionId = parseInt(req.params.id);
    const updates = req.body;
    const userId = updates.user_id || 1;

    const conn = await mysqlConnection.getConnection();
    try {
      // Check if transaction exists
      const [existing] = await conn.query(
        "SELECT * FROM transactions WHERE id = ? AND user_id = ?", 
        [transactionId, userId]
      );

      if (existing.length === 0) {
        return res.status(404).json({
          success: false,
          error: "Transaction not found"
        });
      }

      // Update transaction
      const [result] = await conn.query(`
        UPDATE transactions SET 
          type = COALESCE(?, type),
          amount = COALESCE(?, amount),
          description = COALESCE(?, description),
          category = COALESCE(?, category),
          payment_method = COALESCE(?, payment_method),
          income_source = COALESCE(?, income_source),
          date = COALESCE(?, date),
          notes = COALESCE(?, notes),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
      `, [
        updates.type || null,
        updates.amount ? Math.abs(parseFloat(updates.amount)) : null,
        updates.description || null,
        updates.category || null,
        updates.payment_method || null,
        updates.income_source || null,
        updates.date || null,
        updates.notes || null,
        transactionId,
        userId
      ]);

      // Fetch updated transaction
      const [updatedRows] = await conn.query("SELECT * FROM transactions WHERE id = ?", [transactionId]);
      
      res.json({
        success: true,
        data: updatedRows[0],
        message: "Transaction updated successfully"
      });
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error("Error updating transaction:", error);
    res.status(500).json({
      success: false,
      error: "Failed to update transaction"
    });
  }
});

// DELETE /transactions/:id - Delete transaction
router.delete("/transactions/:id", async (req, res) => {
  try {
    const transactionId = parseInt(req.params.id);
    const userId = 1; // Default user for now

    const conn = await mysqlConnection.getConnection();
    try {
      const [result] = await conn.query(
        "DELETE FROM transactions WHERE id = ? AND user_id = ?", 
        [transactionId, userId]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({
          success: false,
          error: "Transaction not found"
        });
      }

      res.json({
        success: true,
        message: "Transaction deleted successfully"
      });
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error("Error deleting transaction:", error);
    res.status(500).json({
      success: false,
      error: "Failed to delete transaction"
    });
  }
});

// =============================================================================
// CATEGORIES ENDPOINTS
// =============================================================================

// GET /categories - Get all categories
router.get("/categories", async (req, res) => {
  try {
    const categories = await simpleSchema.getCategories();
    res.json({
      success: true,
      data: categories
    });
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch categories"
    });
  }
});

// POST /categories - Add new category
router.post("/categories", async (req, res) => {
  try {
    const categoryData = req.body;
    
    // Validate required fields
    if (!categoryData.name || !categoryData.type) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: name and type"
      });
    }

    const conn = await mysqlConnection.getConnection();
    try {
      // Check if category already exists
      const [existing] = await conn.query("SELECT * FROM categories WHERE name = ?", [categoryData.name]);
      
      if (existing.length > 0) {
        return res.status(400).json({
          success: false,
          error: "Category with this name already exists"
        });
      }

      // Insert new category
      const [result] = await conn.query(`
        INSERT INTO categories (name, type, icon, color) 
        VALUES (?, ?, ?, ?)
      `, [
        categoryData.name,
        categoryData.type,
        categoryData.icon || '📁',
        categoryData.color || '#6366f1'
      ]);

      // Fetch the created category
      const [newCategory] = await conn.query("SELECT * FROM categories WHERE id = ?", [result.insertId]);
      
      res.status(201).json({
        success: true,
        data: newCategory[0],
        message: "Category added successfully"
      });
    } finally {
      conn.release();
    }

  } catch (error) {
    console.error("Error adding category:", error);
    res.status(500).json({
      success: false,
      error: "Failed to add category",
      details: error.message
    });
  }
});

// PUT /categories/:id - Update category
router.put("/categories/:id", async (req, res) => {
  try {
    const categoryId = parseInt(req.params.id);
    const updates = req.body;

    const conn = await mysqlConnection.getConnection();
    try {
      // Check if category exists
      const [existing] = await conn.query("SELECT * FROM categories WHERE id = ?", [categoryId]);
      
      if (existing.length === 0) {
        return res.status(404).json({
          success: false,
          error: "Category not found"
        });
      }

      // Update category
      const [result] = await conn.query(`
        UPDATE categories SET 
          name = COALESCE(?, name),
          type = COALESCE(?, type),
          icon = COALESCE(?, icon),
          color = COALESCE(?, color)
        WHERE id = ?
      `, [
        updates.name || null,
        updates.type || null,
        updates.icon || null,
        updates.color || null,
        categoryId
      ]);

      // Fetch updated category
      const [updatedCategory] = await conn.query("SELECT * FROM categories WHERE id = ?", [categoryId]);
      
      res.json({
        success: true,
        data: updatedCategory[0],
        message: "Category updated successfully"
      });
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error("Error updating category:", error);
    res.status(500).json({
      success: false,
      error: "Failed to update category"
    });
  }
});

// DELETE /categories/:id - Delete category
router.delete("/categories/:id", async (req, res) => {
  try {
    const categoryId = parseInt(req.params.id);

    const conn = await mysqlConnection.getConnection();
    try {
      const [result] = await conn.query("DELETE FROM categories WHERE id = ?", [categoryId]);

      if (result.affectedRows === 0) {
        return res.status(404).json({
          success: false,
          error: "Category not found"
        });
      }

      res.json({
        success: true,
        message: "Category deleted successfully"
      });
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error("Error deleting category:", error);
    res.status(500).json({
      success: false,
      error: "Failed to delete category"
    });
  }
});

export default router;
