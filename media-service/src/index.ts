import { config } from 'dotenv';
import express from 'express';
import { resolve } from 'node:path';
import { httpLogger, successResponse, AppError, errorHandler, logger, requireGatewaySecret } from 'shared';
import attachmentRoutes from './routes/media.routes';
import { initKafka } from './kafka';


config({ path: resolve(process.cwd(), '../.env') });

console.log("Working directory:", process.cwd());

console.log(
  "GATEWAY_SECRET loaded:",
  Boolean(process.env.GATEWAY_SECRET)
);
const PORT = process.env.MEDIA_PORT || 3003;
const app = express();

app.use(httpLogger)

app.use("/tasks", requireGatewaySecret, attachmentRoutes);

app.get("/health", (_req, res)=>{
  successResponse(res, {service : "media-service"})
})

app.use((_req, _res, next) => {
  next(new AppError("Route not found", 404));
});

app.use(errorHandler);

async function initStartUp(){
  try{

    await initKafka()

  }catch(err){
    logger.error({err}, "Kafka producer init failed")
  }

  app.listen(PORT, () => {
  logger.info(`Media service is running on port ${PORT}`);
  });
}
initStartUp();


