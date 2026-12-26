-- The Bazaar (stone museum): listings with a draft and a published copy, their history, and visitors' enquiries.
-- Additive: nothing that exists changes. Rows are per site. market_enquiries holds personal data (name, email, phone,
-- message): it is read by curators only, never logged, and deleting a row removes it for good.
-- Idempotent: safe to apply with `supabase db push` AND `npm run db:migrate`.
-- Mirrored for SQLite in src/server/db/sqlite.ts (migration "the Bazaar").

create table if not exists market_listings (
  site         text not null,
  id           text not null,
  draft        jsonb not null,                    -- src/stone/market/types.ts Listing
  live         jsonb,                             -- what visitors see; null = not published
  archived     integer not null default 0,
  sort         integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  updated_by   text,
  published_at timestamptz,
  primary key (site, id)
);
create index if not exists market_listings_order on market_listings(site, sort);

create table if not exists market_revisions (
  id          bigint generated always as identity primary key,
  site        text not null,
  listing_id  text not null,
  op          text not null,                      -- create, update, publish, unpublish, archive, unarchive
  json        jsonb not null,
  actor_email text,
  created_at  timestamptz not null default now()
);
create index if not exists market_revisions_listing on market_revisions(site, listing_id, id);

create table if not exists market_enquiries (
  id         text primary key,                    -- UUID
  site       text not null,
  ref        text not null,                       -- short number the visitor keeps
  state      text not null default 'new' check (state in ('new', 'answered', 'closed')),
  purpose    text not null check (purpose in ('buy', 'commission', 'ask')),
  name       text not null,
  email      text not null default '',
  phone      text not null default '',
  message    text not null default '',
  items      jsonb not null default '[]'::jsonb,  -- [{ id, title, qty, price? }] as they were on the day
  wish       jsonb,                               -- a commission: { kind, stone, height, finish, inscription }
  note       text not null default '',            -- the workshop's own note
  created_at timestamptz not null default now(),  -- also when consent was given: nothing is stored without it
  updated_at timestamptz not null default now(),
  updated_by text
);
create unique index if not exists market_enquiries_ref on market_enquiries(site, ref);
create index if not exists market_enquiries_state on market_enquiries(site, state, created_at);

alter table market_listings  enable row level security;
alter table market_revisions enable row level security;
alter table market_enquiries enable row level security;
