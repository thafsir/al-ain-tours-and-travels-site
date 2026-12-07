# Plan: removing staff and recovering passwords

There is no email or single sign-on, so recovery has to rely on people and on something only the owner holds. This is the plan, in the order it should be built.

## 1. Removing staff (soft delete, not hard delete)
Never erase a staff row: enquiry history and the audit log point at it, and an admin must always be able to see who did what.

- Add `removed_at` and `removed_by` to `admin_users`, and a **Remove** button on the Staff page (admin only) with a confirmation that explains what will happen.
- Removing a person: deactivates the account, ends all their sessions, frees the username for reuse, and records `staff_removed` in the activity log.
- If they manage others, the admin must pick a new manager for those reportees before removal completes (or choose "no manager").
- Their name stays on past enquiry actions and activity entries (already stored as a name snapshot).
- Guards: the last active admin can never be removed or demoted (already enforced); nobody can remove themselves.
- Optional later: a **Removed staff** tab with Restore, and a yearly purge of very old removed accounts if policy requires it.

Until this is built, **Deactivate** (the "Account is active" switch in Edit staff) does the same job except it keeps the username reserved.

## 2. Forgotten password, step by step
Layered, cheapest first. All steps are rate limited and written to the activity log.

1. **Staff or manager forgets:** they ask their admin, who sets a new password in Edit staff. Build next: a `must_change_password` flag so the person is forced to choose their own password at next sign-in, and the admin never knows it.
2. **Admin forgets:** a one-time **recovery code** sheet. When the admin account is created (and on demand), the system shows 8 random codes once, stores only their hashes, and the owner prints or stores them safely. A `/recover/` page accepts username + one unused code + a new password, then burns that code. Lockout after 5 wrong tries.
3. **Break-glass (works today):** the business owner has the Supabase dashboard. Running the password reset SQL in `README.md` resets any account, including the admin. Keep the Supabase login in a password manager with a second device for two-factor.
4. **When an email address or phone provider is available:** add email or WhatsApp one-time codes for self-service reset. This needs a paid sender (for example Resend or the WhatsApp Business API), so it is deliberately last.

Not recommended: security questions (guessable), or showing existing passwords (they are stored only as hashes and cannot be shown).

## 3. Related safeguards already in place
Lockout after 5 failed sign-ins for 15 minutes, 8 hour session limit, 20 minute idle expiry, password change page, activity log for sign-ins and staff changes.
