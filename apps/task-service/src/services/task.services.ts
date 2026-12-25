import { createTaskInput, patchTaskInput } from "../schemas/task.schemas";
import * as taskRepository from "../repositories/task.repository";
import { convertToPublicTask } from "../utils/task.utils";
import { AppError } from "shared";

export async function createTask(
  input: createTaskInput,
  userId: string
) {
  const isVerified = await taskRepository.isSellerVerified(userId);

  if (!isVerified) {
    throw new AppError(
      "Seller verification is required before listing products",
      403
    );
  }

  const newlyCreatedTask = await taskRepository.createTask({
    product: input,
    sellerId: userId
  });

  return convertToPublicTask(newlyCreatedTask);
}

export async function listTasks(userId: string, role: string){
  if(!userId || !role){
    throw new AppError("Missing user identity", 401)
  }
  const tasks = await taskRepository.listTasks({userId, role});

  return tasks.map(convertToPublicTask)
}

export async function getSingleTask(
  id: string,
  userId: string,
  role: string
) {
  const task = await taskRepository.findSingleTaskById(id);

  if (!task) {
    throw new AppError("Product not found", 404);
  }

  return convertToPublicTask(task);
}

export async function deleteSingleTask(
  id: string,
  userId: string,
  role: string
) {
  const task = await taskRepository.findSingleTaskById(id);

  if (!task) {
    throw new AppError("Product not found", 404);
  }

  if (role !== "ADMIN" && task.seller_id !== userId) {
    throw new AppError("Forbidden", 403);
  }

  if (task.status === "REMOVED") {
    throw new AppError("Product has already been removed", 400);
  }

await taskRepository.deleteSingleTaskById(id, userId);


return { id };
}

export async function patchSingleTask(
  id: string,
  input: patchTaskInput,
  userId: string,
  role: string
){
  const task = await taskRepository.findSingleTaskById(id)

  if(!task){
    throw new AppError("Task not found", 404)
  }

  if(role !== "ADMIN" && task.seller_id !== userId){
    throw new AppError("Forbidden", 403)
  }

const updatedTask = await taskRepository.patchSingleTaskById(
  id,
  input,
  userId
);

if(!updatedTask){
  throw new AppError("Task not found", 404)
}


return convertToPublicTask(updatedTask)}