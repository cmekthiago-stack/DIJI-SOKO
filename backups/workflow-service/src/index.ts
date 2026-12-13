
import { config } from 'dotenv';
import { resolve } from 'node:path';
import express from 'express';

import { httpLogger, successResponse, AppError, errorHandler, logger, requireGatewaySecret  } from 'shared';

import { startKafka } from './services/workflow.services';
import workflowRoutes from './routes/workflow.routes';

config({ path: resolve(process.cwd(), '.env') });
config({ path: resolve(process.cwd(), '../../.env') });

const PORT = process.env.WORKFLOW_PORT || 3004;

const app = express();

app.use(httpLogger);
app.use(express.json());

app.get('/health', (_req, res) => {
  successResponse(res, { service: 'workflow-service' });
});

// Mount routes here

app.use(requireGatewaySecret, workflowRoutes);

app.use((_req, _res, next) => {
  next(new AppError('Route not found', 404));
});

app.use(errorHandler);

async function initStart() {
  try {
    await startKafka();
  } catch (err) {
    logger.error({ err }, 'Kafka consumer initialization failed');
  }

  app.listen(PORT, () => {
    logger.info(`Workflow service is running on port ${PORT}`);
  });
}

initStart();
