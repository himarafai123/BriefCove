CREATE TABLE "EmailProof" (
  "digest" text PRIMARY KEY,
  "email" text NOT NULL,
  "purpose" text NOT NULL CHECK ("purpose" IN ('register','reset','accept')),
  "expires" timestamp(3) NOT NULL
);
CREATE INDEX "EmailProof_expires_idx" ON "EmailProof"("expires");
CREATE INDEX "EmailProof_email_purpose_idx" ON "EmailProof"("email","purpose");
ALTER TABLE "EmailProof" ENABLE ROW LEVEL SECURITY;
