# Retail CRM Desktop

A Windows app for tracking phone enquiries at a Samsung Exclusive Store. Staff can record a visitor's budget and preferred model, find the enquiry later, and update its status after a purchase.

![Customer dashboard with interest filters, budget range and CSV export](screenshots/dashboard.webp)

*The screenshots use demonstration records.*

## From enquiry to follow-up

1. **Record a visit.** Enter the customer's name and WhatsApp number. Add a budget, address and preferred model when available.
2. **Find a lead.** Search by name or number, filter by interest and budget, or export a CSV for review.
3. **Record the outcome.** Edit the enquiry when a customer makes a purchase.
4. **Follow up.** A separate n8n workflow selects pending records, prepares a visit or purchase message and updates the messaging flag after the API request succeeds.

<details>
<summary>View the customer entry form</summary>

<img src="screenshots/customer-form.webp" width="380" alt="Add Customer form">

</details>

## Architecture

```mermaid
flowchart TD
    A[Electron desktop window] --> B[HTML, CSS and JavaScript]
    B -->|Local REST API| C[Express on Node.js]
    C <--> D[(MySQL)]
    E[Scheduled n8n workflow] <-->|Read enquiries and update status| D
    E --> F[WhatsApp messaging API]
```

Electron starts Express in the same process. When MySQL is unreachable, the desktop window displays a troubleshooting page. The renderer runs with context isolation enabled and Node integration disabled.

### WhatsApp automation

![Scheduled n8n workflow with separate message routes](screenshots/automation.webp)

The [companion workflow](https://github.com/surajkumar-codes3377/whatsapp-crm-automation) runs separately. Its public template requires credentials and a messaging endpoint. The status flag helps avoid repeat sends. API acceptance alone does not confirm delivery.

<details>
<summary>View the MySQL table and messaging status</summary>

![MySQL Workbench showing demonstration enquiries and the whatsapp_sent column](screenshots/database.webp)

</details>

## Local development

This repository contains source files recovered from the packaged Windows app. The original installer configuration and a fresh development build have not been verified.

1. Install Git, Node.js with npm, and MySQL. Clone the repository and install the backend dependencies.

   ```powershell
   git clone https://github.com/surajkumar-codes3377/retail-crm-desktop.git
   Set-Location retail-crm-desktop
   npm ci --prefix server
   ```

2. Review `server/schema.sql` before importing it into a separate test database. Check whether the schema already supports Purchased before applying `server/migration_add_purchased.sql`.
3. Check the environment variable names in `server/server.js` and configure a local `server/.env` with test credentials. Keep this file out of Git.
4. The desktop entry point is `electron/main.js`. With Electron installed locally, the development launch command to try from the repository root is `npx electron .`. Keep the external workflow inactive during testing.

## Source guide

| Path | Responsibility |
| --- | --- |
| `electron/main.js` | Starts the server and opens the desktop window |
| `electron/error.html` | Displays database startup errors |
| `index.html`, `style.css`, `app.js` | Dashboard, form and interface behaviour |
| `data.api.js` | Client requests to the local API |
| `server/server.js` | Express server and MySQL integration |
| `server/schema.sql` | Database structure |

## Author

[Suraj Kumar](https://github.com/surajkumar-codes3377) · BCA, IGNOU · Class of 2028 · [LinkedIn](https://www.linkedin.com/in/suraj-kumar-bb56521a5/)
