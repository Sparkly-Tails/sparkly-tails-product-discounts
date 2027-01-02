# Subscription & Plans page: short design

Date: 2027-01-02. Status: approved by the owner on 2027-01-02.

## Why and what

Smooth Discounts will be sold as a Free and a Paid plan. This milestone builds the page and the billing
buttons. The next milestone limits features by plan.

Design: Stitch screen "Subscription & Plans" ([image](assets/subscription-page/subscription-design.png)).

**Goals:** the page matches the design; every button works; it can be tested on a development store at no cost.

**Not in this milestone:** limiting any feature (everyone keeps everything), billing webhooks, storing the plan
for the discount function.

## Approaches

| Approach | For | Against | Chosen |
|---|---|---|---|
| Shopify App Pricing (Shopify hosts the plan page) | Recommended for new apps; less code | The Monthly/Annual switch cannot carry over; reading the plan needs a Partner API token | No |
| Billing API (the app creates the charge) | The button goes straight to approval for the chosen cycle; no new secret | Shopify calls it legacy, so a migration may be needed later | **Yes** |

## The page

- Route `/subscription`, listed in the app menu after Settings, same width as the other pages, the app's own font.
- Plans: Free $0; Paid $9.99 every 30 days or $99 a year, 7-day trial. Feature lists as in the design, POS included.
- Annual is selected first for a free store; a paid store opens on its own cycle.
- The app's existing version label shows the real version under the page.

| Store is on | Free card | Paid card, own cycle selected | Paid card, other cycle selected |
|---|---|---|---|
| Free | "Active Plan", button "Current Plan" (off) | trial or upgrade button | trial or upgrade button |
| Paid | button "Downgrade to Free" | "Active Plan", "Current Plan" (off) | "Switch to annual" or "Switch to monthly" |

## Billing

```mermaid
sequenceDiagram
    participant Merchant
    participant App
    participant Shopify
    Merchant->>App: Open /subscription
    App->>Shopify: Read active and past subscriptions
    Merchant->>App: Start trial, upgrade or switch
    App->>Shopify: appSubscriptionCreate
    Shopify-->>App: Approval address
    App->>Shopify: Send the whole window to it
    Shopify->>Merchant: Approve or decline
    Shopify-->>App: Return to /subscription
    Merchant->>App: Downgrade to Free, then confirm
    App->>Shopify: appSubscriptionCancel
```

- The plan is read from Shopify each time the page loads (`currentAppInstallation`). Nothing is stored in the
  app's database. No active subscription means Free.
- Charges are test charges when the store is a development store (`shop.plan.partnerDevelopment`), so no setting
  has to be changed between testing and launch.
- A refusal from Shopify is shown on the page in Shopify's words. The plan stays as it was.
- A declined approval leaves the store on its previous plan.
- On a store that is not a development store, a test subscription does not count.

## Calls made here, for you to check

1. **One trial per store.** The Billing API would give a new trial with every new charge. The app gives the days
   left of 7, counted from the first approved subscription. With none left, the button reads "Upgrade to Paid".
   Whether Shopify remembers past subscriptions after a reinstall is not verified.
2. **Downgrading refunds the unused time** (`prorate: true`). The refund comes out of your Partner earnings.
3. **Downgrading asks "are you sure" first.**
4. **A monthly/annual switch applies at once** (added while planning). Shopify's default would delay
   annual to monthly until the year ends. Applying it at once credits the unused time, from your earnings.

## To check in testing

- The app's pricing method in the Partner Dashboard must be manual (Billing API). If it is set to Shopify App
  Pricing, Shopify refuses to create the charge.
- After approval, Shopify returns to the app's page inside the admin.

## Left to the builder

File layout, how the page is split into small pull requests into `dev` (each at most 200 lines), and tests.
