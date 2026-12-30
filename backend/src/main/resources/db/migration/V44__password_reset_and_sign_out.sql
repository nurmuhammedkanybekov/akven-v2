-- "I forgot my password": a link by email that works once and for 30 minutes. Only a SHA-256 of the link's secret is
-- kept, so whoever reads this table (or a backup of it) still cannot open an account with it.
create table password_reset_token (
    id          uuid primary key default gen_random_uuid(),
    user_id     uuid        not null references app_user (id) on delete cascade,
    token_hash  varchar(64) not null constraint password_reset_token_hash_uq unique,
    created_at  timestamptz not null default now(),
    expires_at  timestamptz not null,
    used_at     timestamptz,
    constraint password_reset_token_expiry_chk check (expires_at > created_at)
);
create index password_reset_token_user_idx on password_reset_token (user_id);

alter table outbound_email drop constraint outbound_email_kind_chk;
alter table outbound_email add constraint outbound_email_kind_chk
    check (kind in ('ORDER_CONFIRMED', 'ORDER_HANDED_OVER', 'ORDER_CANCELLED', 'WHOLESALE_RECEIVED', 'ORDER_LINK', 'LOW_STOCK',
                    'PASSWORD_RESET', 'PASSWORD_CHANGED'));

-- Signing out ends the login token on the server too, not only in the browser. Kept (as a SHA-256) until the token would
-- have run out by itself.
create table revoked_token (
    token_hash  varchar(64) primary key,
    expires_at  timestamptz not null
);
