# NoBounds Android

NoBounds is a private app for long-distance couples. This is the Android version, and it is on Google Play. It shares one Supabase backend with the iOS app, so an Android user can pair with an iPhone user.

<p>
  <img src="docs/images/home.png" width="240" alt="Timeline tab with the week calendar, an invite button and memory filters">
  <img src="docs/images/pets.png" width="240" alt="Play tab with two pixel art dogs, a message box and pet cards">
  <img src="docs/images/flashcards.png" width="240" alt="Japanese flashcard with buttons for Still learning and Got it">
</p>

## What it does

- Sign up with email, use the app alone, or pair with a partner by invite code
- Share photos, answer a weekly prompt and chat
- Track habits, to-dos, memories, important dates and the next visit
- Save date and gift ideas, and send a weekly note, quote or link
- Choose pets, play small games and study flashcards
- Track a cycle and choose what a partner can see

## What is missing

- Google sign-in: only email and password work
- A home screen widget, which the iOS app has
- Online games: Tic-Tac-Toe and Draw & Guess are played on one phone
- Confirmed push delivery: the code is in place, but I have not checked that every notification arrives

## Built with

Expo SDK 57, React Native, TypeScript, Expo Router and Supabase.

| Folder | What is in it |
|---|---|
| `src/app/` | Screens. The file path sets the route |
| `src/components/` | Shared interface parts |
| `src/contexts/` | Sign-in, couple and theme state |
| `src/lib/` | Supabase client and data access |
| `supabase/schema.sql` | Old database snapshot. Do not run it |

## Run it

You need the Supabase URL and key from the team. They connect to the live database, so only use test accounts you own.

1. Run `npm install`.
2. Create `.env.local` with `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
3. For an Android build, add `google-services.json` to the main folder and run `npm run android`.
4. Next time, run `npm start`. Restart it after changing `.env.local`.

## Test it

```powershell
npm test
npm run typecheck
npm run lint
```

The tests use a fake Supabase client and never touch real data. Pairing needs two accounts: see the [manual test](docs/manual-pairing-test.md).

## License

All rights reserved. The Expo starter code keeps its MIT license. See [LICENSE](LICENSE).
