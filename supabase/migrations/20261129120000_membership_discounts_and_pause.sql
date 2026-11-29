alter table public.memberships
  drop constraint if exists memberships_status_check,
  add constraint memberships_status_check
    check (status in ('pending_payment', 'active', 'paused', 'expired', 'cancelled'));

alter table public.orders
  add column if not exists membership_discount_percent integer not null default 0,
  add column if not exists membership_discount_amount integer not null default 0;

alter table public.orders
  drop constraint if exists orders_membership_discount_percent_check,
  add constraint orders_membership_discount_percent_check
    check (membership_discount_percent between 0 and 100),
  drop constraint if exists orders_membership_discount_amount_check,
  add constraint orders_membership_discount_amount_check
    check (membership_discount_amount >= 0);
