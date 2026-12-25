
import type { Request, Response, NextFunction } from "express";
import { AppError } from "shared";
import * as paymentRepository from "../repositories/payment.repository";

export async function handleMpesaCallback(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const callbackBody = req.body?.Body?.stkCallback;

    if (!callbackBody) {
      throw new AppError("Invalid M-Pesa callback payload", 400);
    }

    const checkoutRequestId = callbackBody.CheckoutRequestID;
    const resultCode = callbackBody.ResultCode;

    if (
      typeof checkoutRequestId !== "string" ||
      typeof resultCode !== "number"
    ) {
      throw new AppError("Invalid M-Pesa callback fields", 400);
    }

    let amount: number | undefined;
    let receiptNumber: string | undefined;

    if (resultCode === 0) {
      const items = callbackBody.CallbackMetadata?.Item;

      if (!Array.isArray(items)) {
        throw new AppError(
          "Missing payment callback metadata",
          400
        );
      }

      for (const item of items) {
        if (item.Name === "Amount") {
          const parsedAmount = Number(item.Value);

          if (
            typeof item.Value !== "number" ||
            !Number.isFinite(parsedAmount) ||
            parsedAmount <= 0
          ) {
            throw new AppError(
              "Invalid M-Pesa payment amount",
              400
            );
          }

          amount = parsedAmount;
        }

        if (item.Name === "MpesaReceiptNumber") {
          if (
            typeof item.Value !== "string" ||
            !item.Value.trim()
          ) {
            throw new AppError(
              "Invalid M-Pesa receipt number",
              400
            );
          }

          receiptNumber = item.Value.trim();
        }
      }

      if (amount === undefined || receiptNumber === undefined) {
        throw new AppError(
          "Missing amount or receipt number in M-Pesa callback",
          400
        );
      }
    }

    await paymentRepository.processMpesaCallback({
      checkoutRequestId,
      resultCode,
      amount,
      receiptNumber,
    });

    res.status(200).json({
      ResultCode: 0,
      ResultDesc: "Callback processed",
    });
  } catch (error) {
    next(error);
  }
}
