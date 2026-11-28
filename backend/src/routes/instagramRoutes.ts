import { Router } from 'express';
import { listPublicInstagramPosts } from '../controllers/instagramController.js';

const router = Router();

router.get('/', listPublicInstagramPosts);

export default router;
