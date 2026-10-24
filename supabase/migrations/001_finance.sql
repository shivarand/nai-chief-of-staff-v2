-- Finance agent team: metadata-only tables plus one encrypted state table.
-- Run in the Supabase SQL editor (service role). No document bytes, no figures,
-- no account or ID numbers are ever written to these tables in the clear.

create table if not exists finance_runs (
  id               text primary key,
  created_at       timestamptz not null default now(),
  channel          text not null check (channel in ('line', 'http')),
  status           text not null check (status in ('queued', 'running', 'done', 'failed', 'refused')),
  mode             text check (mode in ('doc_read', 'decision', 'recheck', 'question', 'calc')),
  doc_count        int not null default 0,
  doc_sha256       text[] not null default '{}',
  pages_total      int,
  model            text,
  usage            jsonb,
  cost_usd         numeric(10, 4),
  duration_ms      int,
  stages           jsonb,
  gate_dropped     int,
  verifier_pass    int,
  verifier_fix     int,
  verifier_strike  int,
  verifier_skipped text,
  error_code       text,
  actor_hash       text not null
);
create index if not exists finance_runs_created_at_idx on finance_runs (created_at desc);

-- Encrypted fact sheets / report / calculator ledger for follow-ups. Ciphertext only
-- (AES-256-GCM with FINANCE_ENCRYPTION_KEY, which lives only in the Vercel environment).
create table if not exists finance_run_state (
  run_id      text not null references finance_runs (id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  ciphertext  text not null,
  primary key (run_id, created_at)
);
create index if not exists finance_run_state_expires_idx on finance_run_state (expires_at);

-- Documents and texts waiting for the collection window to close. Message ids only;
-- the bytes are fetched from LINE when the run starts.
create table if not exists finance_inbox (
  message_id   text primary key,
  kind         text not null check (kind in ('file', 'image', 'text')),
  label        text,
  text         text,
  received_at  timestamptz not null default now()
);

-- Webhook redelivery guard.
create table if not exists finance_seen (
  message_id  text primary key,
  seen_at     timestamptz not null default now()
);

-- These tables are reached only with the service key. Make that explicit.
revoke all on finance_runs, finance_run_state, finance_inbox, finance_seen from anon, authenticated;
