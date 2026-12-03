# Administrative user management

Open [User management](http://localhost:5173/admin/users) as OWNER. The workspace lists safe account metadata and up to 50 recent sessions for each eligible account. It supports profile edits, ADMIN and EDITOR role changes, enable or disable, credential replacement or reset, and individual or all-session revocation. OWNER accounts are protected from these management actions. The account menu offers self-service password changes using the current password and confirmation.

To set up an account, reauthenticate as OWNER, create an ADMIN or EDITOR in disabled status, and copy the one-time credential for secure offline handover. Explicitly enable the account. The recipient must open [Credential setup](http://localhost:5173/admin/activate) and enter the credential and a compliant password. The credential is displayed in the issuance response only and expires after 15 minutes. Neither credential nor reauthentication proof is persisted in browser storage.

The activation row doubles as a pending marker, even after expiry. Enabled accounts with that row cannot sign in. All credential, role and status mutations serialize on the account row. Redemption conditionally deletes only the matching unexpired digest, hashes the new password with Argon2id, revokes sessions and records the successful event in the same transaction. Disabling a pending account retires the digest and keeps the marker. Re-enabling requires a newly issued credential if the previous one was invalidated. Reset disables the account and requires the enable-and-redeem sequence again. No email is sent.

Recent OWNER reauthentication generates a five-minute proof signed by a process-local key and bound to the existing session. Process restarts invalidate proofs. Deployments with multiple API instances must decide how they will handle proof validation and rate limits.


## Phase 04G

Submit a JSON body for every user mutation, including the empty object for actions without action fields. Origin, session CSRF and recent OWNER reauthentication still apply.
