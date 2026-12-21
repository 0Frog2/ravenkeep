# Release plan: Google Play

## A. Accounts
1. Google Play developer account: choose personal or organization, pay the fee, verify identity and phone
2. Payments profile (merchant) and tax details, needed to sell Pro

## B. Android app
3. PC tools: Android Studio, JDK, Node.js
4. Wrap the app with Capacitor (`android/` project, app ID, min/target SDK 36, version codes)
5. Native features: fingerprint, notifications (bills, birthdays, payday), save/share files (backup, CSV), camera for receipts, splash screen, back button, status bar
6. Home-screen widget
7. Google Play Billing for Pro (one-time purchase, restore purchases, remove the test switch)
8. Release build: upload key, Play App Signing, signed AAB

## C. Web and legal
9. Website on GitHub Pages: landing page, privacy policy, terms, support contact
10. Store assets: phone screenshots, short and full description, translations

## D. Play Console
11. Create the app and fill in the store listing
12. App content: privacy policy, Data safety, content rating, target audience, ads, financial features, app access
13. Create the Pro in-app product and set prices
14. Internal testing (your own phone)
15. Closed testing: 12+ testers opted in for 14 days in a row (personal accounts only)
16. Apply for production access
17. Production release with staged rollout

## E. After launch
18. Monitor crashes, reviews and ratings; ship updates from `develop` to `main`
