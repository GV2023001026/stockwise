const mongoose = require('mongoose');
const { detectTransactionSupport } = require('../utils/transactions');

/**
 * Connects to MongoDB and detects whether multi-document transactions are available.
 */
const connectDB = async (uri) => {
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri);
  const txSupported = await detectTransactionSupport();

  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  console.log(
    txSupported
      ? 'Transactions: ENABLED (replica set detected)'
      : 'Transactions: DISABLED (standalone MongoDB) - using atomic-operator fallback'
  );
  return conn;
};

module.exports = connectDB;
