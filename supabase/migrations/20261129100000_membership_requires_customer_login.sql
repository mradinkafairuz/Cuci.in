alter table public.memberships
  add column if not exists customer_id uuid references public.profiles (id);

create unique index if not exists memberships_customer_id_unique
  on public.memberships (customer_id)
  where customer_id is not null;
