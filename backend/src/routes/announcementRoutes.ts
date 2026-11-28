import { Router } from 'express';
import { listPublicAnnouncements } from '../controllers/announcementController.js';

const router = Router();

router.get('/', listPublicAnnouncements);

export default router;
