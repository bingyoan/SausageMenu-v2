create table public.map_menu_favorites (
  menu_id uuid not null references public.cached_menus(id) on delete cascade,
  user_email text not null references public.users(email) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (menu_id, user_email)
);

create index map_menu_favorites_user_email_idx
  on public.map_menu_favorites (user_email, created_at desc);

alter table public.map_menu_favorites enable row level security;
revoke all on table public.map_menu_favorites from public, anon, authenticated;
grant select, insert, delete on table public.map_menu_favorites to service_role;

create table public.cached_menu_favorite_counts (
  menu_id uuid primary key references public.cached_menus(id) on delete cascade,
  favorite_count integer not null default 0 check (favorite_count >= 0)
);

alter table public.cached_menu_favorite_counts enable row level security;
revoke all on table public.cached_menu_favorite_counts from public, anon, authenticated;
grant select, insert, update on table public.cached_menu_favorite_counts to service_role;

create or replace function public.sync_cached_menu_favorite_count()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.cached_menu_favorite_counts as counts (menu_id, favorite_count)
    values (new.menu_id, 1)
    on conflict (menu_id) do update
      set favorite_count = counts.favorite_count + 1;
    return new;
  end if;

  update public.cached_menu_favorite_counts
    set favorite_count = greatest(favorite_count - 1, 0)
    where menu_id = old.menu_id;
  return old;
end;
$$;

revoke all on function public.sync_cached_menu_favorite_count() from public, anon, authenticated;
grant execute on function public.sync_cached_menu_favorite_count() to service_role;

create trigger map_menu_favorites_sync_count
after insert or delete on public.map_menu_favorites
for each row execute function public.sync_cached_menu_favorite_count();
