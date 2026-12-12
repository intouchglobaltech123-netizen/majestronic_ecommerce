-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "documents" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "videos" TEXT[] DEFAULT ARRAY[]::TEXT[];

