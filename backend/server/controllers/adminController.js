import { allFaculty, createFaculty } from '../services/authService.js'
export async function listFaculty(_req, res, next) { try { res.json({ faculty: await allFaculty() }) } catch (error) { next(error) } }
export async function addFaculty(req, res, next) { try { res.status(201).json({ faculty: await createFaculty(req.body ?? {}) }) } catch (error) { next(error) } }
