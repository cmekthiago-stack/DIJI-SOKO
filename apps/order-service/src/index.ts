
import { config } from "dotenv";
import { resolve } from "node:path";
import express from "express";
import {
  httpLogger,
  successResponse,
  AppError,
  errorHandler,
  logger,
  requireGatewaySecret,
} from "shared";
import orderRoutes from "./routes/order.routes";
import paymentRoutes from "./routes/payment.routes";
import { expirePendingOrders } from "./repositories/order.repository";
import mpesaCallbackRoutes from "./routes/mpesa-callback.routes";
import reconciliationRoutes from "./routes/reconciliation.routes";
import fulfillmentRoutes from "./routes/fulfillment.routes";

config({ path: resolve(process.cwd(), ".env") });
config({ path: resolve(process.cwd(), "../../.env") });

const PORT = process.env.ORDER_PORT || 3005;
const EXPIRATION_INTERVAL = 60 * 1000; // Check every 60 seconds

setInterval(async () => {
  try {
    const expiredCount = await expirePendingOrders();

    if (expiredCount > 0) {
      logger.info(`Expired ${expiredCount} pending order(s)`);
    }
  } catch (error) {
    logger.error(error, "Order expiration worker failed");
  }
}, EXPIRATION_INTERVAL);

const app = express();

app.use(httpLogger);
app.use(express.json());

app.get("/health", (_req, res) => {
  successResponse(res, { service: "order-service" });
});

// Public Safaricom M-Pesa callback
app.use("/mpesa", mpesaCallbackRoutes);

// Protected marketplace routes
// Protected marketplace routes
app.use("/orders", requireGatewaySecret, orderRoutes);
app.use("/orders", requireGatewaySecret, fulfillmentRoutes);
app.use("/payments", requireGatewaySecret, paymentRoutes);
app.use(
  "/admin/reconciliation",
  requireGatewaySecret,
  reconciliationRoutes
);
app.use((_req, _res, next) => {
  next(new AppError("Route not found", 404));
});

app.use(errorHandler);

app.listen(PORT, () => {
  logger.info(`Order service is running on port ${PORT}`);
});
