"use client";

import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { graphqlRequest } from "@/lib/graphql";
import type {
  AuthPayload,
  Comment,
  Feedback,
  FeedbackStatus,
  Workspace,
} from "@/lib/types";

const SESSION_KEY = "signaldesk.session.v1";
const DEMO_OWNER_EMAIL = "demo-owner@example.test";
const DEMO_OWNER_PASSWORD = "SignalDeskDemo2026!";
const STATUSES: FeedbackStatus[] = [
  "open",
  "under_review",
  "planned",
  "in_progress",
  "completed",
  "declined",
];
const STATUS_LABELS: Record<FeedbackStatus, string> = {
  open: "Open",
  under_review: "Under review",
  planned: "Planned",
  in_progress: "In progress",
  completed: "Completed",
  declined: "Declined",
};
const CATEGORIES = ["Feature request", "Improvement", "Integration", "Bug report"];
const FEEDBACK_FIELDS =
  "id workspaceId authorId title description category status voteCount commentCount viewerHasVoted createdAt updatedAt";

type View = "feedback" | "roadmap" | "activity";
type StatusFilter = "all" | FeedbackStatus;
type Dialog = "auth" | "workspace" | "feedback" | "connect" | null;

function Icon({
  name,
  size = 18,
}: {
  name: string;
  size?: number;
}) {
  const paths: Record<string, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z" /><path d="M9 3v15M15 6v15" /></>,
    activity: <><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    down: <path d="m7 10 5 5 5-5" />,
    check: <path d="m5 12 4 4L19 6" />,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
    sparkle: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z" /></>,
    message: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" /></>,
    layers: <><path d="m12 2 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 17l9 5 9-5" /></>,
    sliders: <><path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M1 14h6m2-6h6m2 8h6" /></>,
  };

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function relativeDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  const days = Math.round((date.getTime() - Date.now()) / 86_400_000);
  return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(days, "day");
}

function initials(value: string) {
  return value
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

function storedSession(): { token: string; userId: string; name: string; email: string } | null {
  const raw = window.localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as {
      token?: unknown;
      user?: { id?: unknown; name?: unknown; email?: unknown };
    };
    if (
      typeof session.token !== "string" ||
      typeof session.user?.id !== "string" ||
      typeof session.user.name !== "string" ||
      typeof session.user.email !== "string"
    ) {
      window.localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return {
      token: session.token,
      userId: session.user.id,
      name: session.user.name,
      email: session.user.email,
    };
  } catch {
    window.localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function SignalDeskApp() {
  const [token, setToken] = useState<string | null>(null);
  const [userId, setUserId] = useState("");
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [view, setView] = useState<View>("feedback");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [selected, setSelected] = useState<Feedback | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");

  const loadFeedback = useCallback(async (slug: string, activeToken: string | null) => {
    const data = await graphqlRequest<{ feedbacks: Feedback[] }>(
      `query WorkspaceFeedback($workspaceSlug: String!, $limit: Int) {
        feedbacks(workspaceSlug: $workspaceSlug, limit: $limit) {
          ${FEEDBACK_FIELDS}
        }
      }`,
      { workspaceSlug: slug, limit: 100 },
      activeToken,
    );
    setFeedback(data.feedbacks);
  }, []);

  const loadWorkspaces = useCallback(async (activeToken: string) => {
    const data = await graphqlRequest<{ workspaces: Workspace[] }>(
      `query MyWorkspaces { workspaces { id name slug createdAt } }`,
      {},
      activeToken,
    );
    setWorkspaces(data.workspaces);
    setWorkspace((current) =>
      current && data.workspaces.some((item) => item.id === current.id)
        ? current
        : (data.workspaces[0] ?? null),
    );
    if (data.workspaces.length === 0) setDialog("workspace");
  }, []);

  useEffect(() => {
    let active = true;
    async function initialize() {
      const session = storedSession();
      let activeToken: string | null = session?.token ?? null;
      if (session) {
        setToken(session.token);
        setUserId(session.userId);
        setUserName(session.name);
        setUserEmail(session.email);
      }

      const requestedSlug = new URLSearchParams(window.location.search).get("workspace");
      try {
        if (session) {
          const result = await graphqlRequest<{ workspaces: Workspace[] }>(
            `query MyWorkspaces { workspaces { id name slug createdAt } }`,
            {},
            session.token,
          );
          if (!active) return;
          setWorkspaces(result.workspaces);
          const requested = result.workspaces.find((item) => item.slug === requestedSlug);
          setWorkspace(requested ?? result.workspaces[0] ?? null);
          if (result.workspaces.length === 0) setDialog("workspace");
        } else if (requestedSlug) {
          const result = await graphqlRequest<{ workspace: Workspace | null }>(
            `query PublicWorkspace($slug: String!) {
              workspace(slug: $slug) { id name slug createdAt }
            }`,
            { slug: requestedSlug },
          );
          if (!active) return;
          setWorkspace(result.workspace);
          if (!result.workspace) setError("That workspace could not be found.");
        }
      } catch (cause) {
        if (!active) return;
        if (session) {
          window.localStorage.removeItem(SESSION_KEY);
          activeToken = null;
          setToken(null);
          setUserId("");
          setUserName("");
          setUserEmail("");
          setError("Your session has ended. Sign in again to continue.");
        } else {
          setError(cause instanceof Error ? cause.message : "Could not connect to SignalDesk.");
        }
      } finally {
        if (active) {
          setToken(activeToken);
          setLoading(false);
        }
      }
    }
    void initialize();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!workspace) {
      setFeedback([]);
      return;
    }
    let active = true;
    setLoading(true);
    void loadFeedback(workspace.slug, token)
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load feedback.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspace, token, loadFeedback]);

  useEffect(() => {
    if (!selected || !workspace) {
      setComments([]);
      return;
    }
    let active = true;
    void graphqlRequest<{ comments: Comment[] }>(
      `query FeedbackComments($workspaceSlug: String!, $feedbackId: ID!) {
        comments(workspaceSlug: $workspaceSlug, feedbackId: $feedbackId) {
          id workspaceId feedbackId authorId body createdAt updatedAt
        }
      }`,
      { workspaceSlug: workspace.slug, feedbackId: selected.id },
      token,
    )
      .then(({ comments: result }) => {
        if (active) setComments(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load comments.");
      });
    return () => {
      active = false;
    };
  }, [selected, workspace, token]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDialog(null);
        setSelected(null);
        return;
      }
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (
        event.key === "/" &&
        !typing &&
        !document.querySelector('[role="dialog"]')
      ) {
        event.preventDefault();
        document.querySelector<HTMLInputElement>('[aria-label="Search feedback"]')?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const visibleFeedback = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return feedback.filter((item) => {
      if (
        view === "roadmap" &&
        !["planned", "in_progress", "completed"].includes(item.status)
      ) return false;
      if (
        view === "activity" &&
        item.authorId !== userId &&
        !item.viewerHasVoted
      ) return false;
      if (view === "feedback" && filter !== "all" && item.status !== filter) {
        return false;
      }
      return (
        !normalized ||
        `${item.title} ${item.description} ${item.category}`
          .toLowerCase()
          .includes(normalized)
      );
    });
  }, [feedback, filter, query, userId, view]);

  const openCount = feedback.filter((item) => item.status === "open").length;
  const roadmapCount = feedback.filter((item) =>
    ["planned", "in_progress", "completed"].includes(item.status),
  ).length;

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = event.currentTarget;
    const formData = new FormData(form);
    const variables: Record<string, unknown> = {
      email: formData.get("email"),
      password: formData.get("password"),
    };
    let mutation: string;
    let field: "login" | "register";
    if (authMode === "register") {
      variables.name = formData.get("name");
      if (workspace) variables.workspaceSlug = workspace.slug;
      mutation = `mutation Register(
        $name: String!, $email: String!, $password: String!, $workspaceSlug: String
      ) {
        register(name: $name, email: $email, password: $password, workspaceSlug: $workspaceSlug) {
          token user { id name email createdAt }
        }
      }`;
      field = "register";
    } else {
      mutation = `mutation Login($email: String!, $password: String!) {
        login(email: $email, password: $password) {
          token user { id name email createdAt }
        }
      }`;
      field = "login";
    }

    try {
      const data = await graphqlRequest<{ [key: string]: AuthPayload }>(mutation, variables);
      const payload = data[field];
      window.localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ token: payload.token, user: payload.user }),
      );
      setToken(payload.token);
      setUserId(payload.user.id);
      setUserName(payload.user.name);
      setUserEmail(payload.user.email);
      setDialog(null);
      setNotice("You’re signed in.");
      await loadWorkspaces(payload.token);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function connectWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const slug = String(new FormData(form).get("slug") ?? "").trim().toLowerCase();
    if (!slug) return;
    setError("");
    setBusy(true);
    try {
      const result = await graphqlRequest<{ workspace: Workspace | null }>(
        `query PublicWorkspace($slug: String!) {
          workspace(slug: $slug) { id name slug createdAt }
        }`,
        { slug },
      );
      if (!result.workspace) {
        setError("No workspace found at that address.");
        return;
      }
      setWorkspace(result.workspace);
      window.history.replaceState(null, "", `/?workspace=${encodeURIComponent(slug)}`);
      setDialog(null);
      setNotice(`Showing ${result.workspace.name}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not find that workspace.");
    } finally {
      setBusy(false);
    }
  }

  async function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      setDialog("auth");
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError("");
    setBusy(true);
    try {
      const result = await graphqlRequest<{ createWorkspace: Workspace }>(
        `mutation CreateWorkspace($name: String!, $slug: String!) {
          createWorkspace(name: $name, slug: $slug) { id name slug createdAt }
        }`,
        { name: formData.get("name"), slug: formData.get("slug") },
        token,
      );
      setWorkspaces((items) => [...items, result.createWorkspace]);
      setWorkspace(result.createWorkspace);
      window.history.replaceState(
        null,
        "",
        `/?workspace=${encodeURIComponent(result.createWorkspace.slug)}`,
      );
      setDialog(null);
      setNotice("Your workspace is ready.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create workspace.");
    } finally {
      setBusy(false);
    }
  }

  async function createFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspace) return;
    if (!token) {
      setAuthMode("register");
      setDialog("auth");
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError("");
    setBusy(true);
    try {
      await graphqlRequest(
        `mutation CreateFeedback(
          $workspaceSlug: String!, $title: String!, $description: String!, $category: String!
        ) {
          createFeedback(
            workspaceSlug: $workspaceSlug, title: $title,
            description: $description, category: $category
          ) { id }
        }`,
        {
          workspaceSlug: workspace.slug,
          title: formData.get("title"),
          description: formData.get("description"),
          category: formData.get("category"),
        },
        token,
      );
      setDialog(null);
      setNotice("Feedback submitted.");
      await loadFeedback(workspace.slug, token);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit feedback.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleVote(item: Feedback) {
    if (!token) {
      setAuthMode("register");
      setDialog("auth");
      setNotice("Create an account to vote on feedback.");
      return;
    }
    if (!workspace) return;
    setError("");
    const optimisticHasVoted = !item.viewerHasVoted;
    const optimisticVoteCount = item.voteCount + (item.viewerHasVoted ? -1 : 1);
    setFeedback((items) =>
      items.map((entry) =>
        entry.id === item.id
          ? {
              ...entry,
              viewerHasVoted: optimisticHasVoted,
              voteCount: optimisticVoteCount,
            }
          : entry,
      ),
    );
    setSelected((current) =>
      current?.id === item.id
        ? {
            ...current,
            viewerHasVoted: optimisticHasVoted,
            voteCount: optimisticVoteCount,
          }
        : current,
    );
    try {
      const result = await graphqlRequest<{
        toggleVote: { feedbackId: string; hasVoted: boolean; voteCount: number };
      }>(
        `mutation ToggleVote($workspaceSlug: String!, $feedbackId: ID!) {
          toggleVote(workspaceSlug: $workspaceSlug, feedbackId: $feedbackId) {
            feedbackId hasVoted voteCount
          }
        }`,
        { workspaceSlug: workspace.slug, feedbackId: item.id },
        token,
      );
      setFeedback((items) =>
        items.map((entry) =>
          entry.id === item.id
            ? {
                ...entry,
                viewerHasVoted: result.toggleVote.hasVoted,
                voteCount: result.toggleVote.voteCount,
              }
            : entry,
        ),
      );
      setSelected((current) =>
        current?.id === item.id
          ? {
              ...current,
              viewerHasVoted: result.toggleVote.hasVoted,
              voteCount: result.toggleVote.voteCount,
            }
          : current,
      );
    } catch (cause) {
      setFeedback((items) =>
        items.map((entry) =>
          entry.id === item.id
            ? {
                ...entry,
                viewerHasVoted: item.viewerHasVoted,
                voteCount: item.voteCount,
              }
            : entry,
        ),
      );
      setSelected((current) =>
        current?.id === item.id
          ? {
              ...current,
              viewerHasVoted: item.viewerHasVoted,
              voteCount: item.voteCount,
            }
          : current,
      );
      setError(cause instanceof Error ? cause.message : "Could not update vote.");
    }
  }

  async function updateStatus(item: Feedback, status: FeedbackStatus) {
    if (!token || !workspace) return;
    const previous = item.status;
    setError("");
    setFeedback((items) =>
      items.map((entry) => entry.id === item.id ? { ...entry, status } : entry),
    );
    try {
      await graphqlRequest(
        `mutation UpdateFeedback($workspaceSlug: String!, $id: ID!, $status: FeedbackStatus!) {
          updateFeedback(workspaceSlug: $workspaceSlug, id: $id, status: $status) {
            id status
          }
        }`,
        { workspaceSlug: workspace.slug, id: item.id, status },
        token,
      );
      setSelected((current) =>
        current?.id === item.id ? { ...current, status } : current,
      );
      setNotice("Feedback status updated.");
    } catch (cause) {
      setFeedback((items) =>
        items.map((entry) => entry.id === item.id ? { ...entry, status: previous } : entry),
      );
      setError(cause instanceof Error ? cause.message : "Could not update status.");
    }
  }

  async function createComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !workspace) return;
    if (!token) {
      setAuthMode("register");
      setDialog("auth");
      return;
    }
    const form = event.currentTarget;
    const body = String(new FormData(form).get("body") ?? "").trim();
    if (!body) return;
    setError("");
    setBusy(true);
    try {
      const result = await graphqlRequest<{ createComment: Comment }>(
        `mutation CreateComment($workspaceSlug: String!, $feedbackId: ID!, $body: String!) {
          createComment(workspaceSlug: $workspaceSlug, feedbackId: $feedbackId, body: $body) {
            id workspaceId feedbackId authorId body createdAt updatedAt
          }
        }`,
        { workspaceSlug: workspace.slug, feedbackId: selected.id, body },
        token,
      );
      setComments((items) => [...items, result.createComment]);
      setFeedback((items) =>
        items.map((item) =>
          item.id === selected.id ? { ...item, commentCount: item.commentCount + 1 } : item,
        ),
      );
      setSelected((item) =>
        item ? { ...item, commentCount: item.commentCount + 1 } : item,
      );
      form.reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not post comment.");
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    window.localStorage.removeItem(SESSION_KEY);
    setToken(null);
    setUserId("");
    setUserName("");
    setUserEmail("");
    setWorkspaces([]);
    setWorkspace(null);
    setFeedback([]);
    setView("feedback");
    setNotice("You’re signed out.");
    window.history.replaceState(null, "", "/");
  }

  function selectView(nextView: View) {
    setView(nextView);
    setFilter("all");
  }

  const pageTitle =
    view === "feedback" ? "Feedback board" :
      view === "roadmap" ? "Product roadmap" : "My activity";

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <aside className="sidebar" aria-label="Workspace navigation">
        <a className="brand" href="#main-content" aria-label="SignalDesk home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M7 17.2 13.1 23 25 9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M16 3.5a12.5 12.5 0 1 0 12.5 12.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
          <span>signal<span className="brand-light">desk</span></span>
        </a>

        <div className="workspace-picker-wrap">
          <button
            className="workspace-picker"
            type="button"
            onClick={() => setDialog(token ? "workspace" : "connect")}
            aria-label="Choose or create a workspace"
          >
            <span className="workspace-avatar">{workspace?.name.slice(0, 1).toUpperCase() ?? "S"}</span>
            <span className="workspace-picker-copy">
              <span className="eyebrow">WORKSPACE</span>
              <span className="workspace-name">{workspace?.name ?? "Select workspace"}</span>
            </span>
            <Icon name="down" size={16} />
          </button>
        </div>

        <p className="nav-label">Workspace</p>
        <nav className="side-nav">
          <button
            type="button"
            className={`side-link ${view === "feedback" ? "is-active" : ""}`}
            onClick={() => selectView("feedback")}
            aria-current={view === "feedback" ? "page" : undefined}
          >
            <Icon name="grid" /><span>Feedback board</span>
            <span className="nav-count">{feedback.length}</span>
          </button>
          <button
            type="button"
            className={`side-link ${view === "roadmap" ? "is-active" : ""}`}
            onClick={() => selectView("roadmap")}
            aria-current={view === "roadmap" ? "page" : undefined}
          >
            <Icon name="map" /><span>Roadmap</span>
            <span className="nav-count">{roadmapCount}</span>
          </button>
          {token && (
            <button
              type="button"
              className={`side-link ${view === "activity" ? "is-active" : ""}`}
              onClick={() => selectView("activity")}
              aria-current={view === "activity" ? "page" : undefined}
            >
              <Icon name="activity" /><span>My activity</span>
            </button>
          )}
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-note">
          <span className="note-icon"><Icon name="sparkle" size={16} /></span>
          <p>Good products<br />listen closely.</p>
          <span className="note-line" />
          <span className="note-caption">A better place for product feedback.</span>
        </div>
        <div className="profile-area">
          {token ? (
            <div className="profile">
              <span className="profile-avatar">{initials(userName || userEmail)}</span>
              <span className="profile-details">
                <strong>{userName || userEmail}</strong>
                <span>{userEmail}</span>
              </span>
              <button type="button" className="icon-button signout" onClick={signOut} aria-label="Sign out">
                <Icon name="logout" size={17} />
              </button>
            </div>
          ) : (
            <button type="button" className="signin-link" onClick={() => setDialog("auth")}>
              <span className="profile-avatar guest-avatar">?</span>
              <span>Sign in to participate</span>
              <Icon name="chevron" size={16} />
            </button>
          )}
        </div>
      </aside>

      <div className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">
            <span>{workspace?.name ?? "SignalDesk"}</span>
            <Icon name="chevron" size={14} />
            <span className="breadcrumb-current">{pageTitle}</span>
          </div>
          <div className="topbar-actions">
            {workspace && <span className="board-state"><span className="live-dot" /> Public board</span>}
            {token ? (
              <button type="button" className="icon-button topbar-signout" onClick={signOut} aria-label="Sign out">
                <Icon name="logout" size={17} />
              </button>
            ) : (
              <button type="button" className="button button-secondary button-small" onClick={() => setDialog("auth")}>Sign in</button>
            )}
            {workspace && (
              <button
                type="button"
                className="button button-primary button-small"
                onClick={() => token ? setDialog("feedback") : setDialog("auth")}
              >
                <Icon name="plus" size={16} /> Add feedback
              </button>
            )}
          </div>
        </header>

        <main id="main-content">
        <section className="content-wrap wrap" aria-labelledby="page-title">
          <div className="page-heading">
            <div>
              <div className="heading-kicker"><span className="kicker-line" /> PRODUCT FEEDBACK</div>
              <h1 id="page-title">{pageTitle}<span className="heading-period">.</span></h1>
              <p className="page-description">
                {view === "feedback"
                  ? workspace
                    ? "Ideas and requests from the people who use our product."
                    : "A shared place for your customers and team to shape what comes next."
                  : view === "roadmap"
                    ? "A clear view of what’s planned, in progress, and shipped."
                    : "Feedback you’ve shared and ideas you’ve supported."}
              </p>
            </div>
          </div>

          <div className="board-summary" aria-label="Feedback summary">
            <div className="summary-item">
              <span className="summary-icon summary-violet"><Icon name="message" size={16} /></span>
              <span><strong>{feedback.length}</strong><span> suggestions</span></span>
            </div>
            <span className="summary-divider" />
            <div className="summary-item">
              <span className="summary-icon summary-amber"><span className="tiny-status" /></span>
              <span><strong>{openCount}</strong><span> need review</span></span>
            </div>
            <span className="summary-divider" />
            <div className="summary-item">
              <span className="summary-icon summary-blue"><Icon name="layers" size={16} /></span>
              <span><strong>{roadmapCount}</strong><span> on the roadmap</span></span>
            </div>
          </div>

          {workspace ? (
            <>
              <div className="board-toolbar">
                <div className="filter-tabs" role="tablist" aria-label="Filter feedback by status">
                  {view === "feedback" ? (
                    <>
                      <button type="button" role="tab" aria-selected={filter === "all"} className={filter === "all" ? "tab-active" : ""} onClick={() => setFilter("all")}>All feedback <span>{feedback.length}</span></button>
                      <button type="button" role="tab" aria-selected={filter === "open"} className={filter === "open" ? "tab-active" : ""} onClick={() => setFilter("open")}>Open <span>{openCount}</span></button>
                      <button type="button" role="tab" aria-selected={filter === "planned"} className={filter === "planned" ? "tab-active" : ""} onClick={() => setFilter("planned")}>Planned</button>
                      <button type="button" role="tab" aria-selected={filter === "in_progress"} className={filter === "in_progress" ? "tab-active" : ""} onClick={() => setFilter("in_progress")}>In progress</button>
                      <button type="button" role="tab" aria-selected={filter === "completed"} className={filter === "completed" ? "tab-active" : ""} onClick={() => setFilter("completed")}>Completed</button>
                    </>
                  ) : (
                    <span className="view-context">
                      {view === "roadmap" ? "Updates from the product team" : "Your contributions"}
                    </span>
                  )}
                </div>
                <label className="search-field">
                  <Icon name="search" size={16} />
                  <input
                    type="search"
                    placeholder="Search feedback"
                    aria-label="Search feedback"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                  <kbd>/</kbd>
                </label>
              </div>

              <div className="list-heading">
                <span>{view === "roadmap" ? "ROADMAP ITEMS" : view === "activity" ? "YOUR FEEDBACK" : "LATEST FEEDBACK"}</span>
                <span className="sort-label"><Icon name="sliders" size={14} /> Most recent <Icon name="down" size={13} /></span>
              </div>
            </>
          ) : (
            <div className="connect-card">
              <div className="connect-icon"><Icon name="layers" size={23} /></div>
              <div>
                <h2>Start with a workspace</h2>
                <p>Open your team’s public board, or create a workspace for your product.</p>
              </div>
              <div className="connect-actions">
                <button type="button" className="button button-secondary" onClick={() => setDialog("connect")}>Find a workspace</button>
                <button type="button" className="button button-primary" onClick={() => token ? setDialog("workspace") : setDialog("auth")}>
                  Create workspace <span className="button-arrow">↗</span>
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="message message-error" role="alert">
              <span>{error}</span>
              <button type="button" className="message-dismiss" aria-label="Dismiss error" onClick={() => setError("")}><Icon name="close" size={15} /></button>
            </div>
          )}
          {notice && (
            <div className="message message-success" role="status">
              <Icon name="check" size={16} /><span>{notice}</span>
              <button type="button" className="message-dismiss" aria-label="Dismiss notification" onClick={() => setNotice("")}><Icon name="close" size={15} /></button>
            </div>
          )}

          {workspace && (loading ? (
            <div className="loading-list" aria-label="Loading feedback">
              <span /><span /><span />
            </div>
          ) : visibleFeedback.length > 0 ? (
            <div className="feedback-list">
              {visibleFeedback.map((item) => (
                <article className="feedback-row" key={item.id}>
                  <button
                    type="button"
                    className={`vote-button ${item.viewerHasVoted ? "is-voted" : ""}`}
                    onClick={() => void toggleVote(item)}
                    aria-label={`${item.viewerHasVoted ? "Remove vote from" : "Vote for"} ${item.title}, ${item.voteCount} votes`}
                    aria-pressed={item.viewerHasVoted}
                  >
                    <svg aria-hidden="true" viewBox="0 0 16 16" width="15" height="15" fill="none">
                      <path d="m3 9 5-5 5 5M8 4v8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <strong>{item.voteCount}</strong>
                  </button>
                  <button type="button" className="feedback-copy" onClick={() => setSelected(item)}>
                    <span className="feedback-title-line">
                      <span className="feedback-title">{item.title}</span>
                      <span className={`status-badge status-${item.status}`}>
                        <span className="status-dot" />{STATUS_LABELS[item.status]}
                      </span>
                    </span>
                    <span className="feedback-description">{item.description}</span>
                    <span className="feedback-meta">
                      <span className="category-chip">{item.category}</span>
                      <span className="meta-dot">·</span>
                      <span>{relativeDate(item.createdAt)}</span>
                      <span className="meta-dot">·</span>
                      <span className="comment-count"><Icon name="message" size={13} /> {item.commentCount}</span>
                    </span>
                  </button>
                  <button type="button" className="row-open" aria-label={`Open ${item.title}`} onClick={() => setSelected(item)}>
                    <Icon name="chevron" size={17} />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-icon"><Icon name={query ? "search" : view === "roadmap" ? "map" : view === "activity" ? "activity" : "message"} size={24} /></span>
              <h2>{query ? "No matching feedback" : view === "roadmap" ? "The roadmap is taking shape" : view === "activity" ? "Your activity starts here" : "A fresh board"}</h2>
              <p>
                {query
                  ? "Try another search, or clear the search field."
                  : view === "roadmap"
                    ? "When the team plans or starts a request, it will appear here."
                    : view === "activity"
                      ? "Vote on an idea or share feedback to keep it close."
                      : "Share the first idea your team should hear about."}
              </p>
              {!query && view === "feedback" && (
                <button type="button" className="button button-primary" onClick={() => token ? setDialog("feedback") : setDialog("auth")}>
                  <Icon name="plus" size={16} /> Add feedback
                </button>
              )}
            </div>
          ))}

          <footer className="board-footer">
            <span><span className="footer-mark">S</span> Feedback by <strong>SignalDesk</strong></span>
            <span>Ideas make better products.</span>
          </footer>
        </section>
        </main>
      </div>

      {dialog && (
        <div
          className="dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setDialog(null);
              setError("");
            }
          }}
        >
          <section className="dialog-card" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
            <button type="button" className="dialog-close icon-button" aria-label="Close dialog" onClick={() => { setDialog(null); setError(""); }}>
              <Icon name="close" />
            </button>
            <span className="dialog-symbol"><Icon name={dialog === "auth" ? "sparkle" : dialog === "workspace" ? "layers" : dialog === "feedback" ? "message" : "search"} size={20} /></span>
            <p className="dialog-eyebrow">
              {dialog === "auth" ? "YOUR SIGNALDESK ACCOUNT" : dialog === "workspace" ? "GET YOUR TEAM STARTED" : dialog === "feedback" ? "SHARE AN IDEA" : "PUBLIC FEEDBACK"}
            </p>
            <h2 id="dialog-title">
              {dialog === "auth"
                ? authMode === "login" ? "Welcome back" : "Create your account"
                : dialog === "workspace" ? "Create a workspace"
                  : dialog === "feedback" ? "Add feedback" : "Find a workspace"}
            </h2>
            <p className="dialog-description">
              {dialog === "auth"
                ? authMode === "login" ? "Sign in to vote, comment, and join the conversation." : workspace ? `Join ${workspace.name} to take part in the conversation.` : "Set up an account for your product conversations."
                : dialog === "workspace" ? "Give your product team a shared home for feedback."
                  : dialog === "feedback" ? "Tell the team what would make the product better."
                    : "Enter the workspace URL shared by its product team."}
            </p>

            {dialog === "auth" ? (
              <>
                <div className="auth-switch" role="tablist" aria-label="Account action">
                  <button type="button" role="tab" aria-selected={authMode === "login"} className={authMode === "login" ? "auth-selected" : ""} onClick={() => { setAuthMode("login"); setError(""); }}>Sign in</button>
                  <button type="button" role="tab" aria-selected={authMode === "register"} className={authMode === "register" ? "auth-selected" : ""} onClick={() => { setAuthMode("register"); setError(""); }}>Create account</button>
                </div>
                {authMode === "login" && (
                  <div className="demo-credentials" aria-label="Demo account credentials">
                    <strong>Demo account</strong>
                    <span><span>Email</span><code>{DEMO_OWNER_EMAIL}</code></span>
                    <span><span>Password</span><code>{DEMO_OWNER_PASSWORD}</code></span>
                    <small>Shared demo access. Changes appear on this board.</small>
                  </div>
                )}
                <form className="dialog-form" onSubmit={(event) => void submitAuth(event)}>
                  {authMode === "register" && <label>Your name<input name="name" autoComplete="name" required maxLength={120} /></label>}
                  <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
                  <label>Password<input name="password" type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} required minLength={authMode === "register" ? 12 : 1} maxLength={128} /></label>
                  {error && <p className="form-error" role="alert">{error}</p>}
                  <button className="button button-primary form-submit" type="submit" disabled={busy}>
                    {busy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}
                    {!busy && <span className="button-arrow">↗</span>}
                  </button>
                </form>
              </>
            ) : dialog === "workspace" ? (
              <>
                {workspaces.length > 0 && (
                  <div className="workspace-list">
                    <span className="workspace-list-label">Your workspaces</span>
                    {workspaces.map((item) => (
                      <button
                        type="button"
                        className={`workspace-option ${workspace?.id === item.id ? "is-current" : ""}`}
                        key={item.id}
                        onClick={() => {
                          setWorkspace(item);
                          window.history.replaceState(
                            null,
                            "",
                            `/?workspace=${encodeURIComponent(item.slug)}`,
                          );
                          setDialog(null);
                          setNotice(`Showing ${item.name}.`);
                        }}
                      >
                        <span className="workspace-avatar">{item.name.slice(0, 1).toUpperCase()}</span>
                        <span className="workspace-option-copy">
                          <strong>{item.name}</strong>
                          <span>{item.slug}</span>
                        </span>
                        {workspace?.id === item.id && <Icon name="check" size={16} />}
                      </button>
                    ))}
                    <span className="workspace-list-label workspace-list-create">Create another workspace</span>
                  </div>
                )}
                <form className="dialog-form" onSubmit={(event) => void createWorkspace(event)}>
                <label>
                  Workspace name
                  <input
                    name="name"
                    autoComplete="organization"
                    required
                    maxLength={120}
                    placeholder="Acme Product"
                    onChange={(event) => {
                      const slugField = event.currentTarget.form?.elements.namedItem("slug");
                      if (slugField instanceof HTMLInputElement && !slugField.dataset.edited) {
                        slugField.value = slugify(event.currentTarget.value);
                      }
                    }}
                  />
                </label>
                <label>
                  Workspace URL
                  <input name="slug" required maxLength={63} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="acme-product" onInput={(event) => { event.currentTarget.dataset.edited = "true"; }} />
                  <span className="field-hint">Lowercase letters, numbers, and hyphens.</span>
                </label>
                {error && <p className="form-error" role="alert">{error}</p>}
                <button className="button button-primary form-submit" type="submit" disabled={busy}>
                  {busy ? "Creating workspace…" : "Create workspace"} {!busy && <span className="button-arrow">↗</span>}
                </button>
                {workspaces.length > 0 && <button className="text-button" type="button" onClick={() => setDialog(null)}>Keep {workspace?.name} selected</button>}
                </form>
              </>
            ) : dialog === "connect" ? (
              <form className="dialog-form" onSubmit={(event) => void connectWorkspace(event)}>
                <label>
                  Workspace URL
                  <input name="slug" autoComplete="url" required maxLength={63} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="acme-product" />
                  <span className="field-hint">Use the workspace name from its public feedback link.</span>
                </label>
                {error && <p className="form-error" role="alert">{error}</p>}
                <button className="button button-primary form-submit" type="submit" disabled={busy}>
                  {busy ? "Looking…" : "Open feedback board"} {!busy && <span className="button-arrow">↗</span>}
                </button>
                <button className="text-button" type="button" onClick={() => { setDialog("auth"); setAuthMode("register"); }}>Create a new workspace instead</button>
              </form>
            ) : (
              <form className="dialog-form" onSubmit={(event) => void createFeedback(event)}>
                <label>Suggestion title<input name="title" required maxLength={200} placeholder="What should we improve?" /></label>
                <label>Details<textarea name="description" rows={4} required maxLength={10000} placeholder="Add context that will help the team understand your idea." /></label>
                <label>Category<select name="category" defaultValue={CATEGORIES[0]}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
                {error && <p className="form-error" role="alert">{error}</p>}
                <button className="button button-primary form-submit" type="submit" disabled={busy}>
                  {busy ? "Submitting…" : "Submit feedback"} {!busy && <span className="button-arrow">↗</span>}
                </button>
              </form>
            )}
          </section>
        </div>
      )}

      {selected && (
        <div className="detail-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setSelected(null)}>
          <section className="detail-panel" role="dialog" aria-modal="true" aria-labelledby="detail-title">
            <div className="detail-topline">
              <span className="dialog-eyebrow">FEEDBACK DETAILS</span>
              <button type="button" className="icon-button" aria-label="Close feedback details" onClick={() => setSelected(null)}><Icon name="close" /></button>
            </div>
            <div className="detail-status-line">
              <span className={`status-badge status-${selected.status}`}><span className="status-dot" />{STATUS_LABELS[selected.status]}</span>
              <span className="category-chip">{selected.category}</span>
            </div>
            <h2 id="detail-title">{selected.title}</h2>
            <p className="detail-description">{selected.description}</p>
            <div className="detail-meta"><span>Added {relativeDate(selected.createdAt)}</span><span>·</span><span>{selected.voteCount} votes</span></div>
            <div className="detail-actions">
              <button type="button" className={`button ${selected.viewerHasVoted ? "button-voted" : "button-secondary"} detail-vote`} onClick={() => void toggleVote(selected)}>
                {selected.viewerHasVoted ? <Icon name="check" size={16} /> : <span aria-hidden="true">↑</span>}
                {selected.viewerHasVoted ? "Voted" : "Vote for this idea"}
              </button>
              {token && (
                <label className="status-edit">
                  Update status
                  <select value={selected.status} onChange={(event) => void updateStatus(selected, event.target.value as FeedbackStatus)}>
                    {STATUSES.map((status) => <option value={status} key={status}>{STATUS_LABELS[status]}</option>)}
                  </select>
                </label>
              )}
            </div>
            <div className="comments-heading">
              <h3>Discussion</h3><span>{comments.length}</span>
            </div>
            <div className="comments-list">
              {comments.length === 0 ? (
                <p className="comments-empty">No comments yet. Add context or ask a question.</p>
              ) : comments.map((comment) => (
                <article className="comment" key={comment.id}>
                  <span className="profile-avatar comment-avatar">{comment.authorId === userId ? initials(userName) : ""}</span>
                  <div>
                    <p className="comment-author">{comment.authorId === userId ? userName : "Workspace member"} <span>{relativeDate(comment.createdAt)}</span></p>
                    <p className="comment-body">{comment.body}</p>
                  </div>
                </article>
              ))}
            </div>
            {token ? (
              <form className="comment-form" onSubmit={(event) => void createComment(event)}>
                <label htmlFor="comment-body">Add to the discussion</label>
                <textarea id="comment-body" name="body" rows={3} maxLength={5000} required placeholder="Write a comment…" />
                <button type="submit" className="button button-primary button-small" disabled={busy}>
                  {busy ? "Posting…" : "Post comment"} {!busy && <span className="button-arrow">↗</span>}
                </button>
              </form>
            ) : (
              <button type="button" className="button button-secondary detail-signin" onClick={() => { setAuthMode("register"); setDialog("auth"); }}>Create an account to comment</button>
            )}
          </section>
        </div>
      )}
    </div>
  );
}