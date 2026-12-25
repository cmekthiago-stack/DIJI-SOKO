import axios from "axios";
import { AppError } from "shared";

const DARAJA_BASE_URL = "https://sandbox.safaricom.co.ke";
export class MpesaRequestError extends Error {
  constructor(
    message: string,
    public readonly outcomeUnknown: boolean
  ) {
    super(message);
    this.name = "MpesaRequestError";
  }
}

type MpesaStkPushInput = {
  phoneNumber: string;
  amount: number;
  accountReference: string;
  transactionDesc: string;
};

export type MpesaStkPushResponse = {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResponseCode: string;
  ResponseDescription: string;
  CustomerMessage: string;
};

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new AppError(`Missing environment variable: ${name}`, 500);
  }

  return value;
}

function normalizePhoneNumber(phone: string): string {
  let normalized = phone.trim().replace(/[\s-]/g, "");

  if (normalized.startsWith("+")) {
    normalized = normalized.substring(1);
  }

  if (normalized.startsWith("0")) {
    normalized = `254${normalized.substring(1)}`;
  }

  if (!/^254(7|1)\d{8}$/.test(normalized)) {
    throw new AppError("Invalid Kenyan phone number", 400);
  }

  return normalized;
}

function getNairobiTimestamp(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return (
    values.year +
    values.month +
    values.day +
    values.hour +
    values.minute +
    values.second
  );
}

async function getAccessToken(): Promise<string> {
  const consumerKey = getRequiredEnv("MPESA_CONSUMER_KEY");
  const consumerSecret = getRequiredEnv("MPESA_CONSUMER_SECRET");

  try {
    const credentials = Buffer.from(
      `${consumerKey}:${consumerSecret}`
    ).toString("base64");

    const response = await axios.get<{ access_token: string }>(
      `${DARAJA_BASE_URL}/oauth/v1/generate?grant_type=client_credentials`,
      {
        headers: {
          Authorization: `Basic ${credentials}`,
          Accept: "application/json",
        },
        timeout: 15000,
      }
    );

    if (!response.data.access_token) {
      throw new Error("Daraja did not return an access token");
    }

    return response.data.access_token;
  } catch {
    throw new AppError("Unable to obtain M-Pesa access token", 502);
  }
}

export async function initiateStkPush(
  input: MpesaStkPushInput
): Promise<MpesaStkPushResponse> {
  if (process.env.MPESA_ENVIRONMENT !== "sandbox") {
    throw new AppError("Only M-Pesa sandbox is enabled", 400);
  }

  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new AppError("Amount must be a positive whole number", 400);
  }

  const phoneNumber = normalizePhoneNumber(input.phoneNumber);
  const shortcode = getRequiredEnv("MPESA_SHORTCODE");
  const passkey = getRequiredEnv("MPESA_PASSKEY");
  const callbackUrl = getRequiredEnv("MPESA_CALLBACK_URL");

  let parsedCallbackUrl: URL;

  try {
    parsedCallbackUrl = new URL(callbackUrl);
  } catch {
    throw new AppError("Invalid M-Pesa callback URL", 500);
  }

  if (parsedCallbackUrl.protocol !== "https:") {
    throw new AppError("M-Pesa callback URL must use HTTPS", 500);
  }

  if (
    !input.accountReference.trim() ||
    input.accountReference.length > 12
  ) {
    throw new AppError("Account reference must be 1-12 characters", 400);
  }

  if (
    !input.transactionDesc.trim() ||
    input.transactionDesc.length > 13
  ) {
    throw new AppError("Transaction description must be 1-13 characters", 400);
  }

  const timestamp = getNairobiTimestamp();

  const password = Buffer.from(
    `${shortcode}${passkey}${timestamp}`
  ).toString("base64");

  const accessToken = await getAccessToken();

  try {
    const response = await axios.post<MpesaStkPushResponse>(
      `${DARAJA_BASE_URL}/mpesa/stkpush/v1/processrequest`,
      {
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: "CustomerPayBillOnline",
        Amount: input.amount,
        PartyA: phoneNumber,
        PartyB: shortcode,
        PhoneNumber: phoneNumber,
        CallBackURL: callbackUrl,
        AccountReference: input.accountReference.trim(),
        TransactionDesc: input.transactionDesc.trim(),
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        timeout: 20000,
      }
    );

    return response.data;
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      if (error.response) {
        const outcomeUnknown =
          error.response.status >= 500 ||
          error.response.status === 408;

        throw new MpesaRequestError(
          outcomeUnknown
            ? "M-Pesa request outcome is uncertain"
            : "Safaricom rejected the STK request",
          outcomeUnknown
        );
      }

      // No response: the request outcome is uncertain.
      throw new MpesaRequestError(
        "M-Pesa request outcome is unknown",
        true
      );
    }

    // Unexpected errors are treated as uncertain.
    throw new MpesaRequestError(
      "Unexpected error during M-Pesa request",
      true
    );
  }
}

export type MpesaStkQueryResponse = {
  ResponseCode: string;
  ResponseDescription: string;
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResultCode?: string;
  ResultDesc?: string;
};

export async function queryStkPush(
  checkoutRequestId: string
): Promise<MpesaStkQueryResponse> {
  if (process.env.MPESA_ENVIRONMENT !== "sandbox") {
    throw new AppError("Only M-Pesa sandbox is enabled", 400);
  }

  if (!checkoutRequestId.trim()) {
    throw new AppError("Checkout request ID is required", 400);
  }

  const shortcode = getRequiredEnv("MPESA_SHORTCODE");
  const passkey = getRequiredEnv("MPESA_PASSKEY");
  const timestamp = getNairobiTimestamp();

  const password = Buffer.from(
    `${shortcode}${passkey}${timestamp}`
  ).toString("base64");

  const accessToken = await getAccessToken();

  try {
    const response = await axios.post<MpesaStkQueryResponse>(
      `${DARAJA_BASE_URL}/mpesa/stkpushquery/v1/query`,
      {
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        timeout: 20000,
      }
    );
    return response.data;
  } catch {
    throw new MpesaRequestError(
      "Unable to confirm the M-Pesa transaction status",
      true
    );
  }
}