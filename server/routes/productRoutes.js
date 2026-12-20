const express = require('express');
const {
  getProducts,
  getCategories,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');
const { protect } = require('../middleware/authMiddleware');
const {
  validate,
  idParam,
  createProductRules,
  updateProductRules,
  productListRules,
} = require('../middleware/validators');

const router = express.Router();

router.use(protect); // every product route requires a valid JWT

router.get('/', productListRules, validate, getProducts);
router.get('/categories', getCategories); // must be declared BEFORE '/:id'
router.post('/', createProductRules, validate, createProduct);
router.get('/:id', idParam('product ID'), validate, getProductById);
router.put('/:id', idParam('product ID'), updateProductRules, validate, updateProduct);
router.delete('/:id', idParam('product ID'), validate, deleteProduct);

module.exports = router;
