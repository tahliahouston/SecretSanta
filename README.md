# Secret Snowfall

A pixel-art Secret Santa app using React, Firebase Authentication, and Cloud Firestore.

## Firebase Console setup

1. Open Firebase Console → **Authentication** → **Sign-in method**.
2. Enable **Email/Password** and **Anonymous** providers.
3. Under Authentication → **Users**, add this admin account:
   - Email: `tahli@secretsanta.app`
   - Password: use the private password chosen by the organizer.
4. Create a Cloud Firestore database if one does not exist.
5. Publish the contents of `firestore.rules` in Firestore → **Rules**, or deploy them with Firebase CLI.

The website displays the username `Tahli` and maps it to the Firebase email above. The password is never stored in the React source.

## Run locally

```bash
npm install
npm run dev
```

## Deploy with Firebase Hosting

```bash
npm run build
npx firebase-tools login
npx firebase-tools use secretsanta-1063c
npx firebase-tools deploy --only firestore:rules,hosting
```

`firebase.json` includes the single-page-app rewrite needed for `/group/{groupId}` invite links.

## Data model

- `groups/{groupId}`: group metadata and owner UID
- `groups/{groupId}/participants/{participantId}`: display name and anonymous claimant UID
- `groups/{groupId}/draws/{participantId}`: private assigned recipient

The organizer creates a group, adds at least three people, and locks the draw. Locking creates a one-to-one derangement. Participants authenticate anonymously, atomically claim their name, and can only read that name's assignment. Firebase persists the anonymous account in the browser so the result remains available on return.
