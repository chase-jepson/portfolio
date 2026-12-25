# chasejepson.com

My portfolio: every project is a working demo, not a screenshot. It lives at [chasejepson.com](https://chasejepson.com).

Astro builds it as static pages. A small Cloudflare Worker answers the two contact forms and sends the lesson videos in parts.

## Run it

You need Node 24 and pnpm.

```sh
pnpm install
pnpm dev
```

`pnpm build` makes the site in `dist/`. `pnpm test:unit` and `pnpm test:e2e` run the tests. A few tests compare the site with private lists of real names and words. Those lists are not in this repo, so the tests that need them are skipped.

The code in the public repo has no comments, on purpose: they are my working notes, so a script leaves them out.

## About the data

Every store, customer, price, and product in the demos is invented, unless the page says otherwise.

On the site, seven animated clips in the Weedy demo were made by other people. They are not in the public repo. A dancing leaf stands in for each one.

## License

The code is under the MIT license. My words, photos, lessons, and designs are not, and this repo gives no license to reuse them. Fonts and icons by others keep their own licenses. See [LICENSE](LICENSE). Each build writes the licenses of the packages in it to `dist/third-party-notices.txt`.
