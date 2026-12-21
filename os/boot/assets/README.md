# OpenVCP boot assets

`logo_openvcp.png` is copied from the official frontend asset at `frontend/openvcp-ui/public/logo_openvcp.png`.

The detached Ed25519 signature is stored in `logo_openvcp.sig.b64`. The public key is `logo_openvcp.pub.pem` and the SHA-256 digest is stored as Base64 in `logo_openvcp.sha256.b64`.

Run `verify-logo.sh` before packaging. A missing, replaced or altered logo must fail the build. Base64 is only an encoding. The authenticity check is the Ed25519 signature and the digest.

