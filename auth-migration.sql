-- Run in the existing project AFTER database-setup.sql (if orders table is missing).
-- No customer/order rows are deleted. Email is nullable for legacy phone accounts.
begin;
create table if not exists public.customers (
  id uuid primary key references auth.users(id),
  name text not null,
  phone text not null,
  email text,
  created_at timestamptz default now(),
  last_login timestamptz default now()
);
alter table public.customers add column if not exists email text;
-- Original schema used this unique constraint for verified phone identity.
-- Phone is now a contact field; it must never be used to claim old orders.
alter table public.customers drop constraint if exists customers_phone_key;
alter table public.customers enable row level security;
alter table public.orders add column if not exists customer_id uuid references public.customers(id);
alter table public.orders enable row level security;
create index if not exists orders_customer_id_idx on public.orders(customer_id);
-- Server API uses service role. Block browser/direct access to private tables.
revoke all on table public.customers, public.orders from anon, authenticated;
commit;
