import { Router } from 'express'
import * as controller from '../controllers/appointmentController.js'
const router = Router()
router.get('/appointments', controller.list)
router.post('/appointments', controller.create)
router.patch('/appointments/:id', controller.update)
router.get('/availability', controller.getAvailability)
router.put('/availability', controller.putAvailability)
export default router
