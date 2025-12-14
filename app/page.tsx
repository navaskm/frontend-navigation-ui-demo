"use client";

import { useEffect, useMemo, useState } from "react";

type User = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
};

type Session = {
  userId: string;
  token: string;
  createdAt: string;
};

type Task = {
  id: string;
  title: string;
  description: string;
  status: "todo" | "in-progress" | "done";
  createdAt: string;
};

type AuthMode = "login" | "signup";

const STORAGE_KEYS = {
  users: "demo-users",
  session: "demo-session",
  tasks: (userId: string) => `demo-tasks-${userId}`,
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isBrowser() {
  return typeof window !== "undefined";
}

async function hashPassword(password: string) {
  if (!isBrowser()) return password;
  const data = new TextEncoder().encode(password);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function loadUsers(): User[] {
  if (!isBrowser()) return [];
  const raw = localStorage.getItem(STORAGE_KEYS.users);
  return raw ? (JSON.parse(raw) as User[]) : [];
}

function saveUsers(users: User[]) {
  if (!isBrowser()) return;
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
}

function loadSession(): Session | null {
  if (!isBrowser()) return null;
  const raw = localStorage.getItem(STORAGE_KEYS.session);
  return raw ? (JSON.parse(raw) as Session) : null;
}

function saveSession(session: Session) {
  if (!isBrowser()) return;
  localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
}

function clearSession() {
  if (!isBrowser()) return;
  localStorage.removeItem(STORAGE_KEYS.session);
}

function loadTasks(userId: string): Task[] {
  if (!isBrowser()) return [];
  const raw = localStorage.getItem(STORAGE_KEYS.tasks(userId));
  return raw ? (JSON.parse(raw) as Task[]) : [];
}

function saveTasks(userId: string, tasks: Task[]) {
  if (!isBrowser()) return;
  localStorage.setItem(STORAGE_KEYS.tasks(userId), JSON.stringify(tasks));
}

function randomId() {
  return crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36);
}

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [authError, setAuthError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profileName, setProfileName] = useState("");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [taskDraft, setTaskDraft] = useState({
    id: "",
    title: "",
    description: "",
    status: "todo" as Task["status"],
  });
  const [taskError, setTaskError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | Task["status"]>(
    "all",
  );
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    if (!isBrowser()) return;
    const activeSession = loadSession();
    if (activeSession) {
      const users = loadUsers();
      const currentUser = users.find((u) => u.id === activeSession.userId);
      if (currentUser) {
        setSession(activeSession);
        setUser(currentUser);
        setProfileName(currentUser.name);
        setTasks(loadTasks(currentUser.id));
      } else {
        clearSession();
      }
    }
  }, []);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchesStatus =
        statusFilter === "all" ? true : task.status === statusFilter;
      const matchesSearch =
        task.title.toLowerCase().includes(search.toLowerCase()) ||
        task.description.toLowerCase().includes(search.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [tasks, search, statusFilter]);

  const resetAuthForm = () =>
    setAuthForm({ name: "", email: "", password: "", confirm: "" });

  const handleSignup = async () => {
    setAuthError(null);
    if (!authForm.name.trim()) {
      setAuthError("Name is required.");
      return;
    }
    if (!emailPattern.test(authForm.email)) {
      setAuthError("Enter a valid email.");
      return;
    }
    if (authForm.password.length < 6) {
      setAuthError("Password must be at least 6 characters.");
      return;
    }
    if (authForm.password !== authForm.confirm) {
      setAuthError("Passwords do not match.");
      return;
    }

    const users = loadUsers();
    if (users.some((u) => u.email === authForm.email)) {
      setAuthError("Email already registered.");
      return;
    }

    const newUser: User = {
      id: randomId(),
      name: authForm.name.trim(),
      email: authForm.email.trim().toLowerCase(),
      passwordHash: await hashPassword(authForm.password),
    };

    const newSession: Session = {
      userId: newUser.id,
      token: randomId(),
      createdAt: new Date().toISOString(),
    };

    saveUsers([...users, newUser]);
    saveSession(newSession);
    saveTasks(newUser.id, []);
    setSession(newSession);
    setUser(newUser);
    setProfileName(newUser.name);
    setTasks([]);
    resetAuthForm();
    setMessage("Account created and logged in.");
  };

  const handleLogin = async () => {
    setAuthError(null);
    if (!emailPattern.test(authForm.email)) {
      setAuthError("Enter a valid email.");
      return;
    }
    if (!authForm.password) {
      setAuthError("Password is required.");
      return;
    }

    const users = loadUsers();
    const candidate = users.find(
      (u) => u.email === authForm.email.trim().toLowerCase(),
    );

    if (!candidate) {
      setAuthError("No account found for this email.");
      return;
    }

    const incomingHash = await hashPassword(authForm.password);
    if (incomingHash !== candidate.passwordHash) {
      setAuthError("Incorrect password.");
      return;
    }

    const newSession: Session = {
      userId: candidate.id,
      token: randomId(),
      createdAt: new Date().toISOString(),
    };

    saveSession(newSession);
    setSession(newSession);
    setUser(candidate);
    setProfileName(candidate.name);
    setTasks(loadTasks(candidate.id));
    resetAuthForm();
    setMessage("Logged in.");
  };

  const handleLogout = () => {
    clearSession();
    setSession(null);
    setUser(null);
    setTasks([]);
    setTaskDraft({ id: "", title: "", description: "", status: "todo" });
    setMessage("Logged out.");
  };

  const handleProfileUpdate = () => {
    if (!user) return;
    if (!profileName.trim()) {
      setMessage("Name cannot be empty.");
      return;
    }
    const users = loadUsers().map((u) =>
      u.id === user.id ? { ...u, name: profileName.trim() } : u,
    );
    saveUsers(users);
    setUser({ ...user, name: profileName.trim() });
    setMessage("Profile updated.");
  };

  const handleTaskSave = () => {
    if (!user) return;
    setTaskError(null);
    if (!taskDraft.title.trim()) {
      setTaskError("Title is required.");
      return;
    }

    const userTasks = loadTasks(user.id);
    let updatedTasks: Task[] = userTasks;

    if (taskDraft.id) {
      updatedTasks = userTasks.map((t) =>
        t.id === taskDraft.id
          ? {
              ...t,
              title: taskDraft.title.trim(),
              description: taskDraft.description.trim(),
              status: taskDraft.status,
            }
          : t,
      );
      setMessage("Task updated.");
    } else {
      updatedTasks = [
        {
          id: randomId(),
          title: taskDraft.title.trim(),
          description: taskDraft.description.trim(),
          status: taskDraft.status,
          createdAt: new Date().toISOString(),
        },
        ...userTasks,
      ];
      setMessage("Task created.");
    }

    saveTasks(user.id, updatedTasks);
    setTasks(updatedTasks);
    setTaskDraft({ id: "", title: "", description: "", status: "todo" });
  };

  const handleTaskEdit = (task: Task) => {
    setTaskDraft({
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
    });
  };

  const handleTaskDelete = (taskId: string) => {
    if (!user) return;
    const remaining = tasks.filter((t) => t.id !== taskId);
    saveTasks(user.id, remaining);
    setTasks(remaining);
    setMessage("Task deleted.");
  };

  const loggedIn = !!session && !!user;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-8 px-4 py-10 md:px-8 lg:px-12">
        <header className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 p-6 shadow-lg shadow-blue-500/10 backdrop-blur lg:flex-row lg:items-center">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-blue-200">
              Frontend Developer Task
            </p>
            <h1 className="text-3xl font-semibold leading-tight text-white md:text-4xl">
              Scalable Web App with Auth & Dashboard
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-200">
              Pure frontend (Next.js + Tailwind). LocalStorage simulates the
              backend: JWT-like session, hashed passwords, profile management,
              and task CRUD with search/filter.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-200">
              No server needed
            </span>
            <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-200">
              LocalStorage data
            </span>
          </div>
        </header>

        {message && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
            {message}
          </div>
        )}

        {!mounted ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-slate-200">
            Loading experience...
          </div>
        ) : !loggedIn ? (
          <section className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
              <h2 className="text-xl font-semibold">Why this matters</h2>
              <ul className="mt-4 space-y-2 text-sm text-slate-200">
                <li>Client-side JWT-style session with token storage</li>
                <li>Password hashing via browser crypto</li>
                <li>Responsive UI with Tailwind and form validation</li>
              </ul>
              <div className="mt-4 text-xs text-slate-400">
                Switch between login and signup below. Data persists locally.
              </div>
            </div>

            <div className="lg:col-span-2">
              <div className="flex gap-2 rounded-t-2xl border border-b-0 border-white/10 bg-white/5 p-2">
                <button
                  onClick={() => {
                    setAuthMode("login");
                    resetAuthForm();
                    setAuthError(null);
                  }}
                  className={`flex-1 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    authMode === "login"
                      ? "bg-blue-600 text-white"
                      : "text-slate-200 hover:bg-white/5"
                  }`}
                >
                  Login
                </button>
                <button
                  onClick={() => {
                    setAuthMode("signup");
                    resetAuthForm();
                    setAuthError(null);
                  }}
                  className={`flex-1 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    authMode === "signup"
                      ? "bg-blue-600 text-white"
                      : "text-slate-200 hover:bg-white/5"
                  }`}
                >
                  Create account
                </button>
              </div>
              <div className="rounded-b-2xl border border-white/10 bg-white/5 p-6">
                <div className="grid gap-4 md:grid-cols-2">
                  {authMode === "signup" && (
                    <label className="space-y-2 text-sm">
                      <span className="text-slate-200">Full name</span>
                      <input
                        value={authForm.name}
                        onChange={(e) =>
                          setAuthForm((p) => ({ ...p, name: e.target.value }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
                        placeholder="Satoshi Nakamoto"
                      />
                    </label>
                  )}
                  <label className="space-y-2 text-sm">
                    <span className="text-slate-200">Email</span>
                    <input
                      value={authForm.email}
                      onChange={(e) =>
                        setAuthForm((p) => ({ ...p, email: e.target.value }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
                      placeholder="you@example.com"
                      type="email"
                    />
                  </label>
                  <label className="space-y-2 text-sm">
                    <span className="text-slate-200">Password</span>
                    <input
                      value={authForm.password}
                      onChange={(e) =>
                        setAuthForm((p) => ({ ...p, password: e.target.value }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
                      placeholder="At least 6 characters"
                      type="password"
                    />
                  </label>
                  {authMode === "signup" && (
                    <label className="space-y-2 text-sm">
                      <span className="text-slate-200">Confirm password</span>
                      <input
                        value={authForm.confirm}
                        onChange={(e) =>
                          setAuthForm((p) => ({ ...p, confirm: e.target.value }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
                        placeholder="Re-enter password"
                        type="password"
                      />
                    </label>
                  )}
                </div>

                {authError && (
                  <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-100">
                    {authError}
                  </div>
                )}

                <button
                  onClick={authMode === "login" ? handleLogin : handleSignup}
                  className="mt-5 w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500"
                >
                  {authMode === "login" ? "Login" : "Create account"}
                </button>
              </div>
            </div>
          </section>
        ) : (
          <section className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-1">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-blue-200">
                      Signed in
                    </p>
                    <h2 className="text-xl font-semibold text-white">
                      {user?.name}
                    </h2>
                    <p className="text-sm text-slate-300">{user?.email}</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="rounded-lg border border-white/20 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-white/10"
                  >
                    Logout
                  </button>
                </div>
                <div className="mt-4 space-y-3 text-sm text-slate-200">
                  <div className="flex items-center justify-between">
                    <span>Session token</span>
                    <code className="truncate rounded bg-slate-900/80 px-2 py-1 text-xs text-slate-100">
                      {session?.token.slice(0, 12)}...
                    </code>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Issued</span>
                    <span className="text-slate-300">
                      {new Date(session!.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <h3 className="text-lg font-semibold text-white">
                  Profile settings
                </h3>
                <label className="mt-3 block space-y-2 text-sm">
                  <span className="text-slate-200">Display name</span>
                  <input
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
                  />
                </label>
                <button
                  onClick={handleProfileUpdate}
                  className="mt-4 w-full rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500"
                >
                  Save profile
                </button>
                <p className="mt-3 text-xs text-slate-400">
                  In a real build, this would PATCH to an API; here it writes to
                  LocalStorage to mimic the round-trip.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-slate-200">
                <h3 className="text-lg font-semibold text-white">
                  Scaling notes
                </h3>
                <ul className="mt-3 space-y-2">
                  <li>Swap LocalStorage for real API calls (React Query/SWR).</li>
                  <li>Use JWT cookies + HttpOnly tokens with refresh rotation.</li>
                  <li>Move validation to shared schemas (Zod) server/client.</li>
                  <li>Deploy backend (FastAPI/Express + Postgres) behind CDN.</li>
                  <li>Add e2e tests (Playwright) and component tests (RTL).</li>
                </ul>
              </div>
            </div>

            <div className="space-y-6 lg:col-span-2">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-semibold text-white">
                      Tasks dashboard
                    </h2>
                    <p className="text-sm text-slate-300">
                      Create, update, search, filter, and delete tasks. Data is
                      scoped per user.
                    </p>
                  </div>
                  {taskDraft.id && (
                    <button
                      onClick={() =>
                        setTaskDraft({
                          id: "",
                          title: "",
                          description: "",
                          status: "todo",
                        })
                      }
                      className="rounded-lg border border-white/20 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-white/10"
                    >
                      Cancel edit
                    </button>
                  )}
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <label className="space-y-2 text-sm">
                    <span className="text-slate-200">Title</span>
                    <input
                      value={taskDraft.title}
                      onChange={(e) =>
                        setTaskDraft((p) => ({ ...p, title: e.target.value }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
                      placeholder="Ship onboarding"
                    />
                  </label>
                  <label className="space-y-2 text-sm">
                    <span className="text-slate-200">Status</span>
                    <select
                      value={taskDraft.status}
                      onChange={(e) =>
                        setTaskDraft((p) => ({
                          ...p,
                          status: e.target.value as Task["status"],
                        }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
                    >
                      <option value="todo">To do</option>
                      <option value="in-progress">In progress</option>
                      <option value="done">Done</option>
                    </select>
                  </label>
                  <label className="md:col-span-2 space-y-2 text-sm">
                    <span className="text-slate-200">Description</span>
                    <textarea
                      value={taskDraft.description}
                      onChange={(e) =>
                        setTaskDraft((p) => ({
                          ...p,
                          description: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
                      rows={3}
                      placeholder="Notes, acceptance criteria, links..."
                    />
                  </label>
                </div>

                {taskError && (
                  <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-100">
                    {taskError}
                  </div>
                )}

                <button
                  onClick={handleTaskSave}
                  className="mt-5 w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
                >
                  {taskDraft.id ? "Update task" : "Create task"}
                </button>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="flex flex-1 gap-3">
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
                      placeholder="Search by title or description"
                    />
                    <select
                      value={statusFilter}
                      onChange={(e) =>
                        setStatusFilter(e.target.value as typeof statusFilter)
                      }
                      className="w-40 rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
                    >
                      <option value="all">All statuses</option>
                      <option value="todo">To do</option>
                      <option value="in-progress">In progress</option>
                      <option value="done">Done</option>
                    </select>
                  </div>
                  <p className="text-xs text-slate-400">
                    {filteredTasks.length} item(s)
                  </p>
                </div>

                <div className="mt-4 space-y-3">
                  {filteredTasks.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-slate-900/60 px-4 py-6 text-center text-sm text-slate-300">
                      No tasks match your filters yet.
                    </div>
                  ) : (
                    filteredTasks.map((task) => (
                      <article
                        key={task.id}
                        className="flex flex-col gap-3 rounded-xl border border-white/10 bg-slate-900/60 p-4 md:flex-row md:items-start md:gap-4"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs uppercase tracking-wide text-slate-400">
                              {new Date(task.createdAt).toLocaleString()}
                            </span>
                            <span
                              className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
                                task.status === "done"
                                  ? "bg-emerald-500/20 text-emerald-200"
                                  : task.status === "in-progress"
                                    ? "bg-amber-500/20 text-amber-200"
                                    : "bg-slate-500/20 text-slate-200"
                              }`}
                            >
                              {task.status}
                            </span>
                          </div>
                          <h3 className="mt-1 text-lg font-semibold text-white">
                            {task.title}
                          </h3>
                          {task.description && (
                            <p className="mt-1 text-sm text-slate-300">
                              {task.description}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2 md:flex-col">
                          <button
                            onClick={() => handleTaskEdit(task)}
                            className="rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleTaskDelete(task.id)}
                            className="rounded-lg border border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/10"
                          >
                            Delete
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
