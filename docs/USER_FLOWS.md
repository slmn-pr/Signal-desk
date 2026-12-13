# SignalDesk — User Flow Specification

## 1. Purpose

This document defines the primary user journeys and interaction flows of SignalDesk.

The goal is to provide a clear reference for UI/UX design and frontend implementation.

Each flow describes:

- Entry point
- User actions
- System responses
- Decision points
- Expected outcome

### User Roles

**Workspace Owner / Admin**
Manages the workspace, members, feedback, and product roadmap.

**Workspace Member**
Can browse feedback, submit suggestions, vote, and comment.

**Visitor**
Can browse public feedback and roadmap pages without authentication.

MVP assumption: Public visitors can create an account through a workspace's public portal and become members of that workspace.

---

# 2. Core User Flows

## Flow 01 — Workspace Onboarding

**Priority: P0 — MVP**

**Actor:** New Workspace Owner

**Goal:** Create a workspace and access its management dashboard.

### Flow

1. Open SignalDesk.
2. Select Sign Up.
3. Enter name, email, and password.
4. Complete registration.
5. Select Create Workspace.
6. Enter workspace name and workspace slug.
7. Submit workspace creation.
8. System creates the workspace and assigns the user the Owner role.
9. Redirect to the workspace dashboard.
10. Display an onboarding checklist and public feedback board URL.

### Important States

- Invalid registration data.
- Email already exists.
- Invalid or unavailable workspace slug.
- Workspace creation failure.
- Successful onboarding.
- Empty dashboard state.

### Expected Outcome

The user has an active workspace and can start managing feedback.

---

## Flow 02 — Browse and Submit Feedback

**Priority: P0 — MVP**

**Actor:** Workspace Member / Visitor

**Goal:** Find existing suggestions or submit a new one.

### Flow

1. Open the workspace's public feedback board.
2. Browse existing feedback.
3. Search or filter suggestions.
4. Open a feedback detail page if a relevant suggestion exists.
5. Otherwise, select Submit Feedback.
6. If unauthenticated, redirect to Login / Sign Up.
7. After successful authentication, return to the original submission flow.
8. Enter feedback title and description.
9. Select a category.
10. Submit the feedback.
11. Display a success message.
12. Redirect to the newly created feedback detail page.

### Important States

- Empty feedback board.
- Existing similar suggestions.
- Authentication required.
- Form validation errors.
- Submission in progress.
- Successful submission.

### Expected Outcome

A new feedback item is created and associated with the correct workspace and author.

---

## Flow 03 — Vote and Comment

**Priority: P0 — MVP**

**Actor:** Workspace Member

**Goal:** Participate in discussions and support relevant suggestions.

### Voting Flow

1. Open the feedback board.
2. Select a feedback item.
3. View its details and current vote count.
4. Select the Vote button.
5. System registers the vote.
6. Update the vote count immediately.
7. Display the active voting state.

If the user has already voted, clicking the voting control should remove the vote.

### Comment Flow

1. Open a feedback detail page.
2. Navigate to the comments section.
3. Enter a comment.
4. Submit the comment.
5. System validates and saves the comment.
6. Display the new comment in the discussion.

### Important States

- User is not authenticated.
- User has already voted.
- Duplicate vote prevention.
- Empty comment validation.
- Failed vote or comment request.
- Optimistic update rollback when the server request fails.

### Expected Outcome

Users can express interest and participate in feedback discussions.

---

## Flow 04 — Feedback Review and Management

**Priority: P0 — MVP**

**Actor:** Workspace Owner / Admin

**Goal:** Review submitted feedback and manage its lifecycle.

### Flow

1. Open the management dashboard.
2. Navigate to Feedback Management.
3. View the list of submitted feedback.
4. Filter by status or category.
5. Open a feedback item.
6. Review its description, votes, and comments.
7. Change its status.
8. Optionally edit its category or description.
9. Save changes.
10. System updates the feedback item.
11. Updated status becomes visible on the public board and roadmap.

### Status Lifecycle

- Open
- Under Review
- Planned
- In Progress
- Completed
- Declined

### Important States

- No feedback available.
- Status update in progress.
- Permission denied.
- Failed update.
- Successful status change.

### Expected Outcome

The workspace team can organize requests and communicate development progress.

---

## Flow 05 — Public Roadmap Discovery

**Priority: P0 — MVP**

**Actor:** Workspace Member / Visitor

**Goal:** Understand the current and planned development progress of a product.

### Flow

1. Open the workspace's public portal.
2. Navigate to Roadmap.
3. View feedback grouped by development status.
4. Browse Planned, In Progress, and Completed items.
5. Select an item.
6. Open its feedback detail page.
7. Read its description, discussion, and current status.

### Important States

- Empty roadmap.
- No items in a specific status.
- Loading state.
- Feedback item unavailable or removed.

### Expected Outcome

Visitors can understand what the product team is planning, developing, and delivering.

---

## Flow 06 — Workspace Member Management

**Priority: P1 — Next Phase**

**Actor:** Workspace Owner / Admin

**Goal:** Manage workspace access and user roles.

### Flow

1. Open Workspace Settings.
2. Navigate to Members.
3. View the current member list.
4. Search for a member.
5. Select a member.
6. Change their role or remove their access.
7. Confirm the operation.
8. System updates workspace membership.

### Important Rules

- Workspace Owners cannot accidentally remove their own ownership without a defined ownership transfer process.
- Members cannot access administrative actions.
- All membership operations must be restricted to authorized administrators.

### Expected Outcome

Workspace administrators can control access and permissions.

---

# 3. Future Integration Flow

## Flow 07 — Embedded Feedback Widget

**Priority: P3 — Future**

**Actor:** Customer Product User

**Goal:** Submit feedback without leaving the customer's website or application.

### Flow

1. User visits a customer website.
2. SignalDesk widget is loaded.
3. A floating Feedback button appears.
4. User opens the widget.
5. User enters a suggestion.
6. Widget submits the request to SignalDesk API.
7. SignalDesk validates the workspace and request.
8. Feedback is created.
9. Widget displays a success state.

### Important Considerations

- The widget must be isolated from the host application's CSS.
- The integration must not expose private API credentials.
- Requests must be validated and rate-limited.
- The widget should work on desktop and mobile.
- Authentication can be added through a secure signed-token integration in a later phase.

---

# 4. Global UX Requirements

All flows should include the following interface states where applicable:

- Initial loading state.
- Empty state.
- Success feedback.
- Validation errors.
- Server errors.
- Permission errors.
- Authentication-required state.
- Disabled and loading button states.
- Responsive mobile layout.

## 5. Navigation Structure

### Public Navigation

- Feedback Board
- Roadmap
- Login / Account

### Authenticated Member Navigation

- Feedback Board
- Roadmap
- My Activity / Profile

### Workspace Admin Navigation

- Overview
- Feedback
- Roadmap Management
- Members
- Workspace Settings

## 6. Implementation Guidance

- Design each flow independently before implementing the corresponding page.
- Reuse shared components and interaction patterns.
- Preserve the user's context when authentication interrupts a flow.
- Prevent duplicate votes and unauthorized operations.
- Ensure all workspace-related actions respect workspace boundaries.
- Keep public and administrative experiences visually consistent but functionally distinct.

**Primary UX objective:**

Every user should be able to understand their current context, identify available actions, and complete their intended task without unnecessary steps.
