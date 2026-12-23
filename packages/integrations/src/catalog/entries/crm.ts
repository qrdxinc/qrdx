import { ZOHO_DATA_CENTRES } from "../../integrations/zoho-crm/data-centres";
import type { CatalogCapability, IntegrationCatalogEntry } from "../types";

// Data out: form responses from hosted pages into CRMs and email lists.

/** "US, EU, … and UK": the data centres QRdx connects Zoho CRM in. */
const ZOHO_DATA_CENTRE_NAMES = (() => {
  const labels = ZOHO_DATA_CENTRES.map((dc) => dc.label);
  return `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;
})();

const DELIVERY: CatalogCapability = {
  title: "Delivered reliably",
  description:
    "Batched, retried with backoff for about two days, never sent twice, with the last sync shown in settings.",
};

export const crm: IntegrationCatalogEntry[] = [
  {
    slug: "hubspot",
    name: "HubSpot",
    tagline:
      "Every form response on your hosted pages creates or updates a HubSpot contact.",
    description: [
      "Connect HubSpot, choose the pages, and map each form's questions to contact properties. Email, name and phone are suggested for you. New responses then upsert a contact by email, so the same person never becomes two contacts.",
      "QRdx asks only to write contacts (crm.objects.contacts.write), and only questions you map are sent.",
    ],
    kind: "connect",
    surface: "integrations",
    categories: ["crm"],
    logo: { type: "image", src: "/integrations/hubspot.svg" },
    plan: "free",
    builtBy: "QRdx",
    website: "https://www.hubspot.com",
    primaryAction: {
      type: "link",
      label: "Connect HubSpot",
      href: "/settings/integrations/hubspot",
    },
    steps: [
      {
        title: "Click Enable and pick your HubSpot account",
        body: "Settings → Integrations → HubSpot. Approve contacts write access.",
      },
      {
        title: "Choose pages and map fields",
        body: "Pick the hosted pages whose forms should reach HubSpot, check the suggested mapping, and turn the sync on.",
      },
      {
        title: "New responses become contacts",
        body: "Responses after you turn it on are sent within minutes. Responses without an email are skipped.",
      },
    ],
    capabilities: [
      {
        title: "Upsert by email",
        description: "One contact per person, updated by later responses.",
      },
      {
        title: "Field mapping",
        description:
          "Email, name, phone, company and more, with suggested defaults.",
      },
      DELIVERY,
    ],
    keywords: ["crm", "contacts", "leads", "forms", "oauth"],
    related: ["mailchimp", "google-sheets", "webhooks"],
  },
  {
    slug: "klaviyo",
    name: "Klaviyo",
    tagline:
      "Every form response on your hosted pages creates or updates a Klaviyo profile, and people who consent join your list.",
    description: [
      "Connect Klaviyo, pick a list and the pages, and map each form's questions to profile fields. Email, name and phone are suggested for you. A response from an email that already has a profile updates it; any other response creates one. Any other question can go to a custom property, named by the question's label.",
      "Consent comes first: with a consent checkbox mapped, only people who tick it are sent, and they are subscribed to the list for email marketing; the list's own opt-in setting decides whether Klaviyo asks them to confirm first. Without a consent checkbox, profiles are created or updated and nobody is subscribed. Nobody who unsubscribed, or who can't receive email marketing, is ever subscribed again.",
      "QRdx asks Klaviyo for profiles, lists and subscriptions only, never changes a list, and sends only questions you map.",
    ],
    kind: "connect",
    surface: "integrations",
    categories: ["crm"],
    // No Klaviyo logo is shown or committed yet: a neutral icon meanwhile.
    logo: { type: "feature", icon: "Sms" },
    plan: "free",
    builtBy: "QRdx",
    website: "https://www.klaviyo.com",
    primaryAction: {
      type: "link",
      label: "Connect Klaviyo",
      href: "/settings/integrations/klaviyo",
    },
    steps: [
      {
        title: "Click Enable and log in to Klaviyo",
        body: "Settings → Integrations → Klaviyo. Allow QRdx access to profiles, lists and subscriptions.",
      },
      {
        title: "Pick the list and pages, then map fields",
        body: "Check the suggested mapping and the consent checkbox QRdx found on each form, then turn the sync on. A question sent as a custom property is named by its label, so renaming the question later starts a new property in Klaviyo.",
      },
      {
        title: "New responses become profiles",
        body: "Responses after you turn it on are sent within minutes. Responses without an email are skipped, and so is a profile whose values Klaviyo refuses. A phone number that isn't in international format (+ and country code) is kept as a custom property instead.",
      },
    ],
    capabilities: [
      {
        title: "Matched by email",
        description: "One profile per person, updated by later responses.",
      },
      {
        title: "Consent",
        description:
          "Subscribed to your list only with a ticked consent box, never re-subscribed after an unsubscribe.",
      },
      {
        title: "Custom properties",
        description:
          "Any question as a custom property, named by its label, besides name, phone, company, title and location.",
      },
      DELIVERY,
    ],
    keywords: ["email", "newsletter", "list", "profiles", "marketing", "oauth"],
    related: ["mailchimp", "hubspot", "webhooks"],
  },
  {
    slug: "mailchimp",
    name: "Mailchimp",
    tagline:
      "Add people who fill in your forms to a Mailchimp audience, with tags, respecting consent.",
    description: [
      "Connect Mailchimp, pick an audience and tags, and map each form's questions to merge fields. Each new response adds or updates a member.",
      "Consent comes first: with a consent checkbox on the form, only people who tick it are subscribed. Without one, people get Mailchimp's confirmation email (double opt-in) or are skipped, as you choose. Nobody who unsubscribed is ever re-subscribed, and only questions the form asked are sent.",
    ],
    kind: "connect",
    surface: "integrations",
    categories: ["crm"],
    logo: { type: "image", src: "/integrations/mailchimp.svg" },
    plan: "free",
    builtBy: "QRdx",
    website: "https://mailchimp.com",
    primaryAction: {
      type: "link",
      label: "Connect Mailchimp",
      href: "/settings/integrations/mailchimp",
    },
    steps: [
      {
        title: "Click Enable and log in to Mailchimp",
        body: "Settings → Integrations → Mailchimp.",
      },
      {
        title: "Pick the audience, tags and pages",
        body: "Then check the field mapping and the consent checkbox QRdx found on each form.",
      },
      {
        title: "Turn the sync on",
        body: "Responses after that are added within minutes.",
      },
    ],
    capabilities: [
      {
        title: "Audience and tags",
        description: "Members are added or updated with the tags you pick.",
      },
      {
        title: "Consent",
        description:
          "Subscribed only with a ticked consent box; otherwise double opt-in.",
      },
      DELIVERY,
    ],
    keywords: ["email", "newsletter", "audience", "list", "marketing"],
    related: ["hubspot", "google-sheets", "webhooks"],
  },
  {
    slug: "pipedrive",
    name: "Pipedrive",
    tagline:
      "Every form response on your hosted pages creates or updates a Pipedrive person, and can add a lead.",
    description: [
      "Connect Pipedrive, choose the pages, and map each form's questions to person fields. Email, name and phone are suggested for you. New responses then find the person by email and update them, or create one.",
      "Turn on leads and every response also adds a lead linked to that person, so each enquiry lands in your Leads Inbox. QRdx asks for access to contacts and leads, and only questions you map are sent. If a delivery is retried, a response that already has a lead doesn't get a second one.",
    ],
    kind: "connect",
    surface: "integrations",
    categories: ["crm"],
    logo: { type: "image", src: "/integrations/pipedrive.svg" },
    plan: "free",
    builtBy: "QRdx",
    website: "https://www.pipedrive.com",
    primaryAction: {
      type: "link",
      label: "Connect Pipedrive",
      href: "/settings/integrations/pipedrive",
    },
    steps: [
      {
        title: "Click Enable and pick your Pipedrive account",
        body: "Settings → Integrations → Pipedrive. Approve access to contacts and leads.",
      },
      {
        title: "Choose pages and map fields",
        body: "Pick the hosted pages whose forms should reach Pipedrive, check the suggested mapping, and choose whether each response also adds a lead.",
      },
      {
        title: "New responses become persons and leads",
        body: "Responses after you turn it on are sent within minutes. Responses without an email, or with one longer than Pipedrive can search (100 characters), are skipped.",
      },
    ],
    capabilities: [
      {
        title: "Persons found by email",
        description: "One person per email, updated by later responses.",
      },
      {
        title: "A lead for every response",
        description:
          "Optional, linked to the person, and never added twice when a delivery is retried.",
      },
      {
        title: "Field mapping",
        description: "Email, name and phone, with suggested defaults.",
      },
      {
        title: "Delivered reliably",
        description:
          "Batched, retried with backoff for about two days, with the last sync shown in settings.",
      },
    ],
    keywords: ["crm", "persons", "leads", "sales", "forms", "oauth"],
    related: ["hubspot", "mailchimp", "webhooks"],
  },
  {
    slug: "zoho-crm",
    name: "Zoho CRM",
    tagline:
      "Every form response on your hosted pages creates or updates a Zoho CRM lead.",
    description: [
      "Connect Zoho CRM, choose the pages, and map each form's questions to lead fields. Email, name and phone are suggested for you. A response from an email that already has a lead updates that lead; any other response creates one.",
      "Zoho CRM needs a last name on every lead. When a form doesn't give one, QRdx first sends the lead without it, so an existing lead keeps its name; only when Zoho needs one to create the lead does QRdx use the first name, or else the part of the email before the @. QRdx asks for access to leads only (Zoho has no narrower scope that surely covers creating and updating them), only ever creates and updates leads, and sends only questions you map.",
      `Accounts in Zoho's ${ZOHO_DATA_CENTRE_NAMES} data centres can connect.`,
    ],
    kind: "connect",
    surface: "integrations",
    categories: ["crm"],
    // Zoho CRM's own symbol (from the wordmark on zoho.com/crm), served from
    // R2 and never committed: Zoho's brand guidelines put its marks under its
    // approval, which was asked for on 29 Nov 2026; the owner chose to show
    // it meanwhile (apps/app/tests/repo/hosted-logos.test.ts).
    logo: { type: "image", src: "/integrations/zoho-crm.svg" },
    plan: "free",
    builtBy: "QRdx",
    website: "https://www.zoho.com/crm/",
    primaryAction: {
      type: "link",
      label: "Connect Zoho CRM",
      href: "/settings/integrations/zoho-crm",
    },
    steps: [
      {
        title: "Click Enable and sign in to Zoho",
        body: "Settings → Integrations → Zoho CRM. Allow QRdx access to your leads. It needs a Zoho CRM edition with API access and a user who can create leads.",
      },
      {
        title: "Choose pages and map fields",
        body: "Pick the hosted pages whose forms should reach Zoho CRM, check the suggested mapping, and turn the sync on.",
      },
      {
        title: "New responses become leads",
        body: "Responses after you turn it on are sent within minutes. Responses without an email, or with one longer than Zoho CRM's Email field (100 characters), are skipped, and so is a response whose values Zoho refuses.",
      },
    ],
    capabilities: [
      {
        title: "Matched by email",
        description: "Later responses from the same email update its lead.",
      },
      {
        title: "Field mapping",
        description:
          "Email, name, phone, company, title, address and more, with suggested defaults.",
      },
      {
        title: "Delivered reliably",
        description:
          "Batched, retried with backoff for about two days, with the last sync shown in settings.",
      },
    ],
    keywords: ["crm", "leads", "zoho", "sales", "forms", "oauth"],
    related: ["hubspot", "pipedrive", "webhooks"],
  },
  {
    slug: "salesforce",
    name: "Salesforce",
    tagline:
      "Every form response on your hosted pages creates or updates a Salesforce lead, and scans are logged as Tasks.",
    description: [
      "Connect Salesforce, choose the pages, and map each form's questions to lead fields. Email, name, company and phone are suggested for you. A response from an email that already has a lead updates that lead; any other response creates one. Salesforce needs a last name and a company on every new lead: when a form doesn't give them, QRdx uses the first name or the part of the email before the @, and Unknown for the company.",
      "Turn on scan attribution and each scan of the workspace's codes becomes a completed Task with the code, country, city, device and whether it was a QR scan or an NFC tap. QRdx never sends a visitor identity, an IP address or a precise location.",
      "QRdx asks for API access and a refresh token, only ever creates and updates leads and creates Tasks, and sends only questions you map.",
    ],
    kind: "connect",
    surface: "integrations",
    categories: ["crm"],
    logo: { type: "feature", icon: "Global" },
    plan: "free",
    builtBy: "QRdx",
    website: "https://www.salesforce.com",
    primaryAction: {
      type: "link",
      label: "Connect Salesforce",
      href: "/settings/integrations/salesforce",
    },
    steps: [
      {
        title: "Click Enable and sign in to Salesforce",
        body: "Settings → Integrations → Salesforce. Allow API access. Sandbox orgs use the same QRdx app; Salesforce sends the org's instance URL back after sign-in.",
      },
      {
        title: "Choose pages and map fields",
        body: "Pick the hosted pages whose forms should reach Salesforce, check the suggested mapping, and turn the lead sync on. Turn on scan Tasks if you want scan attribution.",
      },
      {
        title: "New responses become leads",
        body: "Responses after you turn it on are sent within minutes. Responses without an email are skipped.",
      },
    ],
    capabilities: [
      {
        title: "Matched by email",
        description: "Later responses from the same email update its lead.",
      },
      {
        title: "Scan attribution",
        description:
          "Each scan becomes a completed Task, without visitor identity.",
      },
      DELIVERY,
    ],
    keywords: [
      "crm",
      "leads",
      "salesforce",
      "sales",
      "forms",
      "oauth",
      "scans",
    ],
    related: ["hubspot", "marketo", "webhooks"],
  },
  {
    slug: "marketo",
    name: "Marketo",
    tagline:
      "Every form response on your hosted pages creates or updates a Marketo lead, and scans can be logged as custom activities.",
    description: [
      "Connect Marketo with a LaunchPoint custom service, choose the pages, and map each form's questions to lead fields. Email, name, company and phone are suggested for you. A response from an email that already has a lead updates that lead; any other response creates one.",
      "Scan attribution needs a custom activity type in Marketo. Once you enter its id, each scan is written on a placeholder lead for that code, with country, city, device and whether it was a QR scan or an NFC tap. QRdx never sends a visitor identity.",
    ],
    kind: "connect",
    surface: "integrations",
    categories: ["crm"],
    logo: { type: "feature", icon: "Sms" },
    plan: "free",
    builtBy: "QRdx",
    website: "https://business.adobe.com/products/marketo/adobe-marketo.html",
    primaryAction: {
      type: "link",
      label: "Connect Marketo",
      href: "/settings/integrations/marketo",
    },
    steps: [
      {
        title: "Create a custom service and paste its credentials",
        body: "In Marketo, open Admin → LaunchPoint, create a custom service, then in Settings → Integrations → Marketo enter the Munchkin account ID, client ID and client secret.",
      },
      {
        title: "Choose pages and map fields",
        body: "Pick the hosted pages whose forms should reach Marketo, check the suggested mapping, and turn the lead sync on.",
      },
      {
        title: "Optional: name a custom activity type for scans",
        body: "Create a custom activity in Marketo and enter its id to log scans. Without it, only form responses are sent.",
      },
    ],
    capabilities: [
      {
        title: "Matched by email",
        description: "Later responses from the same email update its lead.",
      },
      {
        title: "Scan attribution",
        description:
          "Custom activities on a placeholder lead per code, without visitor identity.",
      },
      DELIVERY,
    ],
    keywords: ["crm", "leads", "marketo", "marketing", "forms", "scans"],
    related: ["salesforce", "hubspot", "webhooks"],
  },
];
