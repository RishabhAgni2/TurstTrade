import express from 'express';
import { raiseDispute, getDisputes, resolveDispute } from '../controllers/dispute.controller.js';
import { protect, authorize } from '../middlewares/auth.middleware.js';
import { upload } from '../config/cloudinary.js';

const router = express.Router();
router.post('/',              protect, upload.array('evidence', 5), raiseDispute);
router.get('/',               protect, getDisputes);
router.patch('/:id/resolve',  protect, authorize('admin'), resolveDispute);
export default router;
