# External documentation

The **Tech Writers team** creates and maintains the public integration guides and release notes for Platform Experience Web on Adyen Docs.

## After-payment components

The [After payment overview](https://docs.adyen.com/platforms/components-overview/after-payment) helps platforms choose which components to embed in their dashboards.

The integration guides cover required API roles, server-side session creation, installation through npm or the Adyen CDN, and component initialization. They also explain how to localize components and customize their appearance. Capital has a [separate integration guide](https://docs.adyen.com/capital/integration-steps-components).

## Release notes and CDN integrity hashes

For every stable SDK release, the [Platforms and financial products release notes](https://docs.adyen.com/release-notes/platforms-and-financial-products) include two Subresource Integrity (SRI) hashes for the CDN integration: one for the JavaScript entry and one for the CSS stylesheet.

Find the **Platform Experience components** entry for the SDK version you use and select **Embed script and stylesheet**. Copy the CDN URLs and their matching `integrity` values into the `<script>` and `<link>` tags. When upgrading, update both URLs and hashes together. Browsers reject a file if its contents do not match the supplied hash.

As part of the [release process](architecture/release-process-and-distributions.md), generate the hashes once the files are available on the CDN. Send the Tech Writers team the SDK version, both CDN URLs and their corresponding hashes for publication.
