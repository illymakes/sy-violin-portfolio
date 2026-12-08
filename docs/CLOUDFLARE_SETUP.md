# Private preview: Hostinger, Porkbun and Cloudflare

Prepared for `shannonstrings.com` on December 7, 2026.

Keep the domain registered at Porkbun and keep the website at Hostinger. Use Cloudflare for DNS and the email login on `preview.shannonstrings.com`. This setup uses GitHub Actions to validate and deploy the site; do not also connect Hostinger's Git deployment to these same directories.

| Location | Branch | Purpose |
| --- | --- | --- |
| Local VS Code checkout | `dev` | Development and local testing |
| `preview.shannonstrings.com` | `preview` | Pages CMS edits and client review |
| `shannonstrings.com` | `main` | Approved public website |

Cloudflare Access authenticates people. A separate shared secret protects the preview files at Hostinger against requests that bypass Cloudflare. These are two different settings, and both must work before the preview should be treated as private.

Pages CMS keeps its own sign-in at `app.pagescms.org`: GitHub for the manager, or the invited email for a collaborator. Access controls viewing this website; it does not grant editing permission in Pages CMS.

The GitHub repository is currently public. This login protects the preview website, not the source files or content committed to public GitHub branches. Use a private repository too if unpublished drafts must be confidential at the source.

## 1. Create a separate preview website in Hostinger

In Hostinger, add `preview.shannonstrings.com` as an **independent PHP/HTML website** on the hosting plan. Hostinger recommends this method for subdomains that need their own settings. Record its document root, IP address and FTP connection details. [Hostinger subdomain instructions](https://www.hostinger.com/support/1583405-how-to-create-and-delete-subdomains-in-hostinger/)

Use its own document root, separate from the production site's root. A folder beneath the public website, such as the production site's `public_html/preview`, can also be reachable at `shannonstrings.com/preview/`. The independent website avoids that second public route and keeps production deployments separate.

Use the GitHub Actions setup instructions included with this project to configure the `preview` and `production` environments. Each environment needs the `FTP_SERVER`, `FTP_USERNAME` and `FTP_PASSWORD` secrets, plus the `FTP_SERVER_DIR` variable for its own website root. Keep `DEPLOY_ENABLED` unset or `false` until that environment is ready; set it to `true` to enable deployment. The deployment uploads only the allowlisted website files staged in `deploy/`; it does not upload the whole source repository.

Provision Hostinger's HTTPS certificate **before** the private preview deployment installs its origin gate. Keep the new website empty or on a temporary placeholder during this setup. If Hostinger needs a DNS-only record to issue its certificate, complete issuance before putting preview content there, then restore Cloudflare proxying. [Hostinger SSL troubleshooting](https://www.hostinger.com/support/5613445-how-to-fix-a-failed-lifetime-ssl-installation-in-hostinger/)

If certificate issuance is waiting for DNS, complete the records in section 2, then return here. Keep the preview root empty until its certificate and initial gate are ready.

After the preview certificate is active, copy `ops/preview-access/deny-all.htaccess` to the preview root using Hostinger File Manager and name the uploaded file `.htaccess`. Do this **before the first website upload**. This initial gate blocks the site while its files are being uploaded. Complete the Cloudflare and token steps below, then enable the preview deployment; the deployed, token-protected `.htaccess` replaces the initial deny-all file.

Production's existing server `.htaccess` must be preserved. Preview uses the new deployment-generated `.htaccess` in its independent root; hand edits to that preview file will be replaced on deployment. Verify that Apache/LiteSpeed actually enforces these rules on this hosting account before relying on the preview's privacy.

## 2. Move DNS management to Cloudflare

Porkbun remains the registrar. Cloudflare's standard Free-plan setup uses Cloudflare nameservers; this is a DNS change, not a domain transfer. [Cloudflare full setup](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/)

1. In Cloudflare, add `shannonstrings.com` and select the Free website plan.
2. Compare the imported DNS records with the current authoritative DNS provider. Preserve the apex, `www`, other subdomains, MX, SPF, DKIM, DMARC, and service-verification records. Cloudflare's scan can miss records.
3. Add an `A` record named `preview` pointing to the IP assigned to the preview website in Hostinger. Do not guess the address from production.
4. If DNSSEC is currently active, disable the old DNSSEC configuration at the registrar before changing nameservers.
5. Copy Cloudflare's assigned nameservers. In Porkbun, open the domain's **Details → Nameservers** editor, replace the existing entries, and save.
6. Wait until Cloudflare reports the domain as **Active**. Verify the public website and domain email still work. Re-enable DNSSEC using Cloudflare's settings once the migration is complete.

Porkbun's instructions explain the nameserver controls and warn that hosted services need their records preserved when changing DNS providers. [Porkbun nameserver instructions](https://kb.porkbun.com/article/22-how-to-change-your-nameservers)

The preview web record must be **Proxied**, shown by an orange cloud. Keep mail-related hosts and verification records DNS-only when their providers require it. Once Hostinger has a valid certificate for the preview hostname, select **SSL/TLS → Full (strict)** in Cloudflare. Do not use Flexible for this setup. [Full (strict) requirements](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/)

If Hostinger CDN is enabled, disable it before using Cloudflare as the CDN/proxy. Hostinger advises using one CDN at a time. [Hostinger connectivity guidance](https://www.hostinger.com/support/which-web-standards-and-connectivity-features-are-supported-at-hostinger/)

## 3. Add the approved-email login

In Cloudflare Zero Trust:

1. Open **Integrations → Identity providers**.
2. Add **One-time PIN** if it is not already available. It is no longer added automatically to new organizations.
3. Open **Access controls → Applications → Create new application**.
4. Choose **Self-hosted and private**, then **Add public hostname**.
5. Name the application `Shannon Strings Preview` and set its hostname to `preview.shannonstrings.com`. Leave the path blank so the application covers the whole website, including images and scripts.
6. Add an **Allow** policy with **Include → Emails** containing your approved developer and client email addresses. Enter the complete addresses.
7. Enable **One-time PIN** as the application's login method. A 24-hour session is a practical starting point.
8. Save the application.

Do not add a general **Bypass → Everyone** policy to the preview application. Anyone without a matching Allow policy should remain blocked. A code is sent only to an approved address, even though the login screen gives the same confirmation message to blocked addresses. [OTP instructions](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/) · [Application setup](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) · [Access policies](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/)

The Zero Trust Free plan currently allows up to 50 users. The website's Free plan and Zero Trust configuration are separate parts of the Cloudflare account. [Cloudflare pricing](https://www.cloudflare.com/plans/)

### Certificate renewal exception

The origin gate allows certificate-validation files under `/.well-known/acme-challenge/`. Access can still block those requests at Cloudflare. If Hostinger uses HTTP certificate validation, create a **second, more specific Access application** for:

```text
preview.shannonstrings.com/.well-known/acme-challenge/*
```

Give only that application a **Bypass → Everyone** policy. This narrow path is for certificate-validation files, never website content, credentials or uploads. Leave the main preview application's Allow policy in place. Verify the actual validation URL is accessible without a login; a made-up filename normally returns 404. Coordinate with Hostinger if its certificate uses a different validation method or path rather than broadening the exception.

Cloudflare documents that Access and other rules can interfere with HTTP validation. [Validation troubleshooting](https://developers.cloudflare.com/pages/configuration/debugging-pages/) · [Access path matching](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/)

## 4. Protect the Hostinger origin with a shared secret

The preview deployment prepares a server-side `.htaccess` gate. All normal requests to that preview root, including assets, need the expected `preview.shannonstrings.com` host and the correct `X-Preview-Origin-Key` request header. The certificate-validation path described above is the only public exception.

### Generate and store the secret

In the VS Code **PowerShell** terminal on Windows, run the following built-in commands. Nothing needs to be installed:

```powershell
$previewBytes = New-Object byte[] 32
$previewRng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$previewRng.GetBytes($previewBytes)
$previewRng.Dispose()
-join ($previewBytes | ForEach-Object { $_.ToString('x2') })
```

This generates **64 lowercase hexadecimal characters**. Copy the value to your password manager, then add it to GitHub:

**Repository → Settings → Environments → preview → Environment secrets**

| Secret name | Value |
| --- | --- |
| `PREVIEW_ORIGIN_TOKEN` | The generated 64-character token |

Use exactly the same value in Cloudflare in the next step. The workflow supplies this secret to preview deployment packaging. It is not a committed source file, a CMS setting, or a client password. Do not paste it into Pages CMS, website JavaScript, a URL, a public issue or a screenshot.

### Set the request header in Cloudflare

Open the `shannonstrings.com` zone's **Rules → Overview** and create a **Request Header Transform Rule**. The action may be labeled **Modify Request Header**.

Name: `Shannon Strings preview origin key`

Matching expression:

```text
http.host eq "preview.shannonstrings.com"
```

Action:

| Setting | Value |
| --- | --- |
| Operation | Set static — overwrite any supplied value |
| Header name | `X-Preview-Origin-Key` |
| Header value | The same token saved as `PREVIEW_ORIGIN_TOKEN` |

Save and enable the rule, then run the preview deployment. This is a **request** header sent from Cloudflare to Hostinger. Never configure it as a response header sent to visitors. Cloudflare supports setting custom request headers and overwriting a client-provided value. Do not rename it to a reserved `CF-` or `X-CF-` header. [Request header rules](https://developers.cloudflare.com/rules/transform/request-header-modification/)

Cloudflare Transform Rules are available on the Free plan, currently with 10 active rules. The hostname equality expression above does not require paid regular-expression support. [Transform Rules availability](https://developers.cloudflare.com/rules/transform/)

### What this protection does

Cloudflare Access checks the visitor's identity. The Hostinger gate checks that the request carries the private origin token. A direct request without the token receives **403 Forbidden**. A missing or invalid deployment token must not produce a public preview.

This is **shared-secret origin protection, not Access JWT verification**. Someone who obtains the token could use it to reach the origin directly. Cloudflare describes secret-header origin protection as moderately secure. Keep the token private, keep the Access application enabled, and rotate both copies together if the token is exposed. Avoid a deployment artifact or log that exposes the generated secret-bearing `.htaccess`.

A stronger future option is origin-side validation of Cloudflare's signed Access JWT, or Cloudflare Tunnel with **Protect with Access** enabled. Those options require additional server capabilities and are not implemented by this website foundation. [Origin protection methods](https://developers.cloudflare.com/fundamentals/security/protect-your-origin-server/) · [Access JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)

This uses Cloudflare's public-origin Access support and the hosting server's `.htaccess` handling. It installs no Tunnel or server daemon. Confirm that the preview root honors the generated gate using the tests below; the login screen alone does not prove that the origin is protected.

## 5. Keep preview changes fresh and out of search results

Add a Cloudflare **Cache Rule** with this expression:

```text
http.host eq "preview.shannonstrings.com"
```

Choose **Bypass cache**. A `CF-Cache-Status: DYNAMIC` response can be normal for this rule. [Cache Rule settings](https://developers.cloudflare.com/cache/how-to/cache-rules/settings/)

Add a **Response Header Transform Rule** with the same expression and these **Set static** actions:

| Response header | Value |
| --- | --- |
| `X-Robots-Tag` | `noindex, nofollow, noarchive` |
| `Cache-Control` | `private, no-store, max-age=0` |

The response rule controls what the browser receives; it does not replace the separate Cloudflare Cache Rule. Cloudflare makes its caching decision before response header transforms run. [Response header rules](https://developers.cloudflare.com/rules/transform/response-header-modification/)

In the preview website's Hostinger dashboard, turn off **Automatic cache** and purge existing cached content. Hostinger's Cache Manager affects LiteSpeed server cache, separately from CDN caching. [Hostinger Cache Manager](https://www.hostinger.com/support/6215624-how-to-use-cache-manager-at-hostinger/)

Keep these rules scoped to the preview hostname. Noindex is indexing guidance; the Access application and origin gate provide the access control.

## 6. Verify the working setup

1. In a private browser window, open the preview homepage and a direct image or CSS URL. Both should require the Access login.
2. Sign in with an approved email. Check every page and that images, CSS and scripts load.
3. In a separate private session, try an unapproved email. It must not grant access. Cloudflare may still display its generic code-sent message.
4. Confirm the ordinary public site remains accessible without a login.
5. In the authenticated browser's Network panel, inspect a preview response: the noindex and no-store headers should be present. Check that the secret is absent from response headers and page source.
6. Test direct-origin access as shown below. The tests deliberately do not send the secret.

### Direct-origin test on Windows

Replace `203.0.113.10` with the preview website's actual Hostinger IP. This example address is a placeholder. Run these in the VS Code terminal:

```powershell
curl.exe -I --resolve preview.shannonstrings.com:443:203.0.113.10 https://preview.shannonstrings.com/
curl.exe -I --resolve preview.shannonstrings.com:443:203.0.113.10 https://preview.shannonstrings.com/css/styles.css
curl.exe -I --resolve preview.shannonstrings.com:80:203.0.113.10 http://preview.shannonstrings.com/
```

`--resolve` preserves the hostname and TLS server name while connecting directly to Hostinger. The HTTPS homepage and CSS requests should return **403**. HTTP may redirect to HTTPS first; it must not serve preview content. On macOS/Linux, use `curl` instead of `curl.exe`.

Do not add `-k` to hide certificate failures. Fix the origin certificate or hostname first. A timeout or TLS failure does not verify the `.htaccess` gate.

Also check that `https://shannonstrings.com/preview/` does not expose the preview copy. Finally, edit a harmless CMS field on `preview`, wait for its GitHub Actions deployment, and confirm that only the preview changes. Revert the test field when finished.

## If something fails

| Symptom | Check |
| --- | --- |
| Allowed email receives no code | Exact email in the Allow policy; One-time PIN enabled; spam filtering |
| Login succeeds but every preview request returns 403 | The two token values match; request-header rule is enabled and matches the preview hostname; latest preview deploy succeeded |
| Direct origin returns website content | Gate is missing, ignored or deployed to the wrong root; stop treating the preview as private and correct it before adding unpublished content |
| Cloudflare returns 526 | Hostinger certificate is valid for `preview.shannonstrings.com` and Full (strict) prerequisites are met |
| Old preview content remains | GitHub deployment result; preview destination directory; Hostinger server cache; Cloudflare Cache Rule; browser cache |
| Certificate renewal cannot validate | The actual ACME challenge URL is reachable through the narrow Access exception and the origin gate |

For token rotation, update the Cloudflare request-header value and GitHub `preview` environment secret together, then redeploy preview. A brief 403 interval while the two sides differ is expected; do not remove the origin gate to avoid that interval.
