import * as messaging from '../services/messagingService.js'
export async function faculty(_req, res, next) { try { res.json({ faculty: await messaging.listFacultyDirectory() }) } catch (error) { next(error) } }
export async function conversations(req, res, next) { try { res.json({ conversations: await messaging.listConversations(req.user) }) } catch (error) { next(error) } }
export async function start(req, res, next) { try { res.status(201).json({ conversation: await messaging.startConversation(req.user, req.body?.facultyId) }) } catch (error) { next(error) } }
export async function messages(req, res, next) { try { res.json({ messages: await messaging.listMessages(req.user, req.params.id) }) } catch (error) { next(error) } }
export async function send(req, res, next) { try { res.status(201).json({ message: await messaging.sendMessage(req.user, req.params.id, req.body?.body) }) } catch (error) { next(error) } }
