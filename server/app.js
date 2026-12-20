const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

/**
 * The Express app is built here (and exported) separately from server.js,
 * so automated tests can import it without opening a network port.
 */
const app = express();

app.use(
  cors({
    origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(','),
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'StockWise API is running', data: { time: new Date() } });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(notFound); // unknown route -> 404
app.use(errorHandler); // must be last

module.exports = app;
