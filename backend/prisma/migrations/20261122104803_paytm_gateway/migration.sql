-- AlterEnum
ALTER TYPE "PayMethod" ADD VALUE 'PAYTM';

-- AlterEnum
ALTER TYPE "PaymentStatus" ADD VALUE 'FAILED';

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "gateway" TEXT,
ADD COLUMN     "gatewayOrderId" TEXT,
ADD COLUMN     "gatewayRaw" JSONB,
ADD COLUMN     "gatewayStatus" TEXT,
ADD COLUMN     "gatewayTxnId" TEXT,
ADD COLUMN     "tokenAt" TIMESTAMP(3),
ADD COLUMN     "txnToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Payment_gatewayOrderId_key" ON "Payment"("gatewayOrderId");

-- CreateIndex
CREATE INDEX "Payment_gateway_status_idx" ON "Payment"("gateway", "status");

