# HaQ Research

[haq-research.github.io](https://haq-research.github.io/) is a Hugo blog using the PaperMod theme. GitHub Actions builds and publishes the site to GitHub Pages on pushes to `main`.

## Run locally

Install Git and Hugo Extended. The production Hugo version is pinned in [the Pages workflow](.github/workflows/hugo.yml).

```sh
git clone --recurse-submodules https://github.com/haq-research/Haq-research.github.io.git
cd Haq-research.github.io
hugo server --bind 127.0.0.1 --renderToMemory
```

Open [the local blog](http://127.0.0.1:1313/posts/). For an existing checkout, run `git submodule update --init --recursive` to restore the pinned PaperMod version.

**Local previews use live GitHub Discussions.** Posting or reacting can create a public discussion. See [comment configuration](comments/README.md).

## Write an article

Use `content/posts/my-article.md` for text or `content/posts/my-article/index.md` for a page bundle with images in an adjacent `images/` folder. Start with YAML front matter like this.

```yaml
---
title: "My article"
slug: my-article
date: 2026-12-31
draft: true
summary: "A short description for the blog listing."
tags: ["Engineering"]
comment_id: my-article
discussion_prompt: "How would you approach this problem?"
---
```

Set the publication date and choose a unique, permanent `comment_id`. Keep it stable when renaming the article. Use `hugo server --buildDrafts --buildFuture` for unpublished work. Remove the draft flag when ready. The listing is at `/posts/` and individual articles use `/blogs/<slug>/`.

## Review and publish

Work on a feature branch. Run a clean build before merging and check the article, links, images, discussion widget and reading indicator on desktop and mobile.

```sh
hugo --minify --destination "$(mktemp -d)"
```

Commit source changes only. Hugo generates `public/` and `resources/_gen/` locally. After merging to `main`, check the [Pages deployment](https://github.com/haq-research/Haq-research.github.io/actions/workflows/hugo.yml) and the published article.

## Site files

- `hugo.yaml` configures navigation, article URLs and Giscus.
- `layouts/partials/` and `layouts/shortcodes/` extend PaperMod without editing the submodule.
- `assets/css/custom.css` and `assets/js/` implement site styling, discussions and reading progress.
- `static/giscus/` contains the light and dark comment themes.
