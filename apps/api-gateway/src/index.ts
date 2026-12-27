import { config } from 'dotenv';
import {resolve} from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit'
import { AppError, httpLogger, successResponse, errorHandler } from 'shared';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { gatewayAuth } from './middleware/gatewayAuth';
import pino from 'pino'; 

const logger = pino();



config({path: resolve(process.cwd(), '.env')});
config({path: resolve(process.cwd(), '../../.env')});

const PORT = process.env.PORT || 3000;
const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:3001';
const TASK_SERVICE_URL = process.env.TASK_SERVICE_URL|| 'http://localhost:3002';
const MEDIA_SERVICE_URL = process.env.MEDIA_SERVICE_URL || 'http://localhost:3003';
const WORKFLOW_SERVICE_URL = process.env.WORKFLOW_SERVICE_URL || 'http://localhost:3004';
const ORDER_SERVICE_URL = process.env.ORDER_SERVICE_URL || 'http://localhost:3005';

const app = express();

//secure http Headers
app.use(helmet());
app.use(cors());
app.use(rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
	limit: 100, // Limit each IP to 100 requests per `window` (here, per 15 minutes).
	standardHeaders: true, // draft-6: `RateLimit-*` headers; draft-7 & draft-8: combined `RateLimit` header
	legacyHeaders: false, // Disable the `X-RateLimit-*` headers.
})
)

app.use(httpLogger);

app.use("/health", (req, res) => {
  successResponse(res, {service: "API Gateway"});
})

// create proxy starts
// locahost:3000 /auth/login -> localhost:3001/auth/login
app.use('/auth', gatewayAuth, createProxyMiddleware({
  target: AUTH_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: (path)=>`/auth${path}`,
})
)

const taskProxy =   createProxyMiddleware({
    target: TASK_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: (currentPath) => `/tasks${currentPath}`
  })

const orderProxy = createProxyMiddleware({
  target: ORDER_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: (currentPath) => `/orders${currentPath}`
});
const paymentProxy = createProxyMiddleware({
  target: ORDER_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: (currentPath) => `/payments${currentPath}`
});

const reconciliationProxy = createProxyMiddleware({
  target: ORDER_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: (currentPath) =>
    `/admin/reconciliation${currentPath}`
});
const workflowProxy =   createProxyMiddleware({
    target: WORKFLOW_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: (currentPath) => `/tasks${currentPath}`
  })

const mediaProxy = createProxyMiddleware({
  target: MEDIA_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: (path) => `/tasks/products${path}`
});

// Product image requests go to Media Service.
// /products/:productId/images
// becomes /tasks/products/:productId/images
app.use('/products', gatewayAuth, (req, res, next) => {
  console.log("MEDIA PROXY HIT:", req.method, req.originalUrl, req.url);
  return mediaProxy(req, res, next);
});

app.use('/tasks', gatewayAuth, (req, res, next) => {
  if (req.path.includes('/workflows')) {
    return workflowProxy(req, res, next);
  }

  return taskProxy(req, res, next);
});

app.use('/orders', gatewayAuth, orderProxy);
app.use('/payments', gatewayAuth, paymentProxy);
app.use(
  '/admin/reconciliation',
  gatewayAuth,
  reconciliationProxy
);

app.use((req, res, next) => {
  next(new AppError('Route not found', 404));
});

app.use(errorHandler);

app.listen(PORT, () => {
  logger.info(`API Gateway is running on port ${PORT}`);
});