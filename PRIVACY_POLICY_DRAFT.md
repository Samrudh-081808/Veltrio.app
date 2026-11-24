# Veltrio Privacy Policy — Draft for owner review

**Not ready to publish.** Fill in every bracketed item and have the final text reviewed for the countries where Veltrio is offered. Do not invent an operator name, postal address, contact, retention promise, or child-consent process.

Effective date: [DATE]

## Who operates Veltrio

Veltrio is operated by **[LEGAL OPERATOR NAME]**, [POSTAL ADDRESS]. Privacy questions and requests: **[PRIVACY CONTACT EMAIL]**.

## Data the app handles

When you create or use an account, Veltrio stores a username, display name, a salted hash of your secret word, an authentication account identifier, and linked sign-in session identifiers. Supabase Auth handles sign-in sessions. The app stores your habits and their settings, schedules, goals, completion history and dates, selected appearance/settings, and optional profile photo. Login-abuse protection stores a username, failed-attempt count, time window, and temporary lock expiry. A photo is optional; the app accepts PNG, JPEG, or WebP files up to 2 MB. Do not upload identity documents or sensitive images as a profile photo.

Veltrio saves its working habit data and selected interface preferences in your browser's local storage. When signed in, it also synchronizes habit data and profile records to Supabase Postgres. Supabase Auth keeps authentication/session records. Optional profile photos are stored in Supabase Storage; the app uses expiring signed photo links. A browser may keep a cached local copy until site data is cleared.

## Services and data flow

- **Supabase** provides authentication, Postgres database, and optional photo storage. Supabase processes account, habit, profile, login-protection, and photo data to provide those features. Supabase's own service providers and operational logs/backups may also process or retain data under its terms and retention practices.
- **Vercel** serves the deployed website. Vercel may process request and device/network data such as IP address, user agent, and approximate location derived from IP for delivery, security, and operations.
- **Google Fonts** serves the Hanken Grotesk, DM Mono, and Gabarito font files to the browser. The browser contacts Google's font endpoints and shares ordinary request metadata such as IP address and browser information.
- **Your browser/device** stores local app data and a persistent Supabase sign-in session.

The current source code contains no Google Analytics, Meta Pixel, advertising SDK, payment/subscription processor, AI provider, GPS/geolocation call, or ID-verification service. This statement describes the inspected source and must be rechecked against the deployed build and hosting configuration before publication.

## Why data is used

Data is used to provide sign-in, restore and synchronize habits, display the profile, store an optional profile image, protect username sign-in from repeated guesses, and operate and secure the website. The inspected app does not use advertising analytics or sell data.

## Retention and deletion

Account data remains until you delete your account or the operator deletes it. Browser-local copies may remain on devices until cleared. Supabase may retain backups, logs, and security records for periods governed by the project plan and provider terms. **[OPERATOR: specify actual backup/log retention and any legal retention.]**

The account menu offers account deletion. Deletion removes the account's stored Veltrio profile, habit data, linked sessions, and optional avatar through the app's Storage API flow, then requests deletion of its Supabase Auth account. Previously issued access tokens may remain valid until they expire. Deletion is not complete in production until the required SQL function is installed and the avatar bucket/RLS settings are configured correctly. Provider backups/logs may age out later under provider retention rules.

## Children and age

**[OPERATOR: state the minimum age and countries offered.]** The inspected app has no age screen or verified parental-consent flow. Do not claim that Veltrio is safe for under-13 users or that parental consent is collected. Before allowing children under 13 to use the service, implement and operate an appropriate verified parental-consent process and applicable child privacy controls, or block their access.

## Your choices and requests

You may avoid uploading a profile photo, remove it in account settings, clear browser site data, or use the account deletion control. For access, correction, deletion, or privacy questions, contact [PRIVACY CONTACT EMAIL]. Add region-specific rights and complaint contacts after confirming applicable law.

## Changes

The operator may update this policy and will publish the current effective date and any notice required by applicable law.

## Owner details required before publication

- Legal operator name, postal/contact details, and privacy email.
- Countries/regions where users are accepted and their minimum age.
- Supabase project region, backup/log retention settings, and current live bucket/RLS configuration.
- Whether the app is actually offered to children; if yes, the selected verified parental-consent provider and process.
- Confirm policy against production hosting, custom domains, and all provider settings.
