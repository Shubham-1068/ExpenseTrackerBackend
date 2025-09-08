#!/usr/bin/env node

import simpleSchema from '../models/simpleSchema.js';

async function runSimpleMigration() {
  console.log('🚀 Starting Simple Database Migration...\n');
  
  try {
    // Step 1: Create simple tables
    console.log('📋 Step 1: Creating simple database schema...');
    await simpleSchema.initSimpleTables();
    console.log('✅ Simple schema created!\n');
    
    // Step 2: Insert default data
    console.log('📊 Step 2: Inserting default data...');
    await simpleSchema.insertSimpleDefaultData();
    console.log('✅ Default data inserted!\n');
    
    // Step 3: Migrate existing data
    console.log('🔄 Step 3: Migrating existing data...');
    await simpleSchema.migrateToSimpleSchema();
    console.log('✅ Data migration completed!\n');
    
    // Step 4: Show statistics
    console.log('📈 Database statistics:');
    const stats = await simpleSchema.getSimpleStats();
    console.table(stats);
    
    console.log('\n🎉 Simple migration completed successfully!');
    console.log('\n📋 New Database Structure:');
    console.log('   - users (3 fields)');
    console.log('   - categories (5 fields)'); 
    console.log('   - transactions (11 fields)');
    console.log('\n✨ Clean, simple, and efficient!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

runSimpleMigration();
