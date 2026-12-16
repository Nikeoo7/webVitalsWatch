import { Router } from 'express';
import {
  createSite,
  deleteSite,
  getSite,
  listSites,
  updateSite,
} from '../controllers/siteController';
import { createCheck, listMeasurements } from '../controllers/measurementController';
import { requireAuth } from '../middleware/requireAuth';
import { validate } from '../middleware/validate';
import { createSiteSchema, updateSiteSchema } from '../validators/sites';

const router = Router();

router.use(requireAuth); // every route below needs a valid access token

router.get('/', listSites);
router.post('/', validate(createSiteSchema), createSite);
router.get('/:id', getSite);
router.patch('/:id', validate(updateSiteSchema), updateSite);
router.delete('/:id', deleteSite);

router.post('/:id/checks', createCheck);
router.get('/:id/measurements', listMeasurements);

export default router;
