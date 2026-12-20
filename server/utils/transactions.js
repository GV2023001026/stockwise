const mongoose = require('mongoose');

/**
 * MongoDB multi-document transactions only work on a replica set (or sharded cluster).
 *  - MongoDB Atlas clusters are replica sets  -> transactions work out of the box.
 *  - A plain local `mongod` is standalone     -> transactions are NOT supported.
 *
 * On startup we detect support once. `withTransaction` then either runs the work
 * inside a real transaction, or runs it without one (the fallback, which still uses
 * atomic single-document operators such as $inc with a conditional filter).
 */
let transactionsSupported = false;

const detectTransactionSupport = async () => {
  try {
    const admin = mongoose.connection.db.admin();
    let info;
    try {
      info = await admin.command({ hello: 1 });
    } catch (err) {
      info = await admin.command({ isMaster: 1 }); // older servers
    }
    transactionsSupported = Boolean(info.setName) || info.msg === 'isdbgrid';
  } catch (err) {
    transactionsSupported = false;
  }
  return transactionsSupported;
};

const isTransactionSupported = () => transactionsSupported;

/**
 * Runs `work(session)` atomically when possible. `session` is null in fallback mode,
 * so always pass it through `sessionOpts(session)` when calling Mongoose.
 */
const withTransaction = async (work) => {
  if (!transactionsSupported) return work(null);

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    session.endSession();
  }
};

/** Mongoose options object: { session } in a transaction, {} otherwise. */
const sessionOpts = (session) => (session ? { session } : {});

module.exports = { detectTransactionSupport, isTransactionSupported, withTransaction, sessionOpts };
