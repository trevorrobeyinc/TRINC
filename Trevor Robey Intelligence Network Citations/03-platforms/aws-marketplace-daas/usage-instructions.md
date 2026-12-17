# Usage instructions: the Trial Graveyard Feed on AWS Marketplace

> Two texts for buyers:
> - **Text A** goes into the product's usage instructions in Partner Central (`RUNBOOK.md`, step 4).
> - **Text B** is the email you send a buyer once their access is granted ("Each new buyer").
>
> Both are drafts. "Within one business day" waits on decision sheet item 9. Run `trinc-business:brand-check` on
> the final wording before either reaches a buyer.

## Text A: usage instructions for the listing

**After you subscribe**

1. Choose **Set up your account**. AWS Marketplace takes you to our registration page.
2. Tell us who to contact: your name, work email and company, and, if you like, how you plan to use the data.
3. Once AWS Marketplace confirms your subscription's license, we give your AWS account read access to the feed's
   Amazon S3 bucket within one business day, and we email you at the work email you gave us when it is ready.

**Reading the feed**

The feed is in the Amazon S3 bucket `trinc-daas-feed-833390816446`, in US East (N. Virginia), `us-east-1`. The
bucket uses Requester Pays: your AWS account pays the standard Amazon S3 request and data transfer charges for what
it downloads.

The IAM identity you use needs these permissions:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": "s3:ListBucket", "Resource": "arn:aws:s3:::trinc-daas-feed-833390816446" },
    { "Effect": "Allow", "Action": "s3:GetObject", "Resource": "arn:aws:s3:::trinc-daas-feed-833390816446/*" }
  ]
}
```

To list the feed and download the latest revision with the AWS CLI:

```bash
aws s3 ls s3://trinc-daas-feed-833390816446/current/ --request-payer requester
aws s3 sync s3://trinc-daas-feed-833390816446/current/ ./trial-graveyard-feed/ --request-payer requester
```

Every request must name the requester as the payer: `--request-payer requester` in the AWS CLI, or `RequestPayer`
set to `requester` in an AWS SDK. Amazon S3 refuses a request without it.

**What the bucket holds**

- `current/`: the latest revision, with one folder per therapeutic area and the feed's README and NOTICE at the top.
  Each area's folder includes a data dictionary that describes its files and columns.
- `revisions/<as_of>/`: each revision we publish, under the date of its ClinicalTrials.gov snapshot (`YYYY-MM-DD`).

**Source and use**

Source data: ClinicalTrials.gov (U.S. NIH / NLM), public domain. Each revision reflects the registry as of its
`as_of` date, and the registry may update, correct or withdraw records after that date. Research and informational
use only. Not clinical decision support.

Questions: trevor@trevorobeyinc.com

Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited
liability company.

## Text B: the access email

**Subject:** Your access to the Trial Graveyard Feed is ready

Hello *name*,

Your AWS account *account ID* can now read the Trial Graveyard Feed, in the Amazon S3 bucket
`trinc-daas-feed-833390816446` (US East (N. Virginia), Requester Pays).

To list it and download the latest revision:

```bash
aws s3 ls s3://trinc-daas-feed-833390816446/current/ --request-payer requester
aws s3 sync s3://trinc-daas-feed-833390816446/current/ ./trial-graveyard-feed/ --request-payer requester
```

The identity you use needs `s3:ListBucket` on the bucket and `s3:GetObject` on its objects; the listing's usage
instructions include the policy. Each area's folder includes a data dictionary, and `revisions/<as_of>/` holds each
revision we have published.

Source data: ClinicalTrials.gov (U.S. NIH / NLM), public domain. Research and informational use only. Not clinical
decision support.

If anything doesn't work, reply to this email.

Trevor Robey
Trevor Robey, INC. · trevor@trevorobeyinc.com

Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited
liability company.
