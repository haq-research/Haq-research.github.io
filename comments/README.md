# Article discussions with Giscus

The active Hugo partial loads Giscus for posts with a permanent `comment_id`. Keep this ID unchanged when changing a title or URL. Set `comments: false` on an individual post to hide the widget. Each post can include a `discussion_prompt`.

Giscus maps the exact ID to a GitHub discussion in Announcements. Readers sign in with GitHub. Moderate comments on GitHub. The repository and category IDs in hugo.yaml are public identifiers.

Run `hugo server` to review the site. The widget connects to the real public repository even locally. A first comment or reaction can create a public discussion with a localhost backlink. Test writes only on the published site.

Local Hugo servers use built-in Giscus themes. Production builds use the HTTPS styles in static/giscus for Doto names. The page follows PaperMod theme changes without reloading the editor.

## Retired JSON and Worker prototype

The files below are retained for reference only. They are disconnected from the site. Do not deploy them for Giscus. The previous preview command requires the old templates from commit e8d7476.


Run from the repository root with Hugo Extended and Node 22 or newer.

- `node comments/preview.mjs` prints the path to a local HTML review page. It uses sample comments, simulated verification and in-memory writes. Reload to reset.
- `node --test comments/worker.test.mjs` tests the API with simulated GitHub and Turnstile responses.
- `npx wrangler@4 deploy --dry-run --config comments/wrangler.jsonc` checks the Worker bundle.

## Release

1. Review the independent local `comments-data` branch, then push it with `git push -u origin comments-data`. Keep it separate from main. Every file and its history will be public.
2. Create a dedicated GitHub fine-grained token for this repository with Contents read/write only. Protect main and other development branches against direct writes by the token identity. A repository token is not inherently branch-scoped. Only trusted maintainers should be able to write author badges.
3. Create a Cloudflare Turnstile widget for `haq-research.github.io`. Keep the secret and GitHub token out of Hugo, Git and chat. From the comments directory, run the following commands, entering secrets at Wrangler's prompts. The Worker refuses writes without verification.

```sh
cd comments
npx wrangler@4 login
npx wrangler@4 deploy
npx wrangler@4 secret put TURNSTILE_SECRET
npx wrangler@4 secret put GITHUB_TOKEN
cd ..
```

4. In hugo.yaml set params.commentsApi to the resulting HTTPS Worker origin without a trailing slash, and params.turnstileSiteKey to the public widget key. Both are required to render discussions. Review and merge the feature branch to deploy via the existing Pages workflow.
5. Verify a real read and post on the live site with a non-sensitive test message. Check that only comments-data changed. Test author reply and removal. Removing a comment leaves its prior Git history intact.

The Worker accepts the configured browser origin, validates Turnstile on writes, and limits each IP to approximately 5 posts and 60 reads per minute per Cloudflare location. It uses the current file SHA to retry competing writes and deduplicates retries by UUID. It stops appending near 975 KB per article. Migrate storage before reaching that threshold. The JSON files never contain verification tokens or IP addresses.

## Add articles or moderate

Keep a separate worktree for data. If none exists, run `git worktree add ../haq-comments comments-data`. Use its actual path below. Always pull before editing. If a push conflicts, reapply the operation against fresh data and preserve other readers' changes.

```sh
data=../haq-comments
git -C "$data" pull --ff-only
node comments/seed.mjs "$data"
git -C "$data" status
```

Assign a permanent lowercase kebab-case comment_id in each article's YAML front matter. discussion_prompt is optional. Seeding creates missing files and never replaces existing discussions. Setting comments to false hides the UI on that article. To stop API writes too, move the corresponding JSON file out of database/comments and keep comments set to false so seeding skips it.

For moderation, find the comment ID in database/comments/POST.json. Run one operation per clean worktree, inspect the diff, commit and push.

```sh
node comments/moderate.mjs "$data" POST reply COMMENT_ID "Your reply"
# Or use node comments/moderate.mjs "$data" POST remove COMMENT_ID
git -C "$data" diff
git -C "$data" add database/comments
git -C "$data" commit -m "Update article discussion"
git -C "$data" push
```

A removed parent with replies becomes a placeholder. Guests cannot set the author badge. Author status reflects trusted Git write access. Only publish plain text appropriate for a permanent public record.
