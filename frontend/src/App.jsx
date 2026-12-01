import React, { useCallback, useEffect, useMemo, useState } from "react";
import api from "./api";

const passwordPattern = "(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,16}";
const inputClass =
  "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100";
const buttonClass =
  "inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60";
const secondaryButtonClass =
  "inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50";

function readSession() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}
function errorMessage(error, fallback) {
  const message = error.response?.data?.message;
  return Array.isArray(message) ? message.join(". ") : message || fallback;
}
function Field({ label, className = "", ...props }) {
  return (
    <label className={`block text-sm font-medium text-slate-700 ${className}`}>
      {label}
      <input className={inputClass} {...props} />
    </label>
  );
}
function SelectField({ label, children, className = "", ...props }) {
  return (
    <label className={`block text-sm font-medium text-slate-700 ${className}`}>
      {label}
      <select className={inputClass} {...props}>
        {children}
      </select>
    </label>
  );
}
function Panel({ children, className = "" }) {
  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 ${className}`}
    >
      {children}
    </section>
  );
}
function EmptyState({ children }) {
  return (
    <div className="py-12 text-center text-sm text-slate-500">{children}</div>
  );
}
function sortRows(rows, key, direction) {
  return [...rows].sort((a, b) => {
    const left =
      key === "averageRating"
        ? a.averageRating
        : a.user && key !== "rating"
          ? a.user[key]
          : a[key];
    const right =
      key === "averageRating"
        ? b.averageRating
        : b.user && key !== "rating"
          ? b.user[key]
          : b[key];
    const result =
      typeof left === "number" && typeof right === "number"
        ? left - right
        : String(left ?? "").localeCompare(String(right ?? ""), undefined, {
            sensitivity: "base",
          });
    return direction === "desc" ? -result : result;
  });
}
function SortHeader({ label, field, sort, onSort }) {
  return (
    <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
      <button className="hover:text-indigo-700" onClick={() => onSort(field)}>
        {label}
        {sort.field === field ? (sort.direction === "asc" ? " ↑" : " ↓") : " ↕"}
      </button>
    </th>
  );
}

export default function App() {
  const [user, setUser] = useState(readSession);
  const [authMode, setAuthMode] = useState("login");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [adminTab, setAdminTab] = useState("overview");
  const [stats, setStats] = useState({ users: 0, stores: 0, ratings: 0 });
  const [users, setUsers] = useState([]);
  const [stores, setStores] = useState([]);
  const [owners, setOwners] = useState([]);
  const [ownerDashboard, setOwnerDashboard] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showUserForm, setShowUserForm] = useState(false);
  const [showStoreForm, setShowStoreForm] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [filters, setFilters] = useState({
    name: "",
    email: "",
    address: "",
    role: "",
  });
  const [storeSearch, setStoreSearch] = useState("");
  const [sort, setSort] = useState({ field: "name", direction: "asc" });
  const [refresh, setRefresh] = useState(0);

  const clearMessages = () => {
    setError("");
    setNotice("");
  };
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setSelectedUser(null);
    setAdminTab("overview");
    clearMessages();
  };
  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value),
      );
      params.sort = sort.field;
      params.order = sort.direction;
      const storeParams = Object.fromEntries(
        Object.entries(filters).filter(
          ([key, value]) => key !== "role" && value,
        ),
      );
      if (["name", "email", "address", "createdAt"].includes(sort.field))
        storeParams.sort = sort.field;
      storeParams.order = sort.direction;
      const [statsResponse, usersResponse, storesResponse, ownersResponse] =
        await Promise.all([
          api.get("/admin/stats"),
          api.get("/users", { params }),
          api.get("/stores", { params: storeParams }),
          api.get("/users", {
            params: { role: "STORE_OWNER", sort: "name", order: "asc" },
          }),
        ]);
      setStats(statsResponse.data);
      setUsers(usersResponse.data);
      setStores(storesResponse.data);
      setOwners(ownersResponse.data);
    } catch (e) {
      setError(errorMessage(e, "Could not load administrator data"));
    } finally {
      setLoading(false);
    }
  }, [filters, sort]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const load = async () => {
      clearMessages();
      setLoading(true);
      try {
        if (user.role === "ADMIN") {
          await loadAdminData();
        } else if (user.role === "STORE_OWNER") {
          const response = await api.get("/owner/dashboard");
          if (active) setOwnerDashboard(response.data);
        } else {
          const response = await api.get("/stores", {
            params: {
              search: storeSearch,
              sort: sort.field,
              order: sort.direction,
            },
          });
          if (active) setStores(response.data);
        }
      } catch (e) {
        if (active) setError(errorMessage(e, "Could not load dashboard"));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [user, adminTab, filters, sort, storeSearch, refresh, loadAdminData]);

  const sortedStores = useMemo(
    () => sortRows(stores, sort.field, sort.direction),
    [stores, sort],
  );
  const toggleSort = (field) =>
    setSort((current) => ({
      field,
      direction:
        current.field === field && current.direction === "asc" ? "desc" : "asc",
    }));
  const onAuthSubmit = async (event) => {
    event.preventDefault();
    clearMessages();
    setLoading(true);
    const form = Object.fromEntries(new FormData(event.currentTarget));
    try {
      if (authMode === "register") {
        await api.post("/auth/register", form);
        setAuthMode("login");
        setNotice("Account created. You can now sign in.");
      } else {
        const response = await api.post("/auth/login", form);
        localStorage.setItem("token", response.data.accessToken);
        localStorage.setItem("user", JSON.stringify(response.data.user));
        setUser(response.data.user);
        setAdminTab("overview");
      }
    } catch (e) {
      setError(
        errorMessage(
          e,
          authMode === "register" ? "Registration failed" : "Login failed",
        ),
      );
    } finally {
      setLoading(false);
    }
  };
  const submitRating = async (storeId, rating) => {
    clearMessages();
    try {
      await api.post(`/ratings/${storeId}`, { rating: Number(rating) });
      setNotice("Your rating has been saved.");
      setRefresh((n) => n + 1);
    } catch (e) {
      setError(errorMessage(e, "Could not save your rating"));
    }
  };
  const updatePassword = async (event) => {
    event.preventDefault();
    clearMessages();
    const formElement = event.currentTarget;
    try {
      await api.post("/auth/change-password", {
        password: new FormData(formElement).get("password"),
      });
      formElement.reset();
      setShowPasswordForm(false);
      setNotice("Password updated successfully.");
    } catch (e) {
      setError(errorMessage(e, "Password update failed"));
    }
  };
  const createAdminUser = async (event) => {
    event.preventDefault();
    clearMessages();
    const formElement = event.currentTarget;
    try {
      await api.post("/users", Object.fromEntries(new FormData(formElement)));
      formElement.reset();
      setShowUserForm(false);
      setNotice("User added successfully.");
      setRefresh((n) => n + 1);
    } catch (e) {
      setError(errorMessage(e, "Could not add user"));
    }
  };
  const createStore = async (event) => {
    event.preventDefault();
    clearMessages();
    const formElement = event.currentTarget;
    const form = Object.fromEntries(new FormData(formElement));
    if (form.ownerId) form.ownerId = Number(form.ownerId);
    else delete form.ownerId;
    try {
      await api.post("/stores", form);
      formElement.reset();
      setShowStoreForm(false);
      setNotice("Store added successfully.");
      setRefresh((n) => n + 1);
    } catch (e) {
      setError(errorMessage(e, "Could not add store"));
    }
  };
  const viewUser = async (id) => {
    clearMessages();
    try {
      const response = await api.get(`/users/${id}`);
      setSelectedUser(response.data);
    } catch (e) {
      setError(errorMessage(e, "Could not load user details"));
    }
  };

  if (!user)
    return (
      <main className="auth-page">
        <div className="auth-page-inner">
          <section className="hidden">
            <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
            <div className="relative flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-500 text-xl font-black">
                S
              </div>
              <span className="text-xl font-bold tracking-tight">
                StoreRate
              </span>
            </div>
            <div className="relative max-w-xl">
              <p className="mb-4 text-sm font-semibold uppercase tracking-[.25em] text-indigo-300">
                Make every visit count
              </p>
              <h1 className="text-5xl font-bold leading-tight xl:text-6xl">
                Discover great stores, together.
              </h1>
              <p className="mt-6 max-w-lg text-lg leading-8 text-slate-300">
                Share honest ratings, find your next favorite place, and learn
                what customers really think.
              </p>
              <div className="mt-10 flex gap-3 text-sm text-slate-300">
                <span className="rounded-full border border-white/15 px-4 py-2">
                  Trusted reviews
                </span>
                <span className="rounded-full border border-white/15 px-4 py-2">
                  Local discoveries
                </span>
              </div>
            </div>
            <p className="relative text-sm text-slate-500">
              A better way to choose where to shop.
            </p>
          </section>
          <section className="auth-section">
            <div className="auth-card-wrap">
              <div className="auth-logo">StoreRate</div>
              <div className="mb-7">
                <p className="text-sm font-semibold text-indigo-600">
                  WELCOME TO STORERATE
                </p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                  {authMode === "register"
                    ? "Create your account"
                    : "Sign in to your account"}
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  {authMode === "register"
                    ? "Join the community and start sharing ratings."
                    : "Access your dashboard and discover stores."}
                </p>
              </div>
              <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-200/70 p-1">
                <button
                  className={`rounded-lg py-2 text-sm font-semibold ${authMode === "login" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
                  onClick={() => {
                    setAuthMode("login");
                    clearMessages();
                  }}
                >
                  Sign in
                </button>
                <button
                  className={`rounded-lg py-2 text-sm font-semibold ${authMode === "register" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
                  onClick={() => {
                    setAuthMode("register");
                    clearMessages();
                  }}
                >
                  Create account
                </button>
              </div>
              <form
                onSubmit={onAuthSubmit}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
              >
                {authMode === "register" && (
                  <>
                    <Field
                      label="Full name"
                      name="name"
                      minLength="20"
                      maxLength="60"
                      autoComplete="name"
                      placeholder="20–60 characters"
                      required
                    />
                    <Field
                      label="Address"
                      name="address"
                      maxLength="400"
                      autoComplete="street-address"
                      placeholder="Your address"
                      required
                    />
                  </>
                )}
                <Field
                  label="Email address"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                />
                <Field
                  label="Password"
                  name="password"
                  type="password"
                  autoComplete={
                    authMode === "register"
                      ? "new-password"
                      : "current-password"
                  }
                  minLength={authMode === "register" ? 8 : undefined}
                  maxLength={authMode === "register" ? 16 : undefined}
                  pattern={
                    authMode === "register" ? passwordPattern : undefined
                  }
                  title="8–16 characters, including an uppercase letter and a special character"
                  required
                />
                {authMode === "register" && (
                  <p className="-mt-1 text-xs leading-5 text-slate-500">
                    Use 8–16 characters with at least one uppercase letter and
                    one special character.
                  </p>
                )}
                {error && (
                  <p
                    role="alert"
                    className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700"
                  >
                    {error}
                  </p>
                )}
                {notice && (
                  <p
                    role="status"
                    className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
                  >
                    {notice}
                  </p>
                )}
                <button
                  className={`${buttonClass} w-full py-3`}
                  disabled={loading}
                >
                  {loading
                    ? "Please wait…"
                    : authMode === "register"
                      ? "Create account"
                      : "Sign in"}
                </button>
              </form>
              <p className="mt-6 text-center text-xs text-slate-500">
                One secure sign-in for customers, store owners, and
                administrators.
              </p>
            </div>
          </section>
        </div>
      </main>
    );

  const title =
    user.role === "ADMIN"
      ? "Administrator dashboard"
      : user.role === "STORE_OWNER"
        ? "Store owner dashboard"
        : "Explore stores";
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 font-black text-white">
              S
            </div>
            <div>
              <p className="font-bold tracking-tight text-slate-900">
                StoreRate
              </p>
              <p className="hidden text-xs text-slate-500 sm:block">
                Store ratings made useful
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-800">
                {user.name}
              </p>
              <p className="text-xs text-slate-500">
                {user.role.replace("_", " ")}
              </p>
            </div>
            <button
              className={secondaryButtonClass}
              onClick={() => {
                clearMessages();
                setShowPasswordForm((shown) => !shown);
              }}
            >
              {showPasswordForm ? "Close" : "Update password"}
            </button>
            <button
              className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              onClick={logout}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-indigo-600">
              {user.role.replace("_", " ")}
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
              {title}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {user.role === "ADMIN"
                ? "Manage platform activity, users, and registered stores."
                : user.role === "STORE_OWNER"
                  ? "Track customer feedback and your store performance."
                  : "Search registered stores and share your experience."}
            </p>
          </div>
        </div>
        {error && (
          <p
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          >
            {notice}
          </p>
        )}
        {showPasswordForm && (
          <Panel className="mb-6 max-w-xl">
            <div className="mb-4">
              <h2 className="text-lg font-bold">Change your password</h2>
              <p className="mt-1 text-sm text-slate-500">
                8–16 characters, with an uppercase letter and a special
                character.
              </p>
            </div>
            <form
              onSubmit={updatePassword}
              className="flex flex-col gap-4 sm:flex-row sm:items-end"
            >
              <Field
                className="flex-1"
                label="New password"
                name="password"
                type="password"
                minLength="8"
                maxLength="16"
                pattern={passwordPattern}
                required
              />
              <button className={buttonClass}>Save password</button>
            </form>
          </Panel>
        )}

        {user.role === "ADMIN" && (
          <>
            <nav
              className="mb-6 flex gap-2 overflow-x-auto border-b border-slate-200"
              aria-label="Administrator sections"
            >
              {[
                ["overview", "Overview"],
                ["stores", "Stores"],
                ["users", "Users"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => {
                    setAdminTab(key);
                    clearMessages();
                  }}
                  className={`border-b-2 px-4 py-3 text-sm font-semibold ${adminTab === key ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
                >
                  {label}
                </button>
              ))}
            </nav>
            {adminTab === "overview" && (
              <>
                <div className="mb-6 grid gap-4 sm:grid-cols-3">
                  {[
                    ["Users", stats.users, "Across all roles"],
                    ["Stores", stats.stores, "Registered locations"],
                    ["Ratings", stats.ratings, "Customer submissions"],
                  ].map(([label, value, caption], i) => (
                    <Panel key={label} className="relative overflow-hidden">
                      <div
                        className={`absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-xl ${i === 0 ? "bg-indigo-50 text-indigo-600" : i === 1 ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}
                      >
                        {["U", "S", "★"][i]}
                      </div>
                      <p className="text-sm font-medium text-slate-500">
                        Total {label.toLowerCase()}
                      </p>
                      <p className="mt-3 text-4xl font-bold tracking-tight text-slate-900">
                        {value}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">{caption}</p>
                    </Panel>
                  ))}
                </div>
                <Panel>
                  <div className="mb-4">
                    <h2 className="text-lg font-bold">Platform snapshot</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Quick access to store and user management.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      className={buttonClass}
                      onClick={() => setAdminTab("stores")}
                    >
                      Manage stores
                    </button>
                    <button
                      className={secondaryButtonClass}
                      onClick={() => setAdminTab("users")}
                    >
                      Manage users
                    </button>
                  </div>
                </Panel>
              </>
            )}

            {adminTab === "stores" && (
              <div className="space-y-5">
                <Panel>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold">Registered stores</h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Store directory and current average ratings.
                      </p>
                    </div>
                    <button
                      className={buttonClass}
                      onClick={() => setShowStoreForm((shown) => !shown)}
                    >
                      {showStoreForm ? "Cancel" : "+ Add store"}
                    </button>
                  </div>
                  {showStoreForm && (
                    <form
                      onSubmit={createStore}
                      className="mt-5 grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"
                    >
                      <Field
                        label="Store name"
                        name="name"
                        maxLength="120"
                        required
                      />
                      <Field
                        label="Store email"
                        name="email"
                        type="email"
                        required
                      />
                      <Field
                        className="sm:col-span-2"
                        label="Address"
                        name="address"
                        maxLength="400"
                        required
                      />
                      <SelectField
                        className="sm:col-span-2"
                        label="Store owner (optional)"
                        name="ownerId"
                      >
                        <option value="">No owner assigned</option>
                        {owners.map((owner) => (
                          <option value={owner.id} key={owner.id}>
                            {owner.name} — {owner.email}
                          </option>
                        ))}
                      </SelectField>
                      <button className={`${buttonClass} sm:col-span-2`}>
                        Create store
                      </button>
                    </form>
                  )}
                  <div className="mt-5 grid gap-3 sm:grid-cols-3">
                    <Field
                      label="Filter by name"
                      value={filters.name}
                      onChange={(e) =>
                        setFilters({ ...filters, name: e.target.value })
                      }
                      placeholder="Store name"
                    />
                    <Field
                      label="Filter by email"
                      value={filters.email}
                      onChange={(e) =>
                        setFilters({ ...filters, email: e.target.value })
                      }
                      placeholder="Store email"
                    />
                    <Field
                      label="Filter by address"
                      value={filters.address}
                      onChange={(e) =>
                        setFilters({ ...filters, address: e.target.value })
                      }
                      placeholder="Store address"
                    />
                  </div>
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full min-w-[700px] text-sm">
                      <thead className="border-y border-slate-100 bg-slate-50">
                        <tr>
                          <SortHeader
                            label="Store"
                            field="name"
                            sort={sort}
                            onSort={toggleSort}
                          />
                          <SortHeader
                            label="Email"
                            field="email"
                            sort={sort}
                            onSort={toggleSort}
                          />
                          <SortHeader
                            label="Address"
                            field="address"
                            sort={sort}
                            onSort={toggleSort}
                          />
                          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Rating
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Owner
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {stores.map((store) => (
                          <tr
                            key={store.id}
                            className="border-b border-slate-100 last:border-0"
                          >
                            <td className="px-4 py-3 font-semibold text-slate-800">
                              {store.name}
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {store.email}
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {store.address}
                            </td>
                            <td className="px-4 py-3">
                              <span className="font-semibold text-amber-600">
                                ★ {store.averageRating.toFixed(1)}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {store.owner?.name || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!stores.length && (
                      <EmptyState>
                        {loading
                          ? "Loading stores…"
                          : "No stores match these filters."}
                      </EmptyState>
                    )}
                  </div>
                </Panel>
              </div>
            )}

            {adminTab === "users" && (
              <Panel>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">Platform users</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      View profiles and add users in any role.
                    </p>
                  </div>
                  <button
                    className={buttonClass}
                    onClick={() => setShowUserForm((shown) => !shown)}
                  >
                    {showUserForm ? "Cancel" : "+ Add user"}
                  </button>
                </div>
                {showUserForm && (
                  <form
                    onSubmit={createAdminUser}
                    className="mt-5 grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"
                  >
                    <Field
                      label="Full name (20–60 characters)"
                      name="name"
                      minLength="20"
                      maxLength="60"
                      required
                    />
                    <Field label="Email" name="email" type="email" required />
                    <Field
                      label="Address (up to 400 characters)"
                      name="address"
                      maxLength="400"
                      required
                    />
                    <Field
                      label="Password"
                      name="password"
                      type="password"
                      minLength="8"
                      maxLength="16"
                      pattern={passwordPattern}
                      required
                    />
                    <SelectField label="Role" name="role" required>
                      <option value="USER">Normal user</option>
                      <option value="ADMIN">System administrator</option>
                      <option value="STORE_OWNER">Store owner</option>
                    </SelectField>
                    <p className="self-end text-xs text-slate-500">
                      Password needs an uppercase letter and a special
                      character.
                    </p>
                    <div className="sm:col-span-2">
                      <button className={buttonClass}>Create user</button>
                    </div>
                  </form>
                )}
                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Field
                    label="Name"
                    value={filters.name}
                    onChange={(e) =>
                      setFilters({ ...filters, name: e.target.value })
                    }
                    placeholder="Filter name"
                  />
                  <Field
                    label="Email"
                    value={filters.email}
                    onChange={(e) =>
                      setFilters({ ...filters, email: e.target.value })
                    }
                    placeholder="Filter email"
                  />
                  <Field
                    label="Address"
                    value={filters.address}
                    onChange={(e) =>
                      setFilters({ ...filters, address: e.target.value })
                    }
                    placeholder="Filter address"
                  />
                  <SelectField
                    label="Role"
                    value={filters.role}
                    onChange={(e) =>
                      setFilters({ ...filters, role: e.target.value })
                    }
                  >
                    <option value="">All roles</option>
                    <option value="ADMIN">Administrator</option>
                    <option value="USER">Normal user</option>
                    <option value="STORE_OWNER">Store owner</option>
                  </SelectField>
                </div>
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[780px] text-sm">
                    <thead className="border-y border-slate-100 bg-slate-50">
                      <tr>
                        <SortHeader
                          label="Name"
                          field="name"
                          sort={sort}
                          onSort={toggleSort}
                        />
                        <SortHeader
                          label="Email"
                          field="email"
                          sort={sort}
                          onSort={toggleSort}
                        />
                        <SortHeader
                          label="Address"
                          field="address"
                          sort={sort}
                          onSort={toggleSort}
                        />
                        <SortHeader
                          label="Role"
                          field="role"
                          sort={sort}
                          onSort={toggleSort}
                        />
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Store rating
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Details
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((item) => (
                        <tr
                          key={item.id}
                          className="border-b border-slate-100 last:border-0"
                        >
                          <td className="px-4 py-3 font-semibold text-slate-800">
                            {item.name}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {item.email}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {item.address}
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                              {item.role.replace("_", " ")}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {item.stores?.length
                              ? item.stores
                                  .map(
                                    (store) =>
                                      `${store.name}: ★ ${store.averageRating.toFixed(1)}`,
                                  )
                                  .join(" · ")
                              : "—"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              className="font-semibold text-indigo-600 hover:text-indigo-800"
                              onClick={() => viewUser(item.id)}
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!users.length && (
                    <EmptyState>
                      {loading
                        ? "Loading users…"
                        : "No users match these filters."}
                    </EmptyState>
                  )}
                </div>
              </Panel>
            )}
          </>
        )}

        {user.role === "USER" && (
          <>
            <Panel className="mb-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold">Find a store</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Search by store name or address.
                  </p>
                </div>
                <div className="w-full sm:max-w-sm">
                  <Field
                    label="Search stores"
                    value={storeSearch}
                    onChange={(e) => setStoreSearch(e.target.value)}
                    placeholder="Try a name or neighborhood"
                  />
                </div>
              </div>
            </Panel>
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm text-slate-500">
                {stores.length} {stores.length === 1 ? "store" : "stores"} found
              </p>
              <SelectField
                label="Sort stores"
                value={sort.field}
                onChange={(e) => setSort({ ...sort, field: e.target.value })}
              >
                <option value="name">Name</option>
                <option value="address">Address</option>
                <option value="averageRating">Rating</option>
              </SelectField>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {sortedStores.map((store) => (
                <article
                  key={store.id}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">
                        {store.name}
                      </h3>
                      <p className="mt-1 text-sm leading-6 text-slate-500">
                        {store.address}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-amber-50 px-2.5 py-1.5 text-sm font-bold text-amber-700">
                      ★ {store.averageRating.toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-auto border-t border-slate-100 pt-4">
                    <p className="mb-3 text-sm text-slate-600">
                      Your rating:{" "}
                      <strong className="text-slate-900">
                        {store.submittedRating ?? "Not rated yet"}
                      </strong>
                    </p>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {store.submittedRating
                        ? "Update your rating"
                        : "Rate this store"}
                      <select
                        className={inputClass}
                        value={store.submittedRating ?? ""}
                        onChange={(e) => submitRating(store.id, e.target.value)}
                      >
                        <option value="" disabled>
                          Select 1–5
                        </option>
                        {[1, 2, 3, 4, 5].map((rating) => (
                          <option key={rating} value={rating}>
                            {rating} {rating === 1 ? "star" : "stars"}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </article>
              ))}
              {!stores.length && (
                <Panel className="md:col-span-2 xl:col-span-3">
                  <EmptyState>
                    {loading
                      ? "Loading stores…"
                      : "No stores found. Try a different search."}
                  </EmptyState>
                </Panel>
              )}
            </div>
          </>
        )}

        {user.role === "STORE_OWNER" && (
          <div className="space-y-5">
            {ownerDashboard.map((store) => {
              const ratings = sortRows(
                store.ratings || [],
                sort.field === "rating" ? "rating" : sort.field,
                sort.direction,
              );
              return (
                <Panel key={store.id}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                        Your store
                      </p>
                      <h2 className="mt-1 text-xl font-bold">{store.name}</h2>
                      <p className="mt-1 text-sm text-slate-500">
                        {store.address}
                      </p>
                    </div>
                    <div className="rounded-xl bg-amber-50 px-5 py-3 text-right">
                      <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                        Average rating
                      </p>
                      <p className="mt-1 text-2xl font-bold text-amber-800">
                        ★ {store.averageRating.toFixed(1)}{" "}
                        <span className="text-sm font-medium">/ 5</span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold">Customer submissions</h3>
                      <p className="mt-1 text-sm text-slate-500">
                        {ratings.length}{" "}
                        {ratings.length === 1 ? "rating" : "ratings"}
                      </p>
                    </div>
                    <SelectField
                      label="Sort submissions"
                      value={
                        sort.field === "email" || sort.field === "rating"
                          ? sort.field
                          : "name"
                      }
                      onChange={(e) =>
                        setSort({ ...sort, field: e.target.value })
                      }
                    >
                      <option value="name">Customer name</option>
                      <option value="email">Customer email</option>
                      <option value="rating">Rating</option>
                    </SelectField>
                  </div>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[550px] text-sm">
                      <thead className="border-y border-slate-100 bg-slate-50">
                        <tr>
                          <SortHeader
                            label="Customer"
                            field="name"
                            sort={sort}
                            onSort={toggleSort}
                          />
                          <SortHeader
                            label="Email"
                            field="email"
                            sort={sort}
                            onSort={toggleSort}
                          />
                          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Address
                          </th>
                          <SortHeader
                            label="Rating"
                            field="rating"
                            sort={sort}
                            onSort={toggleSort}
                          />
                        </tr>
                      </thead>
                      <tbody>
                        {ratings.map((rating) => (
                          <tr
                            className="border-b border-slate-100 last:border-0"
                            key={rating.id}
                          >
                            <td className="px-4 py-3 font-semibold text-slate-800">
                              {rating.user.name}
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {rating.user.email}
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {rating.user.address}
                            </td>
                            <td className="px-4 py-3 font-semibold text-amber-600">
                              ★ {rating.rating} / 5
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!ratings.length && (
                      <EmptyState>
                        This store has not received any ratings yet.
                      </EmptyState>
                    )}
                  </div>
                </Panel>
              );
            })}
            {!ownerDashboard.length && (
              <Panel>
                <EmptyState>
                  No stores are assigned to your account yet. Contact an
                  administrator to get started.
                </EmptyState>
              </Panel>
            )}
          </div>
        )}
      </main>

      {selectedUser && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/50 p-4"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelectedUser(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-detail-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                  User profile
                </p>
                <h2 id="user-detail-title" className="mt-1 text-xl font-bold">
                  {selectedUser.name}
                </h2>
              </div>
              <button
                className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100"
                aria-label="Close details"
                onClick={() => setSelectedUser(null)}
              >
                ✕
              </button>
            </div>
            <dl className="mt-5 grid gap-4 text-sm">
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {selectedUser.email}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Address</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {selectedUser.address}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Role</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {selectedUser.role.replace("_", " ")}
                </dd>
              </div>
            </dl>
            {selectedUser.stores?.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="font-semibold">Store rating summary</h3>
                {selectedUser.stores.map((store) => (
                  <p
                    key={store.id}
                    className="mt-2 flex justify-between text-sm"
                  >
                    <span>{store.name}</span>
                    <strong className="text-amber-700">
                      ★ {store.averageRating.toFixed(1)} / 5
                    </strong>
                  </p>
                ))}
              </div>
            )}
            <div className="mt-6 text-right">
              <button
                className={secondaryButtonClass}
                onClick={() => setSelectedUser(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
