import { Router } from 'express'
import * as controller from '../controllers/googleController.js'
const router = Router()
router.get('/google/callback', controller.callback)
router.get('/google/authorize', controller.authorize)
export default router
