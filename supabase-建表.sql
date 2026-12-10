-- ═══ 番茄钟 · Supabase 建表语句 ═══
-- 用法：打开 https://supabase.com/dashboard → 你的项目 →左侧 SQL Editor → New query
-- 把本文件全部内容粘贴进去 → Run。显示 Success 即完成，回来告诉 Claude。

-- 1. 数据表：每个用户一行，存整个应用数据的 JSON
create table if not exists public.user_data (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. 行级安全：只有本人能读写自己的行
alter table public.user_data enable row level security;

drop policy if exists "self select" on public.user_data;
create policy "self select" on public.user_data
  for select using (auth.uid() = user_id);

drop policy if exists "self insert" on public.user_data;
create policy "self insert" on public.user_data
  for insert with check (auth.uid() = user_id);

drop policy if exists "self update" on public.user_data;
  create policy "self update" on public.user_data
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3. 授权给 anon 角色（授权后仍受上面的 RLS 约束：只有登录用户能读写自己的行）
grant select, insert, update on public.user_data to anon;

-- 4. 登录方式：邮箱 + 密码（无邮件验证）
-- 控制台 Authentication → Sign In / Providers → Email：
--   Enabled 保持开启；「Confirm email」务必关闭（否则注册后收不到会话）。
-- 密码登录不发任何邮件，不受免费版邮件限流影响。
