import express from 'express';
import {resolve} from "node:path";
import {config} from 'dotenv';
import { AppError, httpLogger, errorHandler, successResponse, logger, requireGatewaySecret } from "shared";
import  authRoutes from './routes/auth.routes';
import sellerVerificationRoutes from "./routes/seller-verification.routes";
import adminVerificationRoutes from "./routes/admin-verification.routes";

config({path: resolve(process.cwd(), ".env")});
config({path: resolve(process.cwd(), "../../.env")});

const PORT = process.env.AUTH_PORT || 3001;

const app = express();
app.use(httpLogger);
app.use(express.json());

app.get("/health", (_req, res) => {
  successResponse(res, { service: "auth-service" });
});

app.use("/auth", requireGatewaySecret, authRoutes);
app.use("/auth", requireGatewaySecret, adminVerificationRoutes);
app.use("/auth", requireGatewaySecret, sellerVerificationRoutes);

app.use((_req, _res, next) => {
  next(new AppError("Route not found", 404));
});

app.use(errorHandler);

app.listen(PORT, () => {
  logger.info(`Auth service is running on port ${PORT}`);
});