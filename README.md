# Ayat Cakes • owner setup

The public site runs from the generated dist folder. Visitors use the bakery's three-step order form. A public Apps Script web app runs as the bakery and records a real Google Forms response through FormApp. It writes to a separate Orders spreadsheet first so a failed email or Forms copy cannot erase an accepted order. Drive receives the reference image directly from Apps Script. No native Google Forms file-upload question is required.

## 1. Set up Google once

1. Sign into the bakery's Google account. It will own the records and send the mail. Go to [Apps Script](https://script.google.com/home) and click **New project**. Name it **Ayat Cakes Orders**.
2. Open **Code.gs** in the editor. Replace the default function with the complete contents of [backend/Code.gs](backend/Code.gs). Save. Set **Project Settings → Time zone** to Eastern Time – Toronto (Montréal, Québec). Use the V8 runtime.
3. Choose **setup** in the function selector and click **Run**. Review the requested Sheets, Forms, Drive and email permissions. Only grant them for your own reviewed project. Do not run doPost manually.
4. In the execution log, bookmark the three links. They open the Orders spreadsheet, the Google Form editor and the private reference folder. Re-running setup after a completed setup prints the same links. Keep these resources restricted to bakery staff. Never give customers the spreadsheet, Drive folder or form editor links.
5. In **Settings** in the spreadsheet, check **B1**. It starts as ayatcakes@gmail.com. Change it to the actual owner inbox if different. Share the private folder with that account only if necessary. The public contact address in HTML is separate. Check it before launch.
6. In the Form editor verify it is accepting responses, does not collect verified emails or limit to one response, and response summaries are off. Keep the generated field order and types. Use this form as a record of website orders. Direct responses through a Forms link will not run the website workflow. Do not share that link, add a file-upload question, link a second response sheet or install a submit trigger.
7. In Apps Script select **Deploy → New deployment → Select type → Web app**. Choose **Execute as Me** and **Who has access → Anyone**. This allows signed-out visitors to submit. If your organization disables anonymous deployments, consult its admin. A signed-in-only deployment will not work for public checkout.
8. Click **Deploy**. Copy the **Web app URL** ending in **/exec**. The editor URL, deployment ID alone, Forms link and /dev test URL do not work here.
9. Open [config.js](config.js) in the website folder. Paste that URL inside the empty quotes after endpoint. Keep the comma. This URL is public. Never paste an access token, password or API key. Optional whatsapp is digits with country code, businessProfile and menu are public HTTPS links. Blank options stay hidden.
10. Run prepareFeedback for the Feedback sheet. For status notifications, include backend/Status.gs in the same project and run enableStatusEmails once as the bakery account. Approve the trigger permission.
11. After future backend changes, save in Apps Script, then use **Deploy → Manage deployments → Edit → New version → Deploy**. Updating the original deployment keeps its URL. Updating GitHub alone will not update Apps Script.

## 2. Preview and QA

Use Node 24 or newer, npm and Python 3. From PowerShell in the project folder:

    npm.cmd ci
    npx.cmd playwright install chromium --only-shell
    npm.cmd run build
    npm.cmd test
    npm.cmd start

Open http://127.0.0.1:8743/ and stop the preview with Ctrl+C. Stop it before running automated tests. Rebuild after editing. Opening the source HTML directly uses a snapshot of the original gallery. New images appear in the build. Automated tests intercept external requests, mock Google services and do not send real emails. A manual order with a configured URL is real.

### First live check

1. Use a signed-out browser session, a small non-sensitive image and a second inbox you control. Submit a pickup marked TEST. Check the request number. A request is pending until the bakery accepts it.
2. Check Orders for one matching row, Forms → Responses for one copy and Drive for the image. Confirm the folder isn't shared publicly. Check Email Logs for the Google Form, Owner and Customer results. OK means the service call succeeded. Verify both inboxes and spam folders yourself, including that only the owner's email has the attachment.
3. After a minute, test delivery with an address and no image. Test invalid fields, a past date and an oversized file. Confirm invalid orders produce no rows.
4. If the network fails, retry unchanged in the same tab. The same key avoids a second row for an unchanged retry. Check Orders before resubmitting after a reload. A FAILED log needs manual follow-up. Duplicate retries do not replay email. Change one Status dropdown at a time in Orders column D to email the customer automatically. Bulk edits are ignored. Check Email Logs for errors. Feedback is private and requires the order ID plus matching email. Each eligible non-cancelled order can receive one submission.
5. If checkout is unavailable, check config.js and rebuild. For access errors check the deployment URL, public access and Apps Script **Executions**. Check the exact blocked host in any security alert. Keep web protection enabled. A missing or unreadable response must never be interpreted as success.

## 3. Publish on GitHub Pages

1. Confirm the business spelling (site uses Ayat), contact inbox, Montréal service area, prices, claims, testimonials, social metrics, allergen policy and photo rights. Replace sample content with verified details. Revoke any previously published ImgBB key. Don't upload customer data to GitHub.
2. Create an empty GitHub repository. With GitHub Desktop add the existing local repository, review files, commit to main, then publish. Alternatively connect your empty remote and push main with Git. Exclude node_modules, dist, local credentials, order exports and test results. The Pages workflow must be included.
3. In **Settings → Pages → Build and deployment** choose **GitHub Actions**. Under **Actions** run **Bake, test and publish** again if necessary. The workflow tests changes, then deploys only dist from main. The site URL is shown in the deployment. For a custom domain or user homepage set **Settings → Secrets and variables → Actions → Variables → SITE_URL** to the exact public HTTPS base URL including the project path and trailing slash. Rerun the workflow.
4. Repeat the signed-out checks from the live website. In Search Console verify the property and submit the generated sitemap.xml. The live build adds canonical and sharing URLs.
5. Add JPG, PNG or WebP photos to images/gallery/birthdays, weddings, cakes, cupcakes, pastries, custom or dessert-boxes. Use descriptive names like pink-rose-wedding-cake.jpg. Commit to main. The workflow generates the gallery and thumbnail images automatically. Avoid private photos. The six original root images are used by the hero, featured and social sections. Matching copies share one published asset. Empty categories are hidden.

## 4. Daily operations

Use Orders as the authoritative register. Update Status in column D. Dashboard and Upcoming Orders read from Orders. Products is a reference list. Updates to product choices must also be made in index.html and backend/Code.gs. Do not rearrange columns. Review logs after every launch. Maintain a retention policy for Forms, Sheets, Drive and email copies. The public endpoint uses input limits, image signature checks, a honeypot and temporary rate limits. These cannot fully prevent spam. Monitor usage, restrict staff access and disable the deployment if abused. Allow two mail recipients per request and monitor [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas). 

References: [Web app deployments](https://developers.google.com/apps-script/guides/web), [Google Form responses](https://developers.google.com/apps-script/reference/forms/form-response), [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app).


## Customer Reviews
Run setupReviews once after initial setup and publish the updated web app. Review comments for personal information in Feedback. F defaults to Pending. Choose Approved to publish, Hidden to withdraw. G must be Yes or Permission confirmed (only with separate permission). Only valid, non-cancelled orders qualify. Comments containing contact details, links or order IDs may be filtered. The website refreshes every minute while reviews are in view.
