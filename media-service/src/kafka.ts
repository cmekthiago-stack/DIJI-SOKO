import { createProducer, publishJsonSafe, TOPICS } from "shared"

let producer: Awaited<ReturnType<typeof createProducer>> | null = null;

export async function initKafka(){
  producer = await createProducer("Media-service")
}

export async function publishAttachmentEvent(
  taskId: string,
  userId: string
) {
  await publishJsonSafe(
    producer,
    TOPICS.MEDIA_EVENTS,
    {
      eventType: "attachment.uploaded",
      taskId,
      userId,
      message: "Attachmentuploaded",
      timestamp: new Date().toISOString(),
    },
    taskId,
  )
}