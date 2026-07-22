# Projectory

A Next.js dashboard for public and private GitHub repositories. It reads repository metadata, the latest open pull request, and checkbox progress from a roadmap file.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open <http://localhost:3000>.

Public repositories work without configuration. For private repositories, create a fine-grained personal access token, grant it access to the repositories you want to track, and set read permissions for **Contents** and **Pull requests**. Metadata read access is included by GitHub. Also set a strong username and password; Projectory fails closed if a token is configured without them.

```dotenv
GITHUB_TOKEN=github_pat_your_token
PROJECTORY_USERNAME=your_username
PROJECTORY_PASSWORD=your_strong_password
```

Keep these values in `.env.local`. Never prefix the token with `NEXT_PUBLIC_`; the app's route handler sends it to GitHub from the server only. Browser-native Basic Auth protects the page and API route, so deploy behind HTTPS.

## Roadmap format

Projectory counts GitHub-style Markdown tasks in `ROADMAP.md` (or the path entered when adding a project):

```md
- [x] Finished task
- [ ] Next task
```

Project choices and theme preference are stored in the browser. GitHub API limits apply.

## Next.js and Vite

Next.js does not use Vite. This app uses the App Router and Next.js's default Turbopack bundler. If Vite is a hard requirement, use React with Vite instead of Next.js.
