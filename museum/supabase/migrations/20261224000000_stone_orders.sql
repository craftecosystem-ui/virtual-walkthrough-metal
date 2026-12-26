-- Payment for the Bazaar (stone museum): what is owed, and each attempt to pay it on a provider's own page.
-- Additive: nothing that exists changes. Rows are per site. No personal data and no card data: only lines, sums and
-- the providers' own numbers, so an enquiry can be deleted and the account of the money remains.
-- Idempotent: safe to apply with `supabase db push` AND `npm run db:migrate`.
-- Mirrored for SQLite in src/server/db/sqlite.ts (migration "orders").

create table if not exists market_orders (
  id         text primary key,                    -- UUID
  site       text not null,
  ref        text not null,                       -- the enquiry's number, or its own
  token      text not null,                       -- the secret in the pay link
  enquiry_id text,                                -- may outlive the enquiry
  state      text not null default 'open' check (state in ('open', 'paid', 'refunded', 'cancelled')),
  look       text not null default '',            -- why the workshop must look at it, e.g. paid twice
  currency   text not null,
  amount     bigint not null check (amount > 0),  -- in the smallest unit
  lines      jsonb not null default '[]'::jsonb,  -- [{ id?, title, qty, minor }]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at    timestamptz,
  updated_by text
);
create unique index if not exists market_orders_token on market_orders(token);
create index if not exists market_orders_site on market_orders(site, created_at);
create index if not exists market_orders_enquiry on market_orders(site, enquiry_id);

create table if not exists market_attempts (
  site         text not null,
  provider     text not null check (provider in ('stripe', 'razorpay', 'paypal')),
  provider_ref text not null,                     -- checkout session, payment link or order at the provider
  order_id     text not null references market_orders(id),
  test         integer not null default 0,
  state        text not null default 'open' check (state in ('open', 'paid', 'closed')),
  payment_id   text,                              -- payment intent, payment or capture; refunds name it
  currency     text not null,
  amount       bigint not null,
  refunded     bigint not null default 0,
  url          text not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (site, provider, provider_ref)
);
create index if not exists market_attempts_order on market_attempts(order_id);
create index if not exists market_attempts_payment on market_attempts(site, provider, payment_id);

alter table market_orders   enable row level security;
alter table market_attempts enable row level security;
