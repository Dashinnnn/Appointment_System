import { Router } from 'express'
import * as controller from '../controllers/authController.js'
import { requireAuth } from '../middleware/authMiddleware.js'
const router = Router()
router.post('/register', controller.register)
router.post('/login', controller.login)
router.post('/verify-email', controller.verifyEmail)
router.post('/forgot-password', controller.requestPasswordReset)
router.post('/reset-password', controller.completePasswordReset)
router.get('/me', requireAuth, controller.me)
router.post('/password', requireAuth, controller.changePassword)
export default router
