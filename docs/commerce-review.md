# Commerce and printer diagnostics

Use Doctor 0.15 or AbsoluteJS beta.531. The host packages and the adapters
each publish their part of the contract. Add the packages you use as direct
dependencies. Older versions can still provide manifest discovery.

| Package under @absolutejs        | Reviewed release | Check                                                                                                 |
| -------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------- |
| commerce                         | 0.40.1-beta.66   | Independent payment, shipping and email providers. Required payment input on createStorefrontCheckout |
| commerce-stripe                  | 0.25.1-beta.16   | SDK peer, secretKey and either webhookSecret or a nonblank entry in webhookSecrets                    |
| commerce-resend                  | 0.19.19-beta.6   | apiKey and from                                                                                       |
| commerce-easypost                | 0.19.19-beta.5   | apiKey                                                                                                |
| commerce-barcodes                | 0.1.1            | Optional standalone printer                                                                           |
| commerce-barcode-adapter-browser | 0.1.1            | Renderer peer, optional ID and transport                                                              |
| commerce-barcode-adapter-zpl     | 0.1.1            | Resolution, optional ID and transport                                                                 |

Run `absolute doctor --commerce` or `absolute doctor --commerce-barcodes`.
Use an adapter flag such as `--commerce-stripe` for a narrower report.
A focused host reads the matched adapter's SDK requirements and directly
referenced recipe keys. It never runs an unselected adapter provider.

For example, passing the result of createEasyPostProvider as payment fails.
A custom object with createCheckout is legitimate and stays unverified.
A literal key supplied directly does not require the recipe's environment
variable. Direct process.env and Bun.env reads of declared names, including
an empty-string fallback, use the existing key-presence check. Secret values
are never included in results. Runtime code owns webhook verification and
the final choice of credentials.

The barcode package has no printer constructor. PrintRequest.printer is a
destination name. Browser and ZPL adapters accept manual handling without a
transport. The label renderer and the package's GTIN and GS1 validators
remain responsible for document data. Doctor does not contact vendors, send
email, purchase labels, verify credentials or prove physical delivery.

After building Doctor, run `bun tests/commerce-consumer.mjs`. Set
ABSOLUTE_SPEC to test a framework version. The isolated test first omits
the Stripe and browser renderer peers, then installs both. Only the
controlled test invokes rendering and mock transports. The scanned
application throws if executed.
