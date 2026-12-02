# Frontend deployment with S3 and CloudFront

The frontend is deployed by `.github/workflows/deploy-frontend.yml`.

## One-time AWS setup

Create an S3 bucket in `us-west-2` and a CloudFront distribution whose origin is that bucket. Keep the bucket private and use CloudFront Origin Access Control (OAC). Configure the distribution's default root object as `index.html` and add a custom error response for HTTP 403 and 404 that returns `/index.html` with status `200` so React routes work.

## GitHub repository variables

Add these under **Settings → Secrets and variables → Actions → Variables**:

- `AWS_REGION`: `us-west-2`
- `FRONTEND_S3_BUCKET`: the S3 bucket name
- `FRONTEND_CLOUDFRONT_DISTRIBUTION_ID`: the CloudFront distribution ID
- `VITE_API_URL`: `http://insane-stays-backend-alb-968976291.us-west-2.elb.amazonaws.com`

Optional variable: `VITE_GOOGLE_MAPS_MAP_ID` (the Google Maps map ID; leave unset to use the default).

Add this under **Secrets**: `VITE_GOOGLE_MAPS_BROWSER_KEY`, the Google browser key. Without it the build succeeds but the map and address suggestions are hidden. The key is built into the public JavaScript, so restrict it in Google Cloud to the CloudFront URL (`https://<distribution>.cloudfront.net/*`) and the Maps JavaScript and Places (New) APIs.

The existing `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` repository secrets are used by the workflow.

After these are configured, pushing changes to `main` under `frontend/` builds and publishes the site. CloudFront then serves it globally over HTTPS.
