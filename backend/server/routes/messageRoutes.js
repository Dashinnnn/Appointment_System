import { Router } from 'express'
import * as controller from '../controllers/messageController.js'
const router = Router()
router.get('/faculty', controller.faculty)
router.get('/conversations', controller.conversations)
router.post('/conversations', controller.start)
router.get('/conversations/:id/messages', controller.messages)
router.post('/conversations/:id/messages', controller.send)
export default router
