# Blob storage review

Blob 0.8 and Doctor 0.14 cover four constructors. The original scanner
looked for a store inside a host call. Here each constructor returns the
store itself. The old S3 recipe also named the custom client factory while
its generated code used the AWS SDK factory. Consumers selecting that
recipe by name should use awsS3BlobStore with the aws-s3 subpath.

| Entry point          | What Doctor can establish                                                                        | What still needs a runtime test                                        |
| -------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| localBlobStore       | Nonblank root and literal nonnegative integer mode                                               | Filesystem permissions, persistence and capacity                       |
| s3BlobStore          | Bucket and client argument, independent of AWS packages                                          | Custom client methods, endpoint and signing support                    |
| awsS3BlobStore       | Bucket, client argument and three AWS peer versions. The awsS3Client helper also activates peers | Credential provider chain, region, bucket policy and multipart support |
| uploadThingBlobStore | SDK, literal ACL and token fallback when no API or token is supplied                             | Account permissions and signed reads                                   |

Run `bun run build && bun tests/blob-consumer.mjs` in Doctor. Set
BLOB_SPEC to a file tarball to test an unreleased build. Set ABSOLUTE_SPEC
to include the framework CLI. The fixture begins without optional SDKs and
installs them in a second pass. It exercises a real local round trip.
For multipart transfers run Blob’s AWS integration test with a disposable
S3-compatible endpoint. The release check used S3rver on loopback.

No app or provider code runs during this source scan. Dynamic values are
unverified. A missing SDK needed by a selected factory fails even when
its configuration is dynamic. A recipe can construct its own client using
S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY. Those variables are not universal
requirements for an SDK client passed by the application. Inspection is
a separate API. Upload limits and inspection outcomes remain runtime checks.
