# Dmitrii Bobykin — portfolio

Animation and design portfolio, served at oriurano.dev. SvelteKit + Tailwind v4, prerendered static, served from S3 behind CloudFront.

## local

```sh
npm install
npm run dev
```

Opens on http://localhost:5173.

## structure

```
src/
  routes/
    +page.svelte          Selected work (front page)
    work/[gallery]/       One page per gallery: animation, motion, illustration, identity, 3d
    work/[term=term]/     One page per school term (trimester-1): everything, sorted by category
    about/                About page, with the email address
  lib/
    site.ts               Name, sidebar blurb, email address — edit these here
    data/works.json       Every piece: source file, gallery, title, tool, year, alt text
    data/works.ts         Joins works.json with the converted media
    media/                Web-sized images and clips (generated, committed)
    components/           Sidebar, Gallery (masonry grid), Lightbox, PageHead, Starfield
scripts/
  build-media.mjs         Raw exports → src/lib/media   (npm run media)
  derive-sources.py       Keychain render, the one piece with no image of its own (needs Blender)
  shoot.mjs               Headless-browser screenshots, for checking layout
static/
  favicon.png             The logo mark
portfolio/                Raw exports. NOT committed (1.9 GB of uncompressed renders)
.github/workflows/
  deploy.yml              Build, sync to S3, invalidate CloudFront
```

## adding or changing a piece

1. Put the exported file somewhere under `portfolio/Dima CDA Submission Folder/`.
2. Add an entry to the `works` list in `src/lib/data/works.json`:

   ```json
   {
     "id": "my-new-piece",
     "source": "Harmony/MyNewPiece.gif",
     "gallery": "animation",
     "term": "trimester-1",
     "category": "animations",
     "title": "My New Piece",
     "alt": "What is visible, for screen readers.",
     "tool": "Toon Boom Harmony",
     "year": 2026
   }
   ```

   Opened, a piece shows its title on the left and its tool and year on the right. The older
   entries also carry a `caption` (a sentence or two about the piece); it is not shown anywhere
   at the moment and can be left out.

   Optional keys: `crop` (`{x, y, w, h}` in source pixels), `flatten` (a colour to put behind
   transparent artwork), `margin` (padding around flattened art, as a fraction), `poster`
   (seconds into a clip to use as its still), `inset` (light art with no background: shown
   floating on a dark tile instead of filling it).

3. Run `npm run media`. It needs `ffmpeg` on your PATH and only converts what changed.
4. To feature it on the front page, add its `id` to the `selected` list in the same file.

Stills become WebP; GIFs and video become small looping H.264 clips, which is why 1.9 GB of
exports turns into about 16 MB. The front page order is the order of `selected`; a gallery's
order is the order of `works`.

Galleries are the `galleries` list in `works.json`: a name, plus a one-line `intro` that is
only used as the page's description for search engines.

Every piece also names a `term` and a `category`. Each entry in the `terms` list gets a page
(`/work/trimester-1/`) and a sidebar link, showing all of that term's pieces under a heading per
category, in the order of the `categories` list. For a new term, add it to `terms` and use its
slug on the new pieces; a category with nothing in it for that term is left off the page.
A new gallery gets its page and its sidebar link automatically.

## deploy

The GitHub Action at `.github/workflows/deploy.yml` deploys on every push to `main`. Before the first deploy, set:

**Repo secrets** (Settings → Secrets and variables → Actions → Secrets):

- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`

**Repo variables** (same page → Variables):

- `S3_BUCKET` — bucket name (no `s3://` prefix)
- `CLOUDFRONT_DISTRIBUTION_ID` — e.g. `E1ABCDEF23GHIJ`
- `AWS_REGION` — optional, defaults to `us-east-1`

The IAM user for those keys needs roughly:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:DeleteObject", "s3:ListBucket", "s3:GetObject"],
      "Resource": [
        "arn:aws:s3:::YOUR_BUCKET",
        "arn:aws:s3:::YOUR_BUCKET/*"
      ]
    },
    {
      "Effect": "Allow",
      "Action": ["cloudfront:CreateInvalidation"],
      "Resource": "arn:aws:cloudfront::YOUR_ACCOUNT_ID:distribution/YOUR_DISTRIBUTION_ID"
    }
  ]
}
```

### cloudfront routing note

Trailing-slash URLs like `/about/` need CloudFront to resolve them to `/about/index.html`. Two common setups:

1. **S3 website endpoint origin** — S3 itself serves `index.html` automatically. Works out of the box.
2. **S3 REST API origin (OAC / OAI)** — you need a CloudFront Function that rewrites `/path/` → `/path/index.html`. A minimal viewer-request function:

   ```js
   function handler(event) {
     var req = event.request;
     var uri = req.uri;
     if (uri.endsWith('/')) req.uri = uri + 'index.html';
     else if (!uri.includes('.')) req.uri = uri + '/index.html';
     return req;
   }
   ```

## upgrade path: OIDC instead of access keys

Long-term, prefer GitHub → AWS OIDC over static access keys. Swap the `configure-aws-credentials` step for:

```yaml
permissions:
  id-token: write
  contents: read

- uses: aws-actions/configure-aws-credentials@v4
  with:
    role-to-assume: arn:aws:iam::ACCOUNT_ID:role/github-deploy-oriurano-dev
    aws-region: ${{ env.AWS_REGION }}
```

…plus create an IAM role with a trust policy that allows the GitHub OIDC provider for this repo. No long-lived secrets to rotate.
