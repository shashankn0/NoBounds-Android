# Pairing and solo account test plan

Use two test accounts that you own. The backend is the real production project, so never touch other users' data.

| Scenario | Expected result |
|---|---|
| Sign up and remain unpaired | Main tabs open and the solo Home banner invites the partner. |
| Add a habit while solo | The habit is saved with no couple ID and appears on Home and Calendar. |
| Generate an invite code | The pairing screen shows the code and the app remains usable while waiting. |
| Accept the code from the second account | A couple is created and both accounts enter couple mode. |
| Merge habits created before pairing | Both habits use the same couple ID and no habit is deleted. |
| Open Chat on both accounts and reply to the weekly prompt | Both accounts show the same prompt, and each reply appears in the shared chat on the other account. |
| Relaunch while paired or unpaired | The session restores the correct mode without a login prompt. |

Run the flow with an emulator and a physical device, or use separate sign-in sessions for the two accounts.
