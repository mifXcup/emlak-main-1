# Implement Home Page Calendar Widget

The goal is to add a stylish, functional, and role-specific calendar widget to the dashboard (home page) of all user types (Agent, Tenant, Landlord). This widget will display critical dates such as rent payments, dues (aidat), and contract renewals.

## Proposed Changes

### Shared Components

#### [NEW] [CalendarWidget.tsx](file:///c:/Users/senoc/Desktop/emlak-main-master/frontend/components/Shared/CalendarWidget.tsx)
- Create a new component that displays a compact calendar view.
- Support for "Weekly" or "Compact Monthly" views.
- Fetch events from Supabase `calendar_events` table.
- Calculate and display contract renewal dates based on property `contract_duration` and tenant start date (or property creation date if start date is missing).
- Implement role-specific filtering:
  - **Agent:** Show all events for managed properties.
  - **Tenant:** Show only events related to their current property.
  - **Landlord:** Show events for their owned properties.
- Use a "glassmorphism" or transparent design consistent with the app's premium theme.

---

### Dashboards Integration

#### [MODIFY] [dashboard.tsx](file:///c:/Users/senoc/Desktop/emlak-main-master/frontend/app/agent/dashboard.tsx)
- Import and integrate `CalendarWidget` below the stats grid.

#### [MODIFY] [dashboard.tsx](file:///c:/Users/senoc/Desktop/emlak-main-master/frontend/app/tenant/dashboard.tsx)
- Import and integrate `CalendarWidget` on the main scroll view.

#### [MODIFY] [dashboard.tsx](file:///c:/Users/senoc/Desktop/emlak-main-master/frontend/app/landlord/dashboard.tsx)
- Import and integrate `CalendarWidget` on the main scroll view.

---

## Verification Plan

### Automated Tests
- Since this is a UI-heavy change in React Native, verification will primarily be manual via the browser tool simulating the app or checking the code structure.
- I will verify that the event fetching logic correctly handles roles and date ranges.

### Manual Verification
1. Open the app as an **Agent** and verify the calendar widget shows rent/dues for multiple properties.
2. Open the app as a **Tenant** and verify it only shows their own rent/dues.
3. Open the app as a **Landlord** and verify it shows upcoming rents for their properties.
4. Verify the "Contract Renewal" indicator appears correctly.
5. Check if the "transparent" design matches the user's request and the existing theme.
