# Article discussions with Giscus

The active Hugo partial loads Giscus for posts with a permanent `comment_id`. Keep this ID unchanged when changing a title or URL. Set `comments: false` on an individual post to hide the widget. Each post can include a `discussion_prompt`.

Giscus maps the exact ID to a GitHub discussion in Announcements. Readers sign in with GitHub. Moderate comments on GitHub. The repository and category IDs in hugo.yaml are public identifiers.

Run `hugo server` to review the site. The widget connects to the real public repository even locally. A first comment or reaction can create a public discussion with a localhost backlink. Test writes only on the published site.

Local Hugo servers use built-in Giscus themes. Production builds use the HTTPS styles in static/giscus for Doto names. The page follows PaperMod theme changes without reloading the editor.
