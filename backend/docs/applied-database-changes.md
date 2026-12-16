# Applied database changes

Project: `dr-saleh-sabry` (`fsdaxuxilliofkgldcki`)

Applied non-destructive DDL through Supabase MCP:

1. `unify_supabase_auth_and_order_prescriptions`
   - Adds nullable `public.orders.prescription_id`.
   - Adds FK to `public.prescriptions(id)` with `ON DELETE SET NULL`.
   - Adds index `orders_prescription_id_idx`.
   - Creates `private.handle_new_auth_user()` and the `auth.users` insert trigger `on_auth_user_created_profile`. The trigger creates a customer profile for every newly registered Supabase Auth user.

2. `protect_profile_roles_from_self_escalation`
   - Revokes broad profile UPDATE from `authenticated`.
   - Grants UPDATE only on `full_name` and `phone`, so users cannot promote themselves by changing `role`.

3. `lock_profile_creation_to_auth_trigger`
   - Revokes direct INSERT on `public.profiles` from `authenticated`; the Auth trigger owns profile creation.

Verified against the live project:
- `orders.prescription_id` exists and its foreign key exists.
- Auth profile creation trigger exists.
- `authenticated` cannot UPDATE `profiles.role` and cannot INSERT into `profiles`.
- `authenticated` can UPDATE `profiles.full_name`.
- Current table row counts are zero; no existing business records were changed.

These changes are additive and do not delete tables or records.
