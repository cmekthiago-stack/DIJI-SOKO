import type {Request, Response, NextFunction} from 'express'
import { AppError, successResponse } from 'shared'
import * as workflowService from '../services/workflow.services'


function requireIdentity(req: Request) {
  const userId = req.header('x-user-id')
  const role = req.header('x-user-role')
  if (!userId || !role) {
    throw new AppError("Missing user identity", 401)
  }

  return { userId, role }
}

export async function listWorkflowsByTask(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const {userId, role} = requireIdentity(req)
    const taskId = String(req.params.taskId);
    const workflows = await workflowService.listWorkflowsByTask(taskId, userId, role)
    successResponse(res,{workflows})
  } catch (error) {
    next(error)
  }
}
