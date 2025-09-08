import mysqlConnection from "../connections/mySql.js";

// =============================================================================
// SIMPLE & CLEAN DATABASE SCHEMA FOR EXPENSE TRACKER
// =============================================================================

// Users table - Keep it simple
const usersTableSchema = `
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  name VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX idx_users_email (email),
  INDEX idx_users_username (username)
);
`;

// Transactions table - All-in-one for expenses and income
const transactionsTableSchema = `
CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL DEFAULT 1,
  type ENUM('income', 'expense') NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  description VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  payment_method VARCHAR(100),
  income_source VARCHAR(100),
  date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_transactions_user (user_id),
  INDEX idx_transactions_type (type),
  INDEX idx_transactions_date (date),
  INDEX idx_transactions_category (category),
  INDEX idx_transactions_user_date (user_id, date)
);
`;

// Categories table - Simple predefined categories
const categoriesTableSchema = `
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  type ENUM('income', 'expense', 'both') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  INDEX idx_categories_type (type),
  INDEX idx_categories_name (name)
);
`;

// Default categories data
const defaultCategories = [
  // Expense categories
  { name: 'Food', type: 'expense' },
  { name: 'Transport', type: 'expense' },
  { name: 'Shopping', type: 'expense' },
  { name: 'Entertainment', type: 'expense' },
  { name: 'Healthcare', type: 'expense' },
  { name: 'Education', type: 'expense' },
  { name: 'Utilities', type: 'expense' },
  { name: 'Travel', type: 'expense' },
  { name: 'Personal Care', type: 'expense' },
  { name: 'Others', type: 'expense' },
  
  // Income categories
  { name: 'Salary', type: 'income' },
  { name: 'Freelance', type: 'income' },
  { name: 'Business', type: 'income' },
  { name: 'Investment', type: 'income' },
  { name: 'Gift', type: 'income' },
  { name: 'Other Income', type: 'income' }
];

// =============================================================================
// INITIALIZATION FUNCTIONS
// =============================================================================

export async function initSimpleTables() {
  const conn = await mysqlConnection.getConnection();
  try {
    console.log('Creating simple database schema...');
    
    // Create tables in order
    await conn.query(usersTableSchema);
    console.log('✓ Users table created');
    
    await conn.query(categoriesTableSchema);
    console.log('✓ Categories table created');
    
    await conn.query(transactionsTableSchema);
    console.log('✓ Transactions table created');
    
    console.log('Simple schema created successfully!');
    
  } catch (error) {
    console.error('Error creating tables:', error);
    throw error;
  } finally {
    conn.release();
  }
}

export async function insertSimpleDefaultData() {
  const conn = await mysqlConnection.getConnection();
  try {
    console.log('Inserting default data...');
    
    // Insert default categories
    for (const category of defaultCategories) {
      await conn.query(
        `INSERT IGNORE INTO categories (name, type) VALUES (?, ?)`,
        [category.name, category.type]
      );
    }
    console.log('✓ Default categories inserted');
    
    // Create default user if none exists
    const [existingUsers] = await conn.query('SELECT COUNT(*) as count FROM users');
    if (existingUsers[0].count === 0) {
      await conn.query(
        `INSERT INTO users (username, email, name) VALUES (?, ?, ?)`,
        ['user', 'user@example.com', 'Default User']
      );
      console.log('✓ Default user created');
    }
    
    console.log('Default data insertion completed!');
    
  } catch (error) {
    console.error('Error inserting default data:', error);
    throw error;
  } finally {
    conn.release();
  }
}

// =============================================================================
// SIMPLE MIGRATION FROM OLD SCHEMA
// =============================================================================

export async function migrateToSimpleSchema() {
  const conn = await mysqlConnection.getConnection();
  try {
    console.log('Migrating to simple schema...');
    
    // Check if old expenses table exists
    const [oldTables] = await conn.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name = 'expenses'
    `);
    
    if (oldTables.length > 0) {
      // Backup old data
      await conn.query(`CREATE TABLE IF NOT EXISTS expenses_old_backup AS SELECT * FROM expenses`);
      console.log('✓ Old expenses backed up');
      
      // Get old expenses
      const [oldExpenses] = await conn.query('SELECT * FROM expenses_old_backup');
      
      // Migrate to new transactions table
      for (const expense of oldExpenses) {
        const transactionType = expense.amount < 0 ? 'expense' : 'income';
        const amount = Math.abs(expense.amount);
        
        await conn.query(`
          INSERT INTO transactions (
            user_id, type, amount, description, category, 
            payment_method, date, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          expense.user_id || 1,
          transactionType,
          amount,
          expense.description || 'Transaction',
          expense.category || 'Others',
          expense.payment_method || 'Cash',
          expense.date,
          expense.date_created || new Date()
        ]);
      }
      
      console.log(`✓ ${oldExpenses.length} transactions migrated`);
      
      // Drop old tables
      await conn.query('DROP TABLE expenses');
      console.log('✓ Old expenses table removed');
    }
    
  } catch (error) {
    console.error('Error during migration:', error);
    throw error;
  } finally {
    conn.release();
  }
}

// =============================================================================
// SIMPLE DATABASE OPERATIONS
// =============================================================================

export async function addTransaction({
  userId = 1,
  type,
  amount,
  description,
  category,
  paymentMethod,
  incomeSource,
  date,
  notes
}) {
  const conn = await mysqlConnection.getConnection();
  try {
    const [result] = await conn.query(`
      INSERT INTO transactions (
        user_id, type, amount, description, category, 
        payment_method, income_source, date, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      userId,
      type,
      Math.abs(amount), // Always store positive
      description,
      category,
      type === 'expense' ? paymentMethod : null,
      type === 'income' ? incomeSource : null,
      date,
      notes
    ]);
    
    return result.insertId;
  } finally {
    conn.release();
  }
}

export async function getTransactions(userId = 1, options = {}) {
  const conn = await mysqlConnection.getConnection();
  try {
    const {
      type = null,
      startDate = null,
      endDate = null,
      category = null,
      limit = 100
    } = options;
    
    let query = `
      SELECT * FROM transactions 
      WHERE user_id = ?
    `;
    const params = [userId];
    
    if (type) {
      query += ' AND type = ?';
      params.push(type);
    }
    
    if (startDate) {
      query += ' AND date >= ?';
      params.push(startDate);
    }
    
    if (endDate) {
      query += ' AND date <= ?';
      params.push(endDate);
    }
    
    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }
    
    query += ' ORDER BY date DESC, created_at DESC LIMIT ?';
    params.push(limit);
    
    const [rows] = await conn.query(query, params);
    return rows;
  } finally {
    conn.release();
  }
}

export async function getAnalytics(userId = 1, options = {}) {
  const conn = await mysqlConnection.getConnection();
  try {
    const {
      startDate = null,
      endDate = null
    } = options;
    
    let query = `
      SELECT 
        type,
        category,
        COUNT(*) as count,
        SUM(amount) as total,
        AVG(amount) as average
      FROM transactions 
      WHERE user_id = ?
    `;
    const params = [userId];
    
    if (startDate) {
      query += ' AND date >= ?';
      params.push(startDate);
    }
    
    if (endDate) {
      query += ' AND date <= ?';
      params.push(endDate);
    }
    
    query += ' GROUP BY type, category ORDER BY total DESC';
    
    const [rows] = await conn.query(query, params);
    
    // Calculate summary
    let totalIncome = 0, totalExpenses = 0;
    const categories = {};
    
    rows.forEach(row => {
      if (row.type === 'income') {
        totalIncome += parseFloat(row.total);
      } else {
        totalExpenses += parseFloat(row.total);
      }
      
      categories[row.category] = {
        type: row.type,
        count: row.count,
        total: parseFloat(row.total),
        average: parseFloat(row.average)
      };
    });
    
    return {
      summary: {
        totalIncome,
        totalExpenses,
        netBalance: totalIncome - totalExpenses,
        transactionCount: rows.reduce((sum, row) => sum + row.count, 0)
      },
      categoryBreakdown: categories
    };
  } finally {
    conn.release();
  }
}

export async function getCategories() {
  const conn = await mysqlConnection.getConnection();
  try {
    const [rows] = await conn.query('SELECT * FROM categories ORDER BY type, name');
    return rows;
  } finally {
    conn.release();
  }
}

export async function getSimpleStats() {
  const conn = await mysqlConnection.getConnection();
  try {
    const stats = {};
    
    const tables = ['users', 'categories', 'transactions'];
    
    for (const table of tables) {
      const [result] = await conn.query(`SELECT COUNT(*) as count FROM ${table}`);
      stats[table] = result[0].count;
    }
    
    return stats;
  } finally {
    conn.release();
  }
}

export default {
  initSimpleTables,
  insertSimpleDefaultData,
  migrateToSimpleSchema,
  addTransaction,
  getTransactions,
  getAnalytics,
  getCategories,
  getSimpleStats
};
