import mysql from 'mysql2/promise';
import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

async function run() {
  try {
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      port: process.env.DB_PORT || 3306,
      multipleStatements: true
    });
    
    const dbName = process.env.DB_NAME || 'hooks_knots';
    console.log('Creating database ' + dbName);
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\`;`);
    await connection.query(`USE \`${dbName}\`;`);
    
    console.log('Loading schema.sql...');
    const schema = await fs.readFile('../database/schema.sql', 'utf8');
    await connection.query(schema);
    
    console.log('Loading seed.sql...');
    const seed = await fs.readFile('../database/seed.sql', 'utf8');
    await connection.query(seed);
    
    console.log('Loading migrate_phase6.sql...');
    const migrate = await fs.readFile('../database/migrate_phase6.sql', 'utf8');
    await connection.query(migrate);

    console.log('Loading migrate_upi_manual.sql...');
    const migrateUpi = await fs.readFile('../database/migrate_upi_manual.sql', 'utf8');
    await connection.query(migrateUpi);

    console.log('Loading migrate_upi_dynamic_intent.sql...');
    const migrateUpiDynamic = await fs.readFile('../database/migrate_upi_dynamic_intent.sql', 'utf8');
    await connection.query(migrateUpiDynamic);

    console.log('Loading migrate_phase7_features.sql...');
    const migratePhase7 = await fs.readFile('../database/migrate_phase7_features.sql', 'utf8');
    await connection.query(migratePhase7);

    console.log('Loading migrate_category_image.sql...');
    const migrateCategoryImage = await fs.readFile('../database/migrate_category_image.sql', 'utf8');
    await connection.query(migrateCategoryImage);

    console.log('Loading migrate_instagram_gallery.sql...');
    const migrateInstagramGallery = await fs.readFile('../database/migrate_instagram_gallery.sql', 'utf8');
    await connection.query(migrateInstagramGallery);

    // Sync seeded storefront images into backend public uploads folders
    const sourceImagesDir = path.resolve('../public/images');
    const targetProductsDir = path.resolve('../uploads/products');
    const targetCategoriesDir = path.resolve('../uploads/categories');
    const targetInstagramDir = path.resolve('../uploads/instagram');
    await fs.mkdir(targetProductsDir, { recursive: true });
    await fs.mkdir(targetCategoriesDir, { recursive: true });
    await fs.mkdir(targetInstagramDir, { recursive: true });
    const entries = await fs.readdir(sourceImagesDir);
    for (const entry of entries) {
      if (/\.(png|jpe?g|webp)$/i.test(entry)) {
        await fs.copyFile(path.join(sourceImagesDir, entry), path.join(targetProductsDir, entry));
        await fs.copyFile(path.join(sourceImagesDir, entry), path.join(targetCategoriesDir, entry));
        if (entry.startsWith('gallery-')) {
          await fs.copyFile(path.join(sourceImagesDir, entry), path.join(targetInstagramDir, entry));
        }
      }
    }

    console.log('Database initialized successfully.');
    await connection.end();
  } catch (error) {
    console.error('Error setting up database:', error);
  }
}

run();
