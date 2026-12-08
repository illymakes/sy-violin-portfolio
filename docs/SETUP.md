# Shannon Strings — owner setup guide

Updated December 7, 2026, for `illymakes/sy-violin-portfolio`.

This corrected foundation uses regular HTML, CSS, JavaScript and JSON content, matching the approach used for the other Shannon portfolio. **There is no local install or build step.** GitHub checks and uploads the files; Hostinger supplies the PHP used to keep SEO metadata current.

| Work | Branch | Where it appears |
| --- | --- | --- |
| Code changes in VS Code | `dev` | Local review and GitHub checks |
| Shannon's Pages CMS edits | `preview` | `preview.shannonstrings.com` |
| Reviewed, published work | `main` | `shannonstrings.com` |

The live site, remote branches, DNS and account settings have not been changed while preparing this correction. The repository is public: website login does not hide content in GitHub branches.

## 1. Apply the correction after the first patch

These instructions are for the version where you **already applied `shannonstrings-cms-foundation.patch`**. Keep that work. The correction removes the package/build files, restores normal HTML pages, and moves editable content into `content/`.

Download and extract the correction bundle outside the repository. In the VS Code terminal, stay on the branch where you applied the first patch. Replace the example path with the downloaded file's real path:

```sh
git status
git apply --check "C:/path/to/shannonstrings-no-npm-correction.patch"
git apply "C:/path/to/shannonstrings-no-npm-correction.patch"
```

`--check` does not modify anything. Both commands work whether the first patch is committed or still appears in Source Control, provided its files have not been changed since. If checking reports a conflict, keep your changes and compare the affected files; do not reset, force the patch, or reapply the first patch. Any later edits to the old JSON paths must be carried across into `content/`.

Check the Source Control diff. The root HTML pages should be back, `.pages.yml` should point to `content/*.json`, and the former package/template files should be removed. Keep only the new `.github/workflows/site.yml` deployment workflow; the old `.github/workflows/deploy.yaml` must remain deleted on this branch.

### Review locally

Open `index.html` directly in your browser. Check the page layout, images, mobile menu and icons. No terminal server command is needed.

Direct file opening displays the copy saved in the HTML because browsers restrict fetching JSON from `file://`. If you already use VS Code Live Server, it will show JSON content updates too. Use the hosted preview for the full CMS and PHP metadata behavior. Do not install another runtime to continue this setup.

The website reads visible CMS text from `content/*.json` in the browser. The original HTML copy remains as a fallback if JavaScript or JSON loading is unavailable. Hostinger's PHP wrapper separately reads the same JSON for the page head, so current SEO metadata is present in the HTTP response. It does not render CMS body changes server-side.

## 2. Commit dev and create preview

Use the existing `dev` branch if you already created it. If you are still on main with the uncommitted foundation, create `dev` first:

```sh
git switch -c dev
```

Then review and commit all foundation plus correction changes:

```sh
git add -A
git commit -m "Add Pages CMS and plain HTML preview foundation"
git push -u origin dev
```

If `preview` does not exist yet:

```sh
git switch -c preview
git push -u origin preview
git switch dev
```

If it already exists, merge `dev` into it instead of recreating it, preserving any CMS edits. Both branches should contain the corrected foundation. GitHub Actions runs checks; deployment remains disabled until its environment is configured and enabled. These pushes do not update main.

Check **GitHub → Actions → Check and deploy website**. The **Check website** job should pass. A deployment job may say it is disabled; that is expected before hosting setup is complete.

## 3. Create the protected Hostinger preview

Use a separate website/document root for `preview.shannonstrings.com`, outside the public site's web-accessible root. Verify your Hostinger plan has a website slot available. [Hostinger's subdomain instructions](https://www.hostinger.com/support/1583405-how-to-create-and-delete-subdomains-in-hostinger/)

Keep a backup of the current public website and its `.htaccess`. Use GitHub Actions for deployment; do not also connect Hostinger Git auto-deployment to these same directories. The workflow copies only the public file allowlist into `deploy/`, then uploads that folder.

Follow **[CLOUDFLARE_SETUP.md](CLOUDFLARE_SETUP.md)** for the preview root, HTTPS certificate, initial deny-all gate, DNS, Access login, origin header and cache rules. Porkbun remains the registrar.

## 4. Add GitHub environments and credentials

In the repository, open **Settings → Environments** and create exactly:

- `preview`
- `production`

For each environment, configure **Deployment branches and tags → Selected branches and tags**:

| Environment | Allowed deployment branch |
| --- | --- |
| `preview` | `preview` |
| `production` | `main` |

Add the settings below **inside each environment**. Avoid repository-wide enable/path variables; separate values make the destinations easier to review.

| Type | Name | Preview value | Production value |
| --- | --- | --- | --- |
| Secret | `FTP_SERVER` | The preview site's FTP server hostname | The public site's FTP server hostname |
| Secret | `FTP_USERNAME` | FTP login scoped to preview | FTP login scoped to production |
| Secret | `FTP_PASSWORD` | Password for that login | Password for that login |
| Variable | `FTP_SERVER_DIR` | Verified preview document root relative to that FTP login | Verified public document root relative to that FTP login |
| Variable | `DEPLOY_ENABLED` | Keep `false` until preview protection is ready, then `true` | Keep `false` until preview is approved, then `true` |
| Secret | `PREVIEW_ORIGIN_TOKEN` | 64 lowercase hex characters, matching the Cloudflare request-header rule | Not needed |

The names of the three FTP secrets match the original workflow. Existing repository-level secrets may still exist, but define the environment-specific values explicitly, especially for preview. A preview-scoped FTP account is preferable to one that can write to both websites.

`FTP_SERVER_DIR` is relative to the FTP login's view, not necessarily the full Linux path displayed elsewhere. It must end with `/`. The previous production workflow used `/public_html/`; verify that this is still correct for the chosen production credentials. A preview login may expose its own root as `/public_html/` too, or may need another path. Do not copy the production path into the preview environment without checking its FTP login/root.

Transfers use FTPS on port 21 and validate the TLS certificate. `FTP_SERVER` should be the Hostinger server hostname that matches its FTP TLS certificate, not the orange-cloud website hostname. If an old IP-only FTP setting fails certificate validation, use the correct provider hostname; do not put credentials in source code or downgrade to unencrypted FTP.

The workflow uses a new deployment state filename and never uses clean-slate deletion. Existing remote files that were not part of its own earlier deployments remain. This preserves the existing production `.htaccess`, but also means old unrelated server files are not automatically cleaned up. Review/remove obsolete public README/config copies separately if the old whole-repository deployment left any behind.

## 5. Run the first protected preview deployment

Finish the Cloudflare guide and set the **preview** environment's `DEPLOY_ENABLED` to `true`. Keep production disabled for now.

Because the new workflow does not exist on main yet, GitHub's manual **Run workflow** button may not appear. Trigger the first configured preview deployment with a new commit instead:

```sh
git switch preview
git pull --ff-only origin preview
git commit --allow-empty -m "Deploy configured preview"
git push origin preview
```

Watch the Actions run. It should validate and copy the website files, then upload to the preview account/root. Then check `https://preview.shannonstrings.com` through Cloudflare. Follow the authenticated, unauthenticated and direct-origin tests in the Cloudflare guide before treating the preview as private.

Changing a GitHub secret or variable alone does not rerun a previous workflow. Push a new commit as above, or use the manual workflow dispatch after it exists on main. [GitHub manual workflow requirements](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)

## 6. Connect Pages CMS

1. Open [Pages CMS](https://app.pagescms.org/) and sign in with the GitHub account that manages this repository.
2. If its GitHub App is already installed for the other portfolio, update its repository access to include `illymakes/sy-violin-portfolio`. Prefer selected repositories when configuring access.
3. Open this repository in Pages CMS and select the **preview** branch.
4. It should read `.pages.yml` and show Site settings, Home, About, Services, Media, Contact, and the image library.
5. Save a small, reversible test edit to preview. Check the resulting GitHub commit and Actions run, then verify the change appears on the private preview while the public site remains unchanged.
6. Restore the test content and confirm the second save/deployment works.
7. Invite Shannon through the project's Collaborators page using the intended email address.

Pages CMS saves a Git commit on the selected branch. It does not deploy the site itself; Actions performs that step. Collaborators can be invited by email without a GitHub account. [How Pages CMS works](https://pagescms.org/docs/how-it-works/) · [Collaborator instructions](https://pagescms.org/docs/guides/collaborators/)

### Free-plan branch protection

Current Pages CMS Free includes editing, media and collaborators. Restricting a collaborator to certain branches is a **Pro** role feature. Selecting preview is therefore a workflow instruction, not a free-plan permission boundary. [Pages CMS plans](https://pagescms.org/docs/billing/) · [Roles](https://pagescms.org/docs/guides/roles/)

For the free setup, protect `main` in GitHub:

- Require changes through a pull request.
- Require the **Check website** status check after it has appeared in Actions.
- Disable force pushes and deletion.
- Do not give the Pages CMS app a bypass of the pull-request requirement.
- Apply the rule to administrators too if you want your own direct CMS saves on main blocked; avoid a manager/app bypass that would defeat that boundary.
- If you are the only maintainer, do not require an approving review that nobody else can provide. You can still review the diff yourself before merging the PR.

GitHub offers protected branches on public repositories with Free; private repository protection depends on the plan. Confirm the rule is active for this repository. A harmless attempted direct save to main should be rejected rather than publish. [GitHub branch protection](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

## 7. Verify the forms and caching

The existing public integration identifiers are retained in `content/integrations.json`:

| Integration | Existing value |
| --- | --- |
| Formspree | `mvzwrljq` |
| Turnstile public site key | `0x4AAAAAACqQgj_vMKoE1YJE` |
| Analytics | `G-FQ008B1FF2` |

These are public identifiers, not private credentials. Never add the Turnstile secret key to this file or Pages CMS.

In Formspree, verify CAPTCHA is enabled and configured to use the matching Turnstile key/secret. A widget on the webpage alone does not establish server-side token verification. Also review any form restriction to domain so the intended preview host is accepted. [Formspree Turnstile setup](https://help.formspree.io/articles/form-and-project-settings/protecting-your-forms-with-cloudflare-turnstile)

In Turnstile, check that the configured hostnames cover preview. Adding `shannonstrings.com` covers its subdomains; a widget restricted to `www.shannonstrings.com` would not cover the sibling preview host. [Turnstile hostname behavior](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/)

Local forms display a message and never send. Preview forms are deliberately live and clearly labeled, preserving the ability to test the real booking flow. Any test message you send there reaches the real Formspree destination and may count toward its plan usage. Confirm the first controlled submission arrives and that a second submission gets a fresh Turnstile token. No live inquiries were submitted while preparing this code.

Disable Hostinger's Automatic cache for preview. Use the preview-only Cloudflare bypass rule in the separate guide. For production, avoid a broad Cache Everything rule that caches HTML indefinitely. The PHP wrapper versions CSS/JS, but that cannot refresh an already cached old HTML document. Use a new image filename when replacing production imagery, or purge its cache. Start with default Cloudflare caching and verify Hostinger is serving fresh HTML; purge an existing HTML cache when switching the deployment system.

## 8. Publish the approved foundation

When preview, forms and login behave correctly:

1. Back up the production server's existing `.htaccess`. In Hostinger File Manager, append the contents of `ops/cms-routing.htaccess` to that file, preserving its existing rules. This routes the five HTML pages through `render-page.php` once that file arrives in the first deployment; the snippet checks that the wrapper exists so the old site keeps working before then. Preview already includes this routing in its protected template.
2. Set the **production** environment's `DEPLOY_ENABLED` to `true`, with its verified production credentials/root.
3. Open a GitHub pull request with **base: main** and **compare: preview**.
4. Review the changed files and passing **Check website** check.
5. Merge using a normal merge commit, keeping the long-lived preview branch.
6. Watch the production Actions run and verify the public pages and form. Use View Page Source to check a CMS-edited title or description: it must be present before JavaScript runs. If it stays at the fallback value, check the production routing snippet and HTML caches.

This merge replaces the old main deployment workflow at the same time as the source architecture. The new workflow copies the public website files and uploads only `deploy/`.

Use normal merge commits for these long-lived branches; repeated squash/rebase promotion complicates keeping their histories aligned. Do not delete preview after publication.

Sync the published branch back:

```sh
git fetch origin
git switch preview
git pull --ff-only origin preview
git merge origin/main
git push origin preview
git switch dev
git pull --ff-only origin dev
git merge origin/preview
git push origin dev
```

If there is a conflict, inspect and reconcile both versions. Do not choose a blanket overwrite of client content.

## 9. Daily workflow after setup

**Shannon:** Open Pages CMS, confirm `preview`, edit/save, wait for the Actions deployment, and review the protected preview. Ask for publication when ready.

**You, before coding:** Pull the latest dev work and merge the latest preview content into it:

```sh
git fetch origin
git switch dev
git pull --ff-only origin dev
git merge origin/preview
```

Edit and test locally, commit, push dev, then open a **dev → preview** PR. Review any content conflicts before merging. Once preview is approved, open the **preview → main** PR. Sync main back into preview and dev as shown above.

This foundation uses PR-based publishing. No personal access token or browser-based custom publisher is required. A client-facing publish/request button can be added later if desired; it should preserve the same branch checks.

## Recovery

A failed validation or packaging step does not begin an upload. An interrupted FTP upload can leave a partially updated site; rerun deployment from the intended reviewed commit, then check the pages. FTPS is not an atomic release system.

For a bad published change, use a reviewed revert PR and let it deploy, or restore the Hostinger backup as an immediate recovery. Avoid resetting/force-pushing main or preview. Before changing DNS back, preserve the current complete record set so website and email settings remain consistent.

## What still needs account access

The owner must create the remote branches, create the preview website/root, enter FTP/environment settings, connect Pages CMS, invite the client, protect main, and configure Cloudflare/Porkbun. This patch cannot know the FTP paths/passwords, chosen approved email addresses or existing DNS records. Those concrete account settings are intentionally left for the setup steps above.
