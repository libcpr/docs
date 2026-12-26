# libcpr documentation

Source for [docs.libcpr.dev](https://docs.libcpr.dev), built with Docusaurus and served by GitHub Pages.

|  | Light | Dark |
|--------|--------|--------|
| Start Page | ![Start page light](examples/welcome-light.png) | ![Start page dark](examples/welcome-dark.png) |
| General View | ![General view light](examples/default-light.png) | ![General view dark](examples/default-dark.png) |

## Develop locally

Use the Node.js version specified in `.nvmrc` and a full Git checkout with the release tags.

```sh
git fetch --tags
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000/) for the development preview. Edit Markdown under `docs/`. Files and category metadata in that directory define the sidebar. Use relative Markdown links so internal links resolve within the selected version.

Run `npm run build` to validate links and anchors and write the production site to `build/`. Run `npm run serve` to preview that build.

## Release a docs version

Merge docs changes into `main`. When the library releases, push a matching `X.Y.Z` tag in this **docs repository** pointing to the release-ready docs commit. The Docs workflow validates pull requests and pushes to `main`. A release tag builds and publishes the site.

The build reads the docs at every release tag. The original Jekyll tags are imported into Docusaurus with their historical pages. New tags use the `docs/` tree from the tagged commit. The newest tag is the default, each tag has a permanent `/docs/X.Y.Z/` URL, and the checked-out docs are labeled **Next**.

## GitHub Pages setup

In the repo's **Settings → Pages**, set the source to **GitHub Actions** and configure `docs.libcpr.dev` as the custom domain there. If the `github-pages` environment restricts deployments, allow `main` and release tags there. To publish the first build after merging the migration, or to republish without creating a tag, run **Docs** manually from `main`. See [GitHub Pages publishing settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
