alter table public.orders
  add column if not exists pickup_latitude double precision,
  add column if not exists pickup_longitude double precision;

alter table public.orders
  drop constraint if exists orders_pickup_coordinates_pair_check;

alter table public.orders
  add constraint orders_pickup_coordinates_pair_check
  check (
    (pickup_latitude is null and pickup_longitude is null)
    or (
      pickup_latitude between -90 and 90
      and pickup_longitude between -180 and 180
    )
  );
