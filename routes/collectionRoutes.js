const express = require('express');
const router = express.Router();
const {
  createCollection,
  getCollections,
  getCollectionById,
  updateCollection
} = require('../controllers/collectionController');

router.post('/', createCollection);
router.get('/', getCollections);
router.get('/:id', getCollectionById);
router.put('/:id', updateCollection);

module.exports = router;
