# TrackerBuddy Agent Rules & Best Practices

These rules help guide AI behavior when working inside the TrackerBuddy repository to ensure scalability and a snappy user experience.

## 1. Frontend Architecture
- **Efficient DOM Updates**: Avoid heavy DOM manipulations (like re-rendering the entire calendar grid via `innerHTML` on every minor state change). Prefer pinpoint, targeted node updates.
- **Modular Thinking**: `app.js` is large. When building new features, advocate for modularizing logic or using lightweight component patterns rather than blindly adding to the monolith.
- **Responsive & Accessible**: Ensure new Tailwind classes scale gracefully to mobile devices. Include basic accessibility best practices (like clear focus states and ARIA labels).

## 2. Firebase & Billing
- **Cost-Conscious Queries**: Be mindful of Firebase Firestore read/write limits to keep the app friendly for the Free "Spark" tier. 
- **Smart Caching**: Cache static or rarely-changed data locally in JS variables or `localStorage` to avoid repeatedly querying the database.
- **Security Rules**: Keep Firebase Security Rules in mind to prevent unauthorized data mutations.

## 3. Workflow
- **Console Cleanup**: Remove unnecessary debugging `console.log` statements before finalizing features.
- **Wait for Approval**: Avoid unprompted Git pushes or Vercel deployments. Wait for the user to test the local changes and give the green light before pushing to GitHub.
