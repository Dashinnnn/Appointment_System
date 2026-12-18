import * as appointments from '../services/appointmentService.js'
export async function list(req, res, next) { try { res.json({ appointments: await appointments.listAppointments(req.user) }) } catch (error) { next(error) } }
export async function create(req, res, next) { try { res.status(201).json({ appointment: await appointments.createAppointment(req.user, req.body ?? {}) }) } catch (error) { next(error) } }
export async function update(req, res, next) { try { res.json({ appointment: await appointments.updateAppointment(req.user, req.params.id, req.body ?? {}) }) } catch (error) { next(error) } }
export async function getAvailability(req, res, next) { try { res.json({ availability: await appointments.getAvailability({ ...req.user, facultyId: req.query.facultyId }) }) } catch (error) { next(error) } }
export async function putAvailability(req, res, next) { try { res.json({ availability: await appointments.saveAvailability(req.user, req.body?.availability ?? []) }) } catch (error) { next(error) } }
