import { Router } from 'express'
import * as controller from '../controllers/appointmentController.js'
const router = Router()
router.get('/appointments', controller.list)
router.post('/appointments', controller.create)
router.patch('/appointments/:id', controller.update)
export default router
