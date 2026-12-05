import { Router } from 'express'
import * as controller from '../controllers/adminController.js'
import { requireAuth, requireSuperadmin } from '../middleware/authMiddleware.js'
const router = Router()
router.use(requireAuth, requireSuperadmin)
router.get('/faculty', controller.listFaculty)
router.post('/faculty', controller.addFaculty)
export default router
