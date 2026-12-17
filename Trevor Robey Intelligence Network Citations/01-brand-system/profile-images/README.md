# Profile and listing images

Images for the Trial Graveyard Feed's AWS Marketplace listing (Data as a Service), the AWS seller profile, the Google
Business Profile, the founder's LinkedIn profile and a link preview (og:image) for trevorobeyinc.com. Each one is a
board on the Design canvas "AWS listing and profile images" in claude.ai
(https://claude.ai/artifact/CrKFEG2U6kfGLMB8bxUfT9, private to the operator), whose source is
[`../../workspace/collateral/claude-artifacts/profile-images/project/`](../../workspace/collateral/claude-artifacts/profile-images/project/).
Each PNG here is rendered from its board.

| File | Size | Where it goes | The platform's rule | Board |
|---|---|---|---|---|
| `aws-seller-logo-220x220.png` | 220 × 220, transparent | Partner Central → Settings → Profiles → "AWS Marketplace - Commercial" ([AWS][aws-profile]) | 220 × 220 px, a transparent background, 10 px of padding on each side ([AWS][aws-logo]) | `Main.dc.html` |
| `aws-product-logo-640x320.png` | 640 × 320 (2:1), transparent | the DaaS product's details (`03-platforms/aws-marketplace-daas/RUNBOOK.md`, step 4.2) | 120 to 640 px, 1:1 or 2:1, a transparent or white background ([AWS][aws-logo]) | `AwsProductLogo.dc.html` |
| `aws-listing-1-what-it-is-1560x878.png` | 1560 × 878, no transparency | the product's promotional media, added first: AWS features the first item | 780 × 439 recommended, 16:9 preferred, at most 3480 × 3480; .png preferred, .jpg or .svg, without transparency ([AWS][aws-media]) | `AwsListing1.dc.html` |
| `aws-listing-2-areas-1560x878.png` | the same | promotional media, second | the same | `AwsListing2.dc.html` |
| `aws-listing-3-files-1560x878.png` | the same | promotional media, third | the same | `AwsListing3.dc.html` |
| `gbp-logo-2160x2160.png` | 2160 × 2160 | Google Business Profile → logo | JPG or PNG, 10 KB to 5 MB, 720 × 720 recommended, 250 × 250 at least ([Google][gbp]) | `GbpLogo.dc.html` |
| `gbp-cover-1080x1080.png` | 1080 × 1080 | Google Business Profile → cover photo | the same | `GbpCover.dc.html` |
| `linkedin-cover-1584x396.png` | 1584 × 396 | the founder's LinkedIn profile → background photo | JPG or PNG, under 8 MB, 1584 × 396 recommended ([LinkedIn][li]) | `LinkedInCover.dc.html` |
| `og-image-1200x630.png` | 1200 × 630 | nowhere yet: an og:image for trevorobeyinc.com, which needs a website change | none checked; 1.91:1 is the usual link-preview shape | `OgImage.dc.html` |

[aws-logo]: https://docs.aws.amazon.com/marketplace/latest/userguide/product-submission.html
[aws-media]: https://docs.aws.amazon.com/marketplace/latest/userguide/promotional-media.html
[aws-profile]: https://docs.aws.amazon.com/marketplace/latest/userguide/create-public-profile.html
[gbp]: https://support.google.com/business/answer/6103862
[li]: https://www.linkedin.com/help/linkedin/answer/a568217

## Titles and descriptions for the AWS listing images

AWS asks a title for each image and uses its description as the alt text. These say what each image says, and no
more.

| Image | Title | Description |
|---|---|---|
| 1 | Stopped trials and their stop reasons | The Trial Graveyard Feed: the clinical trials that ClinicalTrials.gov records as terminated, withdrawn or suspended, in 12 therapeutic areas, with the sponsor's stated reason where one was given, a stop-reason code derived from that text by fixed rules, and each trial's lead sponsor and class, dates, enrollment, conditions, interventions, results flag and registry link. |
| 2 | The 12 therapeutic areas | One condition query per area: Alzheimer disease, amyotrophic lateral sclerosis, breast cancer, glioblastoma, idiopathic pulmonary fibrosis, multiple sclerosis, non-small cell lung cancer, nonalcoholic steatohepatitis, pancreatic cancer, Parkinson disease, prostate cancer and sickle cell disease. A trial that matches several areas appears in each. |
| 3 | What each area contains | register.csv, one row per stopped trial in 22 columns; citation-index.csv, in which every nct_id in the register appears exactly once; and data-dictionary.md, with every column, the stop-reason codes and every change the feed makes to the registry's data. Every value is rendered by code, from the registry's records or the feed's own documented additions: no language model writes, summarizes or infers any of it. |

## What is on them, and why

- The three listing images, the Google cover, the LinkedIn banner and the og:image are surfaces in their own right,
  so each carries the entity disclosure word for word. The three logos are marks, so they carry none: the profile or
  listing they sit on carries it (the Design System's Disclosure rule).
- None of them names a price, says the feed is available or promises a refresh schedule. The AWS images carry no URL.
- The two AWS logos are dark ink on a transparent ground, for AWS's light pages; on a dark ground they disappear.
  The canvas draws them on white.
- The AWS seller logo and the Google logo show the mark alone, centred: the mark's ink spans x 0 to 128 of its
  140-unit box, so their SVG crops the viewBox to `0 0 128 64`.
- The listing images are rendered at twice AWS's recommended size, inside its maximum. AWS's 500 × 281 cover image
  is only for videos, so there is none.
- The Google logo is 2160 × 2160 because this flat mark compresses so well that a 720 × 720 PNG is 3.7 KB, under
  Google's 10 KB minimum.
- The Google cover keeps its content inside the square's middle 16:9 band, so a wide crop keeps it. Google may still
  show another photo in its place.
- They are drawn to replace `../google-business-profile/trevor-robey-inc google cover photo.png`, which is left in
  place. It writes the wordmark "TREVOR ROBEY INC" without its comma and full stop, sets the TR in other faces, and
  carries a sparkle mark in its lower-right corner that reads like an image generator's watermark.
- The LinkedIn banner keeps everything right of x 600, to keep clear of the profile photo.
- The og:image isn't on the site yet: adding its `<meta property="og:image">` tag to the pages and deploying them is
  a website change, for the operator to approve.

## Rebuilding them

`node "/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations/workspace/collateral/claude-artifacts/render-exports.cjs" --only profile-images`

It needs a network connection, for IBM Plex from Google Fonts, and stops if the font doesn't load. It renders the two
AWS logos with a transparent background, though their boards are white.
