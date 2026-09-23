import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateOrderParams {
  userId: bigint;
  planId: bigint;
  amount: number; // In currency units (e.g., INR)
  currency?: string;
  receipt?: string;
}

export interface VerifySignatureParams {
  gateway_order_id: string;
  gateway_payment_id: string;
  gateway_signature: string;
}

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private readonly razorpayKeyId: string;
  private readonly razorpayKeySecret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.razorpayKeyId = this.configService.get<string>('RAZORPAY_KEY_ID') || '';
    this.razorpayKeySecret = this.configService.get<string>('RAZORPAY_KEY_SECRET') || '';
  }

  /**
   * Generates a payment order for the client checkout.
   * If real Razorpay credentials are provided, connects to Razorpay API,
   * otherwise generates a standard secure order identifier for test/dev environments.
   */
  async createGatewayOrder(params: CreateOrderParams): Promise<{
    gateway_order_id: string;
    amount: number;
    currency: string;
    payment_gateway: string;
    key_id?: string;
  }> {
    const currency = params.currency || 'INR';
    const amountInPaise = Math.round(params.amount * 100);

    // If live/test Razorpay API credentials are configured
    if (this.razorpayKeyId && this.razorpayKeySecret) {
      try {
        const auth = Buffer.from(`${this.razorpayKeyId}:${this.razorpayKeySecret}`).toString('base64');
        const response = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountInPaise,
            currency,
            receipt: params.receipt || `rcpt_${params.userId}_${Date.now()}`,
            notes: {
              userId: params.userId.toString(),
              planId: params.planId.toString(),
            },
          }),
        });

        if (response.ok) {
          const data = (await response.json()) as { id: string; amount: number; currency: string };
          return {
            gateway_order_id: data.id,
            amount: params.amount,
            currency,
            payment_gateway: 'razorpay',
            key_id: this.razorpayKeyId,
          };
        } else {
          const errData = await response.text();
          this.logger.warn(`Razorpay API order creation failed: ${errData}. Falling back to generated order id.`);
        }
      } catch (err: any) {
        this.logger.warn(`Failed to connect to Razorpay API: ${err.message}. Falling back to generated order id.`);
      }
    }

    // Standard cryptographic order ID generation for test/local environments
    const randomHex = crypto.randomBytes(8).toString('hex');
    const gateway_order_id = `order_${randomHex}`;

    return {
      gateway_order_id,
      amount: params.amount,
      currency,
      payment_gateway: 'razorpay',
      key_id: this.razorpayKeyId || 'rzp_test_mock',
    };
  }

  /**
   * Verifies the HMAC SHA-256 signature returned by the payment gateway.
   */
  verifyGatewaySignature(params: VerifySignatureParams): boolean {
    if (!this.razorpayKeySecret) {
      // In development/test mode without secret configured, validate format
      return Boolean(params.gateway_order_id && params.gateway_payment_id && params.gateway_signature);
    }

    try {
      const generatedSignature = crypto
        .createHmac('sha256', this.razorpayKeySecret)
        .update(`${params.gateway_order_id}|${params.gateway_payment_id}`)
        .digest('hex');

      return crypto.timingSafeEqual(
        Buffer.from(generatedSignature, 'utf-8'),
        Buffer.from(params.gateway_signature, 'utf-8'),
      );
    } catch {
      return false;
    }
  }
}
