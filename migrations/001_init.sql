CREATE TYPE application_status AS ENUM (
  'pending_kyc',  -- step 1 done, identity details not yet submitted
  'submitted',    -- complete, waiting for an admin
  'in_review',
  'shortlisted',
  'approved',
  'rejected'
);

CREATE TABLE applications (
  id                BIGSERIAL PRIMARY KEY,
  -- Exposed to the landing page instead of the sequential id.
  public_id         UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  first_name        TEXT NOT NULL,
  last_name         TEXT NOT NULL,
  email             TEXT NOT NULL,
  phone             TEXT NOT NULL,
  status            application_status NOT NULL DEFAULT 'pending_kyc',
  -- SHA-256 of the one-time token the landing page uses to attach KYC.
  kyc_token_hash    TEXT,
  -- AES-256-GCM ciphertext (see src/lib/crypto.ts).
  nin_encrypted     TEXT,
  bvn_encrypted     TEXT,
  kyc_consent_at    TIMESTAMPTZ,
  submitted_at      TIMESTAMPTZ,
  status_changed_at TIMESTAMPTZ,
  status_changed_by BIGINT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX applications_status_idx ON applications (status, created_at DESC);
CREATE INDEX applications_email_idx ON applications (lower(email));

CREATE TYPE application_file_kind AS ENUM ('selfie', 'cv', 'nin_document');

CREATE TABLE application_files (
  id             BIGSERIAL PRIMARY KEY,
  application_id BIGINT NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  kind           application_file_kind NOT NULL,
  filename       TEXT NOT NULL,
  mime_type      TEXT NOT NULL,
  size_bytes     INTEGER NOT NULL,
  data           BYTEA NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (application_id, kind)
);

-- Audit trail: status changes, notes, KYC reveals.
CREATE TABLE application_events (
  id             BIGSERIAL PRIMARY KEY,
  application_id BIGINT NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  type           TEXT NOT NULL,        -- 'status' | 'note' | 'kyc_revealed'
  admin_id       BIGINT,
  admin_name     TEXT,
  from_status    application_status,
  to_status      application_status,
  body           TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX application_events_app_idx ON application_events (application_id, created_at);
