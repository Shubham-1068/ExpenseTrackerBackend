#!/usr/bin/env node

import mysqlConnection from '../connections/mySql.js';

async function removeIconColorColumns() {
  console.log('🧹 Starting cleanup: Removing icon and color columns from categories table...\n');
  
  const conn = await mysqlConnection.getConnection();
  try {
    // Check if columns exist before trying to drop them
    const [columns] = await conn.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'categories' 
        AND COLUMN_NAME IN ('icon', 'color')
    `);
    
    if (columns.length === 0) {
      console.log('✅ No icon or color columns found. Database is already clean!');
      return;
    }
    
    console.log(`📋 Found ${columns.length} columns to remove:`, columns.map(c => c.COLUMN_NAME));
    
    // Remove icon column if it exists
    if (columns.some(c => c.COLUMN_NAME === 'icon')) {
      console.log('🗑️ Removing icon column...');
      await conn.query('ALTER TABLE categories DROP COLUMN icon');
      console.log('✅ Icon column removed');
    }
    
    // Remove color column if it exists
    if (columns.some(c => c.COLUMN_NAME === 'color')) {
      console.log('🗑️ Removing color column...');
      await conn.query('ALTER TABLE categories DROP COLUMN color');
      console.log('✅ Color column removed');
    }
    
    // Show updated table structure
    console.log('\n📊 Updated categories table structure:');
    const [tableStructure] = await conn.query('DESCRIBE categories');
    console.table(tableStructure.map(col => ({
      Field: col.Field,
      Type: col.Type,
      Null: col.Null,
      Key: col.Key,
      Default: col.Default
    })));
    
    console.log('\n🎉 Database cleanup completed successfully!');
    console.log('✨ Categories table is now clean and optimized!');
    
  } catch (error) {
    console.error('❌ Cleanup failed:', error);
    process.exit(1);
  } finally {
    conn.release();
  }
}

removeIconColorColumns();
