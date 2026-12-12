"use strict";

const page = document.body.dataset.page;

if (page === "browse") {
  const TYPES = ["Websites", "Web apps", "Mobile apps", "Business tools"];
  const PAYMENTS = ["Orange Money", "MyZaka", "Smega", "Bank transfer"];
  const SEED = [
    { id: 1, title: "School Management System", type: "Web apps", seller: "Neo Kgosi", stack: "PHP, MySQL", price: 2500, demo: "https://example.com", desc: "Student records, fees, timetables and report cards for primary and junior secondary schools." },
    { id: 2, title: "Salon Booking Website", type: "Websites", seller: "Tebogo Molefe", stack: "HTML, CSS, JavaScript", price: 900, demo: "https://example.com", desc: "Clients pick a service and a time slot. The owner gets the booking by WhatsApp." },
    { id: 3, title: "Shop Stock and Sales Tracker", type: "Business tools", seller: "Kagiso Seretse", stack: "Next.js, Supabase", price: 1800, demo: "https://example.com", desc: "Track stock, daily sales and low-stock alerts for a small retail shop." },
    { id: 4, title: "Bus Route Finder", type: "Mobile apps", seller: "Lorato Dube", stack: "Flutter", price: 3200, demo: "https://example.com", desc: "Find combi and bus routes between towns, with stops and fares." },
    { id: 5, title: "Church Website with Events", type: "Websites", seller: "Thabo Mokgosi", stack: "WordPress, PHP", price: 700, demo: "https://example.com", desc: "Service times, an events calendar, sermon uploads and a contact page." },
    { id: 6, title: "Rental Property Manager", type: "Web apps", seller: "Mpho Phiri", stack: "Laravel, MySQL", price: 2200, demo: "https://example.com", desc: "Tenants, rent due dates, receipts and maintenance requests in one place." }
  ];

  const $ = selector => document.querySelector(selector);
  const esc = value => String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
  const pula = value => "P" + Number(value).toLocaleString("en-US");
  const store = {
    get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ } }
  };
  const safeUrl = url => { try { const parsed = new URL(url); return /^https?:$/.test(parsed.protocol) ? parsed.href : ""; } catch { return ""; } };

  let listings = [];
  let type = "All";
  let query = "";

  function card(listing) {
    const demo = safeUrl(listing.demo);
    return `<article class="card">
    <p class="tag">${esc(listing.type)}</p>
    <h2>${esc(listing.title)}</h2>
    <p class="by">by ${esc(listing.seller)}. Built with ${esc(listing.stack)}.</p>
    <p class="desc">${esc(listing.desc)}</p>
    ${demo ? `<a class="demo" href="${esc(demo)}" target="_blank" rel="noopener noreferrer">View live demo</a>` : ""}
    <a class="demo" href="listing.html?id=${encodeURIComponent(listing.id)}">View listing details</a>
    <p class="price">${pula(listing.price)}</p>
    <div class="acts">
      <button class="btn solid" data-act="buy" data-id="${listing.id}" type="button">Buy original</button>
      <button class="btn" data-act="custom" data-id="${listing.id}" type="button">Request custom version</button>
    </div>
  </article>`;
  }

  function render() {
    const filtered = listings.filter(listing =>
      (type === "All" || listing.type === type) &&
      [listing.title, listing.desc, listing.stack, listing.seller, listing.type].join(" ").toLowerCase().includes(query));
    $("#count").textContent = `${filtered.length} ${filtered.length === 1 ? "listing" : "listings"}`;
    $("#grid").innerHTML = filtered.length
      ? filtered.map(card).join("")
      : `<p class="empty">Nothing matches that search. Try another word or clear the filter.</p>`;
  }

  function renderChips() {
    $("#chips").innerHTML = ["All", ...TYPES].map(value =>
      `<button class="chip" type="button" data-type="${value}" aria-pressed="${value === type}">${value}</button>`).join("");
  }

  const dialog = $("#dlg"), dialogBody = $("#dlgBody");
  const field = (name, label, inputType = "text", required = true) => inputType === "textarea"
    ? `<label>${label}<textarea name="${name}" rows="4" ${required ? "required" : ""}></textarea></label>`
    : `<label>${label}<input name="${name}" type="${inputType}" ${inputType === "number" ? 'min="1"' : ""} ${required ? "required" : ""}></label>`;
  const select = (name, label, options) => `<label>${label}<select name="${name}">${options.map(option => `<option>${esc(option)}</option>`).join("")}</select></label>`;

  function ask(title, subtitle, fields, label, done) {
    dialogBody.innerHTML = `<h2>${esc(title)}</h2><p class="sub">${esc(subtitle)}</p>
    <form>${fields}<div class="row">
      <button class="btn" type="button" data-close>Cancel</button>
      <button class="btn solid">${esc(label)}</button></div></form>`;
    dialogBody.querySelector("form").onsubmit = event => {
      event.preventDefault();
      done(Object.fromEntries(new FormData(event.target)));
      dialog.close();
    };
    dialog.showModal();
  }

  let timer;
  function toast(message) {
    const element = $("#toast");
    element.textContent = message;
    element.classList.add("on");
    clearTimeout(timer);
    timer = setTimeout(() => element.classList.remove("on"), 3500);
  }

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The request could not be completed.");
    return data;
  }

  async function loadListings() {
    try {
      const data = await api("/api/listings");
      listings = data.listings || [];
    } catch {
      listings = [...SEED];
    }
    render();
  }

  function buy(listing) {
    ask(`Buy ${listing.title}`, `${pula(listing.price)}. You get the original app and its source files.`,
      select("pay", "Pay with", PAYMENTS) + field("name", "Your name") + field("phone", "Phone number", "tel"),
      `Pay ${pula(listing.price)}`,
      async data => {
        try {
          await api("/api/orders", {
            method: "POST",
            body: JSON.stringify({ listingId: listing.id, pay: data.pay, name: data.name, phone: data.phone })
          });
          toast("Order submitted.");
        } catch (error) {
          toast(error.message === "Please sign in." ? "Please sign in before placing an order." : error.message);
        }
      });
  }

  function custom(listing) {
    ask(`Request a custom ${listing.title}`, `${listing.seller} will reply with a price and a timeline.`,
      field("name", "Your name") + field("email", "Email", "email") +
      field("brief", "What should be different?", "textarea") + field("budget", "Budget in Pula", "number", false),
      "Send request",
      async data => {
        try {
          await api("/api/requests", {
            method: "POST",
            body: JSON.stringify({ listingId: listing.id, ...data, budget: data.budget ? Number(data.budget) : null })
          });
          toast(`Request sent to ${listing.seller}.`);
        } catch (error) {
          toast(error.message === "Please sign in." ? "Please sign in before sending a request." : error.message);
        }
      });
  }

  function sell() {
    ask("Sell your work", "Your listing appears on the page straight away.",
      field("title", "Name of the app or website") + select("type", "Type", TYPES) +
      field("seller", "Your name") + field("stack", "Tech stack") +
      field("price", "Price in Pula", "number") + field("demo", "Live demo link", "url", false) +
      field("desc", "What does it do?", "textarea"),
      "Publish listing",
      async data => {
        const listing = { ...data, id: Date.now(), price: Math.max(1, Number(data.price) || 1) };
        try {
          await api("/api/listings", {
            method: "POST",
            body: JSON.stringify({ ...data, price: listing.price, desc: data.desc })
          });
          await loadListings();
          toast("Published.");
        } catch (error) {
          toast(error.message === "Please sign in." ? "Please sign in before publishing a listing." : error.message);
        }
      });
  }

  $("#grid").addEventListener("click", event => {
    const button = event.target.closest("button[data-act]");
    if (!button) return;
    const listing = listings.find(item => String(item.id) === button.dataset.id);
    if (listing) (button.dataset.act === "buy" ? buy : custom)(listing);
  });
  $("#chips").addEventListener("click", event => {
    const button = event.target.closest("[data-type]");
    if (!button) return;
    type = button.dataset.type;
    renderChips();
    loadListings();
  });
  $("#search").addEventListener("input", event => { query = event.target.value.trim().toLowerCase(); render(); });
  if ($("#sellBtn")) $("#sellBtn").addEventListener("click", sell);
  dialog.addEventListener("click", event => { if (event.target.closest("[data-close]")) dialog.close(); });

  renderChips();
  loadListings();
}

if (page === "sign-in") {
  const form = document.querySelector("#authForm");
  const modeIn = document.querySelector("#modeIn");
  const modeUp = document.querySelector("#modeUp");
  const upOnly = document.querySelector("#upOnly");
  const termsRow = document.querySelector("#termsRow");
  const pwHint = document.querySelector("#pwHint");
  const forgotRow = document.querySelector("#forgotRow");
  const submit = document.querySelector("#submit");
  const title = document.querySelector("#title");
  const lede = document.querySelector("#lede");
  const password = document.querySelector("#pw");
  const credentialsOnly = document.querySelector("#credentialsOnly");
  const otpOnly = document.querySelector("#otpOnly");
  const backFromOtp = document.querySelector("#backFromOtp");
  const showPw = document.querySelector("#showPw");
  const error = document.querySelector("#err");
  const status = document.querySelector("#status");
  let mode = "in";
  let adminOtpChallenge = "";
  let dashboardPath = "buyer-dashboard.html";

  function dashboardForRole(role) {
    if (role === "admin") return "admin-dashboard.html";
    if (role === "both") return "dashboard.html";
    if (role === "seller") return "seller-dashboard.html";
    return "buyer-dashboard.html";
  }

  const setMode = nextMode => {
    mode = nextMode;
    adminOtpChallenge = "";
    const creating = mode === "up";
    modeIn.hidden = false;
    modeUp.hidden = false;
    credentialsOnly.hidden = false;
    otpOnly.hidden = true;
    modeIn.setAttribute("aria-pressed", String(!creating));
    modeUp.setAttribute("aria-pressed", String(creating));
    upOnly.hidden = !creating;
    termsRow.hidden = !creating;
    pwHint.hidden = !creating;
    forgotRow.hidden = creating;
    password.autocomplete = creating ? "new-password" : "current-password";
    title.textContent = creating ? "Create your account" : "Welcome back";
    lede.textContent = creating
      ? "Join VaultBW to buy or sell digital work."
      : "Sign in to manage your orders and listings.";
    submit.textContent = creating ? "Create account" : "Sign in";
    error.textContent = "";
    status.textContent = "";
  };

  modeIn.addEventListener("click", () => setMode("in"));
  modeUp.addEventListener("click", () => setMode("up"));
  backFromOtp.addEventListener("click", () => {
    adminOtpChallenge = "";
    form.elements.otp.value = "";
    setMode("in");
  });
  showPw.addEventListener("click", () => {
    const visible = password.type === "text";
    password.type = visible ? "password" : "text";
    showPw.textContent = visible ? "Show" : "Hide";
    showPw.setAttribute("aria-pressed", String(!visible));
    password.focus();
  });

  document.querySelector("#forgot").addEventListener("click", async event => {
    event.preventDefault();
    const email = form.elements.email.value.trim();
    if (!email) {
      error.textContent = "Enter your email address first.";
      form.elements.email.focus();
      return;
    }
    try {
      const response = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      const data = await response.json();
      status.textContent = data.message || "If an account exists, reset instructions will be sent.";
      error.textContent = "";
    } catch {
      error.textContent = "Could not connect to the server.";
    }
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    error.textContent = "";
    status.textContent = "";
    if (adminOtpChallenge) {
      try {
        const response = await fetch("/api/auth/verify-admin-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ challengeId: adminOtpChallenge, code: form.elements.otp.value.trim() })
        });
        const result = await response.json();
        if (!response.ok) {
          error.textContent = result.error || "Could not verify the code.";
          return;
        }
        form.reset();
        window.location.assign("admin-dashboard.html");
      } catch {
        error.textContent = "Could not connect to the server.";
      }
      return;
    }
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim().toLowerCase();
    const pass = String(data.get("password") || "");
    if (!email || !pass) {
      error.textContent = "Enter both your email and password.";
      return;
    }

    if (mode === "up") {
      if (!name) {
        error.textContent = "Enter your full name.";
        form.elements.name.focus();
        return;
      }
      if (pass.length < 8) {
        error.textContent = "Use at least 8 characters for your password.";
        password.focus();
        return;
      }
      if (!data.get("terms")) {
        error.textContent = "Please agree to the terms and privacy policy.";
        return;
      }
      try {
        const response = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password: pass, role: String(data.get("role") || "buyer") })
        });
        const result = await response.json();
        if (!response.ok) {
          error.textContent = result.error || "Could not create your account.";
          return;
        }
        dashboardPath = dashboardForRole(result.user.role);
        status.textContent = "Account created. You are now signed in.";
      } catch {
        error.textContent = "Could not connect to the server.";
        return;
      }
    } else {
      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password: pass })
        });
        const result = await response.json();
        if (!response.ok) {
          error.textContent = result.error || "Email or password is incorrect.";
          password.focus();
          return;
        }
        if (result.requiresOtp) {
          adminOtpChallenge = result.challengeId;
          modeIn.hidden = true;
          modeUp.hidden = true;
          upOnly.hidden = true;
          credentialsOnly.hidden = true;
          termsRow.hidden = true;
          forgotRow.hidden = true;
          otpOnly.hidden = false;
          form.elements.otp.focus();
          title.textContent = "Verify admin sign-in";
          lede.textContent = `Enter the 6-digit code sent to your admin email address.`;
          submit.textContent = "Verify and continue";
          status.textContent = "Verification code sent. It expires in 10 minutes.";
          return;
        }
        dashboardPath = dashboardForRole(result.user.role);
        status.textContent = "Signed in successfully.";
      } catch {
        error.textContent = "Could not connect to the server.";
        return;
      }
    }
    form.reset();
    window.location.assign(dashboardPath);
  });
}

if (page === "buyer-dashboard") {
  const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
  const pula = value => "P" + Number(value).toLocaleString("en-US");
  const panel = document.querySelector("#dashboardPanel");

  function renderRows(items, kind) {
    if (!items.length) return `<p>No ${kind} yet. <a href="browse.html">Browse listings</a> to get started.</p>`;
    return `<div class="grid">${items.map(item => `
    <article class="card">
      <p class="tag">${esc(item.status)}</p>
      <h3>${esc(item.title)}</h3>
      ${kind === "orders"
        ? `<p class="price">${pula(item.price)}</p><p class="by">Payment: ${esc(item.payment)}</p>`
        : `<p class="desc">${esc(item.brief)}</p>${item.budget ? `<p class="price">Budget: ${pula(item.budget)}</p>` : ""}`}
      <p class="by">Submitted ${esc(item.created_at)}</p>
    </article>
  `).join("")}</div>`;
  }

  async function load() {
    try {
      const meResponse = await fetch("/api/auth/me");
      const me = await meResponse.json();
      if (!me.user) {
        document.querySelector("#dashboardTitle").textContent = "Sign in required";
        document.querySelector("#dashboardLede").textContent = "Sign in to view your orders and requests.";
        panel.innerHTML = '<a class="btn solid" href="sign-in.html">Sign in</a>';
        return;
      }
      document.querySelector("#dashboardTitle").textContent = `Hello, ${me.user.name}`;
      document.querySelector("#dashboardLede").textContent = "Your purchases and custom project requests.";
      const response = await fetch("/api/buyer/dashboard");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load your buyer dashboard.");
      document.querySelector("#dashboardStats").innerHTML = `
      <article class="card"><p>Orders</p><strong>${data.orders.length}</strong></article>
      <article class="card"><p>Custom requests</p><strong>${data.requests.length}</strong></article>
    `;
      panel.innerHTML = `
      <div class="dashboard-section"><h2>Your orders</h2>${renderRows(data.orders, "orders")}</div>
      <div class="dashboard-section"><h2>Your custom requests</h2>${renderRows(data.requests, "requests")}</div>
    `;
    } catch (error) {
      panel.innerHTML = `<p class="err">${esc(error.message || "Could not load your dashboard.")}</p>`;
    }
  }
  load();
}

if (page === "contact") {
  const contactForm = document.querySelector("#contactForm");
  const contactStatus = document.querySelector("#contactStatus");
  const contactEmail = "tefoselelo40@gmail.com";
  contactForm.addEventListener("submit", event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(contactForm));
    const message = [`Name: ${data.name}`, `Email: ${data.email}`, "", data.message].join("\n");
    const mailto = `mailto:${contactEmail}?subject=${encodeURIComponent("VaultBW website contact")}&body=${encodeURIComponent(message)}`;
    contactStatus.textContent = "Opening your email app. Review and send the message there.";
    window.location.href = mailto;
  });
}

if (page === "admin-dashboard") {
  async function loadAdmin() {
    const panel = document.querySelector("#dashboardPanel");
    function renderPreviewAdmin() {
      document.body.classList.add("admin-dashboard");
      panel.innerHTML = `
        <aside class="admin-sidebar">
          <a class="admin-brand" href="index.html">VaultBW</a>
          <nav class="admin-nav" aria-label="Admin sections">
            ${["Overview", "Orders", "Listings", "Reports", "Payouts", "Requests", "Messages", "Users", "Finance", "Settings", "Admin log"].map(item => `
              <button type="button" class="admin-nav-item ${item === "Overview" ? "active" : ""}" data-preview-view="${item}">
                <span class="nav-icon" aria-hidden="true">${item === "Overview" ? "⌂" : item === "Orders" ? "▤" : item === "Listings" ? "⌘" : item === "Payouts" ? "▱" : item === "Requests" ? "▢" : item === "Messages" ? "✉" : item === "Users" ? "♙" : item === "Admin log" ? "≡" : item === "Reports" ? "⚑" : item === "Finance" ? "P" : "⚙"}</span>
                ${item}${item === "Listings" ? '<span class="nav-count">3</span>' : ""}
              </button>`).join("")}
          </nav>
        </aside>
        <section class="admin-content">
          <header class="admin-heading">
            <h1>Overview</h1>
            <label class="admin-search" hidden><span class="sr-only">Search orders</span><input type="search" placeholder="Search VB-1042"></label>
          </header>
          <div class="admin-view-body">
            <div class="admin-stat-grid overview-stat-grid">
              <article><p>Pending orders</p><strong>4</strong></article><article><p>Unpaid over 48h</p><strong>2</strong></article>
              <article><p>Listings in review</p><strong>3</strong></article><article><p>Open reports</p><strong>0</strong></article>
              <article><p>Payouts owed</p><strong>P 1,275</strong></article><article><p>Unread messages</p><strong>2</strong></article>
            </div>
            <div class="admin-stat-grid overview-sales-grid">
              <article><p>Sales this week</p><strong>P 4,820</strong></article><article><p>Sales this month</p><strong>P 18,900</strong></article><article><p>Commission earned (15%)</p><strong>P 2,835</strong></article>
            </div>
            <section class="admin-activity"><h2>Recent admin activity</h2><ol><li><strong>Admin</strong> approved listing #3<time>Today</time></li><li><strong>Admin</strong> marked order #1041 paid<time>Yesterday</time></li></ol></section>
          </div>
        </section>`;
      const previewSections = {
        Overview: `<div class="admin-stat-grid overview-stat-grid"><article><p>Pending orders</p><strong>4</strong></article><article><p>Unpaid over 48h</p><strong>2</strong></article><article><p>Listings in review</p><strong>3</strong></article><article><p>Open reports</p><strong>0</strong></article><article><p>Payouts owed</p><strong>P 1,275</strong></article><article><p>Unread messages</p><strong>2</strong></article></div><div class="admin-stat-grid overview-sales-grid"><article><p>Sales this week</p><strong>P 4,820</strong></article><article><p>Sales this month</p><strong>P 18,900</strong></article><article><p>Commission earned (15%)</p><strong>P 2,835</strong></article></div><section class="admin-activity"><h2>Recent admin activity</h2><ol><li><strong>Admin</strong> approved listing #3<time>Today</time></li><li><strong>Admin</strong> marked order #1041 paid<time>Yesterday</time></li></ol></section>`,
        Orders: `<div class="admin-tabs" role="tablist">${["All", "Pending", "Paid", "Refunded"].map(status => `<button type="button" role="tab" class="${status === "All" ? "active" : ""}" aria-selected="${status === "All"}" data-preview-status="${status}">${status}</button>`).join("")}</div><div class="admin-table"><div class="admin-table-head"><span>Reference</span><span>Buyer</span><span>Listing</span><span>Amount</span><span>Status</span><span>Actions</span></div><div class="admin-table-row"><span>VB-1042</span><span>Lesego M.</span><span>Salon booking</span><span>P 850</span><span class="order-status pending">Pending</span><span class="row-action"><button class="mark-paid" type="button">Mark paid</button></span></div><div class="admin-table-row"><span>VB-1041</span><span>Neo K.</span><span>Stock tracker</span><span>P 1,200</span><span class="order-status paid">Paid</span><span class="row-action"><button class="view-action" type="button">Details</button></span></div><div class="admin-table-row"><span>VB-1040</span><span>Thato M.</span><span>School website</span><span>P 2,500</span><span class="order-status refunded">Refunded</span><span class="row-action"><button class="view-action" type="button">Details</button></span></div></div>`,
        Listings: `<div class="admin-table"><div class="admin-table-head listing-row"><span>Listing</span><span>Seller</span><span>Price</span><span>Status</span><span>Action</span></div>
          <div class="admin-table-row listing-row"><span>Salon booking</span><span>Neo Kgosi</span><span>P 850</span><span class="order-status paid">Approved</span><span class="row-action"><button class="view-action" type="button">View</button></span></div>
          <div class="admin-table-row listing-row"><span>Stock tracker</span><span>Kagiso Seretse</span><span>P 1,200</span><span class="order-status pending">Pending</span><span class="row-action"><button class="mark-paid" type="button">Approve</button></span></div></div>`,
        Payouts: `<div class="admin-data-table-wrap"><table class="admin-data-table"><thead><tr><th>Order</th><th>Seller</th><th>Listing</th><th>Amount</th><th>Payment</th><th>Status</th></tr></thead><tbody><tr><td>VB-1042</td><td>Neo Kgosi</td><td>Salon booking</td><td>P 850</td><td>Orange Money</td><td>Pending</td></tr></tbody></table></div>`,
        Requests: `<div class="admin-data-table-wrap"><table class="admin-data-table"><thead><tr><th>Name</th><th>Email</th><th>Listing</th><th>Request</th><th>Budget</th><th>Status</th></tr></thead><tbody><tr><td>Lesego M.</td><td>lesego@example.com</td><td>Salon booking</td><td>Need booking site changes</td><td>P 1,500</td><td>Pending</td></tr></tbody></table></div>`,
        Messages: `<div class="admin-data-table-wrap"><table class="admin-data-table"><thead><tr><th>Name</th><th>Email</th><th>Listing</th><th>Message</th><th>Budget</th><th>Status</th></tr></thead><tbody><tr><td>Lesego M.</td><td>lesego@example.com</td><td>Salon booking</td><td>Need booking site changes</td><td>P 1,500</td><td>New request</td></tr></tbody></table></div>`,
        Users: `<div class="admin-data-table-wrap"><table class="admin-data-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead><tbody><tr><td>Neo Kgosi</td><td>neo@example.com</td><td>Seller</td><td>Dec 10, 2026</td></tr></tbody></table></div>`,
        Reports: `<p class="admin-empty">No reports recorded yet.</p>`,
        Finance: `<p class="admin-empty">Finance reporting will be available in a later build phase.</p>`,
        Settings: `<p class="admin-empty">Current policy: 15% commission · 7-day refund window · 48-hour unpaid alert.</p>`,
        "Admin log": `<p class="admin-empty">Admin actions will appear here as they are recorded.</p>`
      };
      panel.querySelectorAll("[data-preview-view]").forEach(button => button.addEventListener("click", () => {
        const view = button.dataset.previewView;
        panel.querySelectorAll("[data-preview-view]").forEach(navButton => {
          navButton.classList.toggle("active", navButton === button);
        });
        panel.querySelector(".admin-heading h1").textContent = view;
        const content = panel.querySelector(".admin-content");
        content.querySelector(".admin-search").hidden = view !== "Orders";
        const viewBody = content.querySelector(".admin-view-body");
        viewBody.innerHTML = previewSections[view];
      }));
      panel.addEventListener("click", event => {
        const tab = event.target.closest("[data-preview-status]");
        if (!tab) return;
        const selectedStatus = tab.dataset.previewStatus.toLowerCase();
        panel.querySelectorAll("[data-preview-status]").forEach(statusTab => {
          const selected = statusTab === tab;
          statusTab.classList.toggle("active", selected);
          statusTab.setAttribute("aria-selected", String(selected));
        });
        panel.querySelectorAll(".admin-table-row").forEach(row => {
          const status = row.querySelector(".order-status");
          row.hidden = selectedStatus !== "all" && !status.classList.contains(selectedStatus);
        });
      });
    }
    try {
      const meResponse = await fetch("/api/auth/me");
      if (!meResponse.ok) {
        renderPreviewAdmin();
        return;
      }
      const me = await meResponse.json();
      if (!me.user) {
        window.location.replace("sign-in.html");
        return;
      }
      if (me.user.role !== "admin") {
        window.location.replace("dashboard.html");
        return;
      }

      const response = await fetch("/api/admin/dashboard");
      if (!response.ok) throw new Error("Could not load admin data.");
      const data = await response.json();
      const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
      const pula = value => "P " + Number(value || 0).toLocaleString("en-US");
      document.body.classList.add("admin-dashboard");

      const listingsById = new Map(data.listings.map(listing => [String(listing.id), listing]));
      const commissionRate = Number(data.settings?.commissionRate || 15);
      let activeView = "Overview";
      let activeStatus = "All";
      let search = "";
      let dateFrom = "";
      let dateTo = "";
      let listingSearch = "";
      let listingStatus = "All";

      const orderReference = order => `VB-${String(1000 + Number(order.id)).padStart(4, "0")}`;
      const commissionFor = amount => Math.round(Number(amount || 0) * commissionRate) / 100;
      const readableDate = value => value ? new Date(value.replace(" ", "T") + (value.includes("Z") ? "" : "Z")).toLocaleString() : "—";

      async function refreshAdminData() {
        const response = await fetch("/api/admin/dashboard");
        const fresh = await response.json();
        if (!response.ok) throw new Error(fresh.error || "Could not refresh admin data.");
        Object.assign(data, fresh);
        listingsById.clear();
        data.listings.forEach(listing => listingsById.set(String(listing.id), listing));
      }

      function orderRows() {
        return data.orders.filter(order => {
          const listing = listingsById.get(String(order.listing_id));
          const status = String(order.status || "pending").toLowerCase();
          const matchesStatus = activeStatus === "All" ||
            (activeStatus === "Pending" && status === "pending") ||
            (activeStatus === "Paid" && ["paid", "approved", "completed"].includes(status)) ||
            (activeStatus === "Refunded" && status === "refunded") ||
            (activeStatus === "Cancelled" && status === "cancelled");
          const created = String(order.created_at || "").slice(0, 10);
          const matchesDate = (!dateFrom || created >= dateFrom) && (!dateTo || created <= dateTo);
          const haystack = `${orderReference(order)} ${order.buyer_name || order.name || ""} ${order.buyer_email || ""} ${listing?.title || order.listing_title || ""}`.toLowerCase();
          return matchesStatus && matchesDate && haystack.includes(search.toLowerCase());
        }).map(order => {
          const listing = listingsById.get(String(order.listing_id));
          const status = String(order.status || "pending").toLowerCase();
          const statusClass = status === "paid" ? "paid" : ["refunded", "cancelled"].includes(status) ? "refunded" : "pending";
          const amount = Number(order.listing_price ?? listing?.price ?? 0);
          const title = order.listing_title || listing?.title || "Unknown item";
          const action = status === "pending"
            ? `<button class="mark-paid" type="button" data-order-action="paid" data-order-id="${order.id}">Mark paid</button><button class="view-action" type="button" data-order-action="cancelled" data-order-id="${order.id}">Cancel</button>`
            : status === "paid"
              ? `<button class="mark-paid" type="button" data-order-action="refunded" data-order-id="${order.id}">Refund</button>${order.kind === "branded" && !order.delivered_at ? `<button class="view-action" type="button" data-order-action="delivered" data-order-id="${order.id}">Delivered</button>` : ""}`
              : "";
          return `<div class="admin-table-row order-row">
            <span>${esc(orderReference(order))}</span><span>${esc(order.buyer_name || order.name || "Unknown buyer")}</span>
            <span>${esc(title)}</span><span>${esc(pula(amount))}</span>
            <span class="order-status ${statusClass}">${esc(status)}</span>
            <span>${esc(String(order.created_at || "").slice(0, 10))}</span>
            <span class="row-action">${action}<button class="view-action" type="button" data-order-action="details" data-order-id="${order.id}">Details</button></span>
          </div>`;
        }).join("");
      }

      function orderTableMarkup() {
        return `<div class="admin-table">
          <div class="admin-table-head order-row"><span>Reference</span><span>Buyer</span><span>Listing</span><span>Amount</span><span>Status</span><span>Date</span><span>Actions</span></div>
          ${orderRows() || '<p class="admin-empty">No orders match the selected filters.</p>'}
        </div>`;
      }

      function overviewContent() {
        const overview = data.overview || {};
        const activityRows = (data.activity || []).map(item => {
          let details = {};
          try { details = JSON.parse(item.details || "{}"); } catch { details = {}; }
          const detailText = details.reason || details.paymentReference || "";
          return `<li><strong>${esc(item.admin_name)}</strong> ${esc(item.action.replace(/_/g, " "))} ${esc(item.entity_type)} #${esc(item.entity_id)}${detailText ? ` — ${esc(detailText)}` : ""}<time>${esc(readableDate(item.created_at))}</time></li>`;
        }).join("");
        return `<div class="admin-stat-grid overview-stat-grid">
            <article><p>Pending orders</p><strong>${Number(overview.pendingOrders || 0)}</strong></article>
            <article><p>Unpaid over ${Number(data.settings?.unpaidAlertHours || 48)}h</p><strong>${Number(overview.overdueOrders || 0)}</strong></article>
            <article><p>Listings in review</p><strong>${Number(overview.listingsInReview || 0)}</strong></article>
            <article><p>Open reports</p><strong>${Number(overview.openReports || 0)}</strong></article>
            <article><p>Payouts owed</p><strong>${esc(pula(overview.payoutsOwed))}</strong></article>
            <article><p>Unread messages</p><strong>${Number(overview.unreadMessages || 0)}</strong></article>
          </div>
          <div class="admin-stat-grid overview-sales-grid">
            <article><p>Sales this week</p><strong>${esc(pula(overview.salesThisWeek))}</strong></article>
            <article><p>Sales this month</p><strong>${esc(pula(overview.salesThisMonth))}</strong></article>
            <article><p>Commission earned (${commissionRate}%)</p><strong>${esc(pula(overview.commissionEarned))}</strong></article>
          </div>
          <section class="admin-activity"><h2>Recent admin activity</h2>
            ${activityRows ? `<ol>${activityRows}</ol>` : '<p class="admin-empty">Admin actions will appear here as they are recorded.</p>'}
          </section>`;
      }

      function listingRows() {
        return data.listings.filter(listing => {
          const query = listingSearch.toLowerCase();
          const matchesQuery = `${listing.title} ${listing.type} ${listing.seller}`.toLowerCase().includes(query);
          const matchesStatus = listingStatus === "All" ||
            (listingStatus === "Pending" && listing.status === "pending") ||
            (listingStatus === "Approved" && listing.status === "approved") ||
            (listingStatus === "Hidden" && listing.status === "hidden");
          return matchesQuery && matchesStatus;
        }).map(listing => {
          const action = listing.moderation_action || (listing.status === "approved" ? "approved" : "pending");
          const statusLabel = action === "suspended" ? "Suspended" : action === "rejected" ? "Rejected" :
            action === "changes_requested" ? "Changes requested" : listing.status;
          const sellerListings = data.listings.filter(item => item.seller_id === listing.seller_id).length;
          const sellerOrders = data.orders.filter(order => listingsById.get(String(order.listing_id))?.seller_id === listing.seller_id).length;
          const demoUrl = /^https?:\/\//i.test(listing.demo || "") ? listing.demo : "";
          const actions = listing.status === "pending"
            ? `<button class="mark-paid" type="button" data-listing-action="approve" data-listing-id="${listing.id}">Approve</button>
               <button class="view-action" type="button" data-listing-action="request_changes" data-listing-id="${listing.id}">Request changes</button>
               <button class="view-action" type="button" data-listing-action="reject" data-listing-id="${listing.id}">Reject</button>`
            : listing.status === "approved"
              ? `<button class="view-action" type="button" data-listing-action="suspend" data-listing-id="${listing.id}">Suspend</button>`
              : `<button class="view-action" type="button" data-listing-action="reinstate" data-listing-id="${listing.id}">Reinstate</button>`;
          return `<div class="admin-table-row listing-row">
            <span><strong>${esc(listing.title)}</strong><small>${esc(listing.type)} · ${esc(listing.stack)}</small>${demoUrl ? `<a class="admin-demo-link" href="${esc(demoUrl)}" target="_blank" rel="noopener noreferrer">Open demo</a>` : ""}${listing.moderation_reason ? `<small class="moderation-reason">${esc(listing.moderation_reason)}</small>` : ""}</span>
            <span>${esc(listing.seller)}<small>${sellerListings} listing${sellerListings === 1 ? "" : "s"} · ${sellerOrders} order${sellerOrders === 1 ? "" : "s"}</small></span>
            <span>${esc(pula(listing.price))}</span>
            <span class="order-status ${listing.status === "approved" ? "paid" : listing.status === "pending" ? "pending" : "refunded"}">${esc(statusLabel)}</span>
            <span class="row-action">${actions}</span>
          </div>`;
        }).join("");
      }

      function dataTable(headers, rows) {
        return `<div class="admin-data-table-wrap"><table class="admin-data-table">
          <thead><tr>${headers.map(header => `<th>${esc(header)}</th>`).join("")}</tr></thead>
          <tbody>${rows || `<tr><td colspan="${headers.length}" class="admin-empty">Nothing to show yet.</td></tr>`}</tbody>
        </table></div>`;
      }

      function listingTableMarkup() {
        return `<div class="admin-table"><div class="admin-table-head listing-row"><span>Listing / demo</span><span>Seller history</span><span>Price</span><span>Status</span><span>Review actions</span></div>${listingRows() || '<p class="admin-empty">No listings match the selected filters.</p>'}</div>`;
      }

      function orderDetails(order) {
        const amount = Number(order.listing_price || 0);
        const commission = commissionFor(amount);
        const dialog = document.createElement("dialog");
        dialog.className = "admin-order-dialog";
        dialog.innerHTML = `<form method="dialog" class="admin-order-detail">
          <button class="dialog-close" aria-label="Close">×</button>
          <h2>Order ${esc(orderReference(order))}</h2>
          <dl>
            <dt>Buyer</dt><dd>${esc(order.buyer_name || order.name)} · ${esc(order.buyer_email || "No email")}</dd>
            <dt>Listing</dt><dd>${esc(order.listing_title)}</dd>
            <dt>Package</dt><dd>${order.kind === "branded" ? "Branded" : "As it is"}</dd>
            <dt>Brand details</dt><dd>${esc(order.brand_details || order.brand_name || "Not recorded")}</dd>
            <dt>Amount</dt><dd>${esc(pula(amount))}</dd>
            <dt>Commission (${commissionRate}%)</dt><dd>${esc(pula(commission))}</dd>
            <dt>Seller share</dt><dd>${esc(pula(amount - commission))}</dd>
            <dt>Payment method</dt><dd>${esc(order.payment)}</dd>
            <dt>Payment reference</dt><dd>${esc(order.payment_reference || "Not recorded")}</dd>
            <dt>Status</dt><dd>${esc(order.status)}</dd>
            <dt>Refund reason</dt><dd>${esc(order.refund_reason || "—")}</dd>
          </dl>
          <button class="btn solid" value="close">Close details</button>
        </form>`;
        panel.append(dialog);
        dialog.addEventListener("close", () => dialog.remove(), { once: true });
        dialog.showModal();
      }

      function reportActionError(error) {
        const message = document.createElement("p");
        message.className = "err";
        message.setAttribute("role", "alert");
        message.textContent = error.message || "The admin action could not be completed.";
        panel.querySelector(".admin-content").prepend(message);
      }

      async function changeOrderStatus(order, status) {
        const reference = orderReference(order);
        const body = { status };
        if (status === "paid") {
          if (!window.confirm(`Confirm that payment for ${reference} has been received?`)) return;
          body.payment_reference = window.prompt("Enter the payment transfer/reference number:")?.trim();
          if (!body.payment_reference) {
            window.alert("Payment reference is required. The order was not marked paid.");
            return;
          }
        } else if (status === "cancelled") {
          if (!window.confirm(`Cancel unpaid order ${reference}?`)) return;
        } else if (status === "refunded") {
          body.reason = window.prompt(`Enter the reason for refunding ${reference}:`)?.trim();
          if (!body.reason) {
            window.alert("A refund reason is required. The order was not refunded.");
            return;
          }
          if (!window.confirm(`Confirm refund for ${reference}? This removes it from payout owed.`)) return;
        } else if (status === "delivered" && !window.confirm(`Mark branded order ${reference} as delivered?`)) {
          return;
        }
        const response = await fetch(`/api/admin/orders/${order.id}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not update order.");
        await refreshAdminData();
        renderAdmin();
      }

      function sectionContent() {
        if (activeView === "Overview") return overviewContent();
        if (activeView === "Orders") {
          return `<div class="admin-tabs" role="tablist" aria-label="Filter orders by status">
            ${["All", "Pending", "Paid", "Refunded", "Cancelled"].map(status => `<button type="button" role="tab" aria-selected="${activeStatus === status}" class="${activeStatus === status ? "active" : ""}" data-status="${status}">${status}</button>`).join("")}
          </div>
          <div class="admin-order-filters">
            <label>Order search<input id="orderSearch" type="search" value="${esc(search)}" placeholder="Reference, buyer or listing"></label>
            <label>From<input id="orderDateFrom" type="date" value="${esc(dateFrom)}"></label>
            <label>To<input id="orderDateTo" type="date" value="${esc(dateTo)}"></label>
          </div>${orderTableMarkup()}`;
        }
        if (activeView === "Listings") {
          return `<div class="admin-order-filters"><label>Search listings<input id="listingSearch" type="search" value="${esc(listingSearch)}" placeholder="Search title, category or seller"></label><label>Review status<select id="listingStatusFilter">${["All", "Pending", "Approved", "Hidden"].map(status => `<option ${listingStatus === status ? "selected" : ""}>${status}</option>`).join("")}</select></label></div>${listingTableMarkup()}`;
        }
        if (activeView === "Payouts") {
          const payoutOrders = data.orders.filter(order => ["paid", "approved", "completed", "pending"].includes(String(order.status).toLowerCase()));
          return dataTable(["Order", "Seller", "Listing", "Amount", "Payment", "Status"], payoutOrders.map(order => {
            const listing = listingsById.get(String(order.listing_id));
            const status = String(order.status || "pending").toLowerCase();
            return `<tr><td>${esc(orderReference(order))}</td><td>${esc(order.listing_seller || listing?.seller || "Unknown seller")}</td><td>${esc(order.listing_title || listing?.title || "Unknown item")}</td><td>${esc(pula(order.listing_price ?? listing?.price))}</td><td>${esc(order.payment || "—")}</td><td><span class="order-status ${status === "pending" ? "pending" : "paid"}">${esc(status)}</span></td></tr>`;
          }).join(""));
        }
        if (activeView === "Requests" || activeView === "Messages") {
          const requestRows = data.requests.map(request => {
            const listing = listingsById.get(String(request.listing_id));
            return `<tr><td>${esc(request.name)}</td><td>${esc(request.email)}</td><td>${esc(listing?.title || "Unknown item")}</td><td>${esc(request.brief)}</td><td>${request.budget ? esc(pula(request.budget)) : "Not specified"}</td><td>${esc(request.status || "pending")}</td></tr>`;
          }).join("");
          return dataTable(["Name", "Email", "Listing", activeView === "Messages" ? "Message" : "Request", "Budget", "Status"], requestRows);
        }
        if (activeView === "Users") {
          return dataTable(["Name", "Email", "Role", "Joined"], data.users.map(user =>
            `<tr><td>${esc(user.name)}</td><td>${esc(user.email)}</td><td>${esc(user.role)}</td><td>${esc(user.created_at)}</td></tr>`
          ).join(""));
        }
        if (activeView === "Admin log") {
          const activityRows = (data.activity || []).map(item => {
            let details = {};
            try { details = JSON.parse(item.details || "{}"); } catch { details = {}; }
            return `<tr><td>${esc(readableDate(item.created_at))}</td><td>${esc(item.admin_name)}</td><td>${esc(item.action.replace(/_/g, " "))}</td><td>${esc(item.entity_type)} #${esc(item.entity_id)}</td><td>${esc(details.reason || details.paymentReference || "—")}</td></tr>`;
          }).join("");
          return dataTable(["When", "Admin", "Action", "Record", "Details"], activityRows);
        }
        if (activeView === "Reports") return dataTable(["Report", "Listing", "Reason", "Status"], "");
        if (activeView === "Finance") {
          return dataTable(["Measure", "Amount"], `<tr><td>Sales this week</td><td>${esc(pula(data.overview?.salesThisWeek))}</td></tr>
            <tr><td>Sales this month</td><td>${esc(pula(data.overview?.salesThisMonth))}</td></tr>
            <tr><td>Commission earned to date</td><td>${esc(pula(data.overview?.commissionEarned))}</td></tr>
            <tr><td>Payouts currently owed</td><td>${esc(pula(data.overview?.payoutsOwed))}</td></tr>`);
        }
        if (activeView === "Settings") {
          return dataTable(["Setting", "Current value"], `<tr><td>Commission rate</td><td>${commissionRate}%</td></tr>
            <tr><td>Refund window</td><td>${Number(data.settings?.refundWindowDays || 7)} days</td></tr>
            <tr><td>Unpaid-order alert</td><td>${Number(data.settings?.unpaidAlertHours || 48)} hours</td></tr>`);
        }
        return "";
      }

      function renderAdmin() {
        panel.innerHTML = `
          <aside class="admin-sidebar">
            <a class="admin-brand" href="index.html">VaultBW</a>
            <nav class="admin-nav" aria-label="Admin sections">
              ${["Overview", "Orders", "Listings", "Reports", "Payouts", "Requests", "Messages", "Users", "Finance", "Settings", "Admin log"].map(item => `
                <button type="button" class="admin-nav-item ${activeView === item ? "active" : ""}" data-view="${item}">
                  <span class="nav-icon" aria-hidden="true">${item === "Overview" ? "⌂" : item === "Orders" ? "▤" : item === "Listings" ? "⌘" : item === "Payouts" ? "▱" : item === "Requests" ? "▢" : item === "Messages" ? "✉" : item === "Users" ? "♙" : item === "Admin log" ? "≡" : item === "Reports" ? "⚑" : item === "Finance" ? "P" : "⚙"}</span>
                  ${item}${item === "Listings" ? `<span class="nav-count">${data.listings.length}</span>` : ""}
                </button>`).join("")}
            </nav>
          </aside>
          <section class="admin-content">
            <header class="admin-heading">
              <h1>${esc(activeView)}</h1>
            </header>
            <div class="admin-view-body">${sectionContent()}</div>
          </section>`;

        panel.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => {
          activeView = button.dataset.view;
          renderAdmin();
        }));
        panel.querySelectorAll("[data-status]").forEach(button => button.addEventListener("click", () => {
          activeStatus = button.dataset.status;
          renderAdmin();
        }));
        const searchInput = panel.querySelector("#orderSearch");
        if (searchInput) searchInput.addEventListener("input", event => {
          search = event.target.value;
          const table = panel.querySelector(".admin-table");
          if (table) table.outerHTML = orderTableMarkup();
        });
        ["#orderDateFrom", "#orderDateTo"].forEach(selector => {
          const input = panel.querySelector(selector);
          if (input) input.addEventListener("change", () => {
            dateFrom = panel.querySelector("#orderDateFrom").value;
            dateTo = panel.querySelector("#orderDateTo").value;
            const table = panel.querySelector(".admin-table");
            if (table) table.outerHTML = orderTableMarkup();
          });
        });
        const listingSearchInput = panel.querySelector("#listingSearch");
        if (listingSearchInput) listingSearchInput.addEventListener("input", event => {
          listingSearch = event.target.value;
          const table = panel.querySelector(".admin-table");
          if (table) table.outerHTML = listingTableMarkup();
        });
        const listingStatusInput = panel.querySelector("#listingStatusFilter");
        if (listingStatusInput) listingStatusInput.addEventListener("change", event => {
          listingStatus = event.target.value;
          renderAdmin();
        });
        panel.querySelectorAll("[data-order-action]").forEach(button => button.addEventListener("click", async () => {
          const order = data.orders.find(item => item.id === Number(button.dataset.orderId));
          if (!order) return;
          if (button.dataset.orderAction === "details") {
            orderDetails(order);
            return;
          }
          try {
            await changeOrderStatus(order, button.dataset.orderAction);
          } catch (error) {
            reportActionError(error);
          }
        }));
        panel.querySelectorAll("[data-listing-action]").forEach(button => button.addEventListener("click", async () => {
          const listingId = Number(button.dataset.listingId);
          const action = button.dataset.listingAction;
          const listing = data.listings.find(item => item.id === listingId);
          if (!listing) return;
          const reason = ["request_changes", "reject", "suspend"].includes(action)
            ? window.prompt(`Enter a reason for ${action.replace("_", " ")}:`)?.trim()
            : "";
          if (["request_changes", "reject", "suspend"].includes(action) && !reason) {
            window.alert("A reason is required. The listing was not changed.");
            return;
          }
          if (!window.confirm(`${action.replace("_", " ")} listing "${listing.title}"?`)) return;
          try {
            const updateResponse = await fetch(`/api/admin/listings/${listingId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action, reason })
            });
            const result = await updateResponse.json();
            if (!updateResponse.ok) throw new Error(result.error || "Could not update listing status.");
            await refreshAdminData();
            renderAdmin();
          } catch (error) {
            reportActionError(error);
          }
        }));
      }

      renderAdmin();
    } catch (error) {
      if (error instanceof SyntaxError || error instanceof TypeError) {
        renderPreviewAdmin();
        return;
      }
      panel.innerHTML = `<p class="admin-empty">${String(error.message || "Could not load the admin dashboard.")}</p>`;
    }
  }
  loadAdmin();
}

if (page === "dashboard") {
  async function load() {
    const panel = document.querySelector("#dashboardPanel");
    try {
      const meResponse = await fetch("/api/auth/me");
      const me = await meResponse.json();
      if (!me.user) {
        document.querySelector("#dashboardTitle").textContent = "Sign in required";
        document.querySelector("#dashboardLede").textContent = "Sign in to view your dashboard.";
        panel.innerHTML = '<a class="btn solid" href="sign-in.html">Sign in</a>';
        return;
      }
      if (me.user.role === "seller") {
        window.location.replace("seller-dashboard.html");
        return;
      }
      if (me.user.role === "buyer") {
        window.location.replace("buyer-dashboard.html");
        return;
      }
      if (me.user.role === "admin") {
        window.location.replace("admin-dashboard.html");
        return;
      }
      document.querySelector("#dashboardTitle").textContent = `Welcome, ${me.user.name}`;
      document.querySelector("#dashboardLede").textContent = me.user.role === "both"
        ? "Choose the dashboard that matches what you want to manage."
        : "Manage your VaultBW account.";
      document.querySelector("#dashboardStats").innerHTML = "";
      panel.innerHTML = `
      <div class="dashboard-choices">
        <a class="card dashboard-choice" href="buyer-dashboard.html"><h2>Buyer dashboard</h2><p>Review your orders and custom requests.</p><span class="btn solid">Open buyer dashboard</span></a>
        <a class="card dashboard-choice" href="seller-dashboard.html"><h2>Seller dashboard</h2><p>Manage your listings, orders and buyer requests.</p><span class="btn solid">Open seller dashboard</span></a>
      </div>
    `;
    } catch {
      panel.innerHTML = '<p class="err">Could not load the dashboard.</p>';
    }
  }
  load();
}

if (page === "listing") {
  const esc = value => String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
  const pula = value => "P" + Number(value).toLocaleString("en-US");
  const id = new URLSearchParams(location.search).get("id");
  const detail = document.querySelector("#listingDetail");
  const buyDialog = document.querySelector("#buyDialog");
  const buyForm = document.querySelector("#buyForm");
  let currentListing;

  function showToast(message) {
    const toast = document.querySelector("#toast");
    toast.textContent = message;
    toast.classList.add("on");
    setTimeout(() => toast.classList.remove("on"), 3500);
  }

  async function load() {
    if (!id) {
      document.querySelector("#listingTitle").textContent = "Listing not found";
      document.querySelector("#listingSummary").textContent = "Choose a listing from Browse.";
      detail.innerHTML = '<a class="btn solid" href="browse.html">Browse listings</a>';
      return;
    }
    try {
      const response = await fetch("/api/listings");
      const data = await response.json();
      const listing = (data.listings || []).find(item => String(item.id) === id);
      if (!listing) throw new Error("Listing not found");
      currentListing = listing;
      document.querySelector("#listingTitle").textContent = listing.title;
      document.querySelector("#listingSummary").textContent = listing.desc;
      detail.innerHTML = `
      <p class="tag">${esc(listing.type)}</p>
      <h2>${esc(listing.title)}</h2>
      <p class="by">by ${esc(listing.seller)} · Built with ${esc(listing.stack)}</p>
      <p class="desc">${esc(listing.desc)}</p>
      <p class="price">${pula(listing.price)}</p>
      ${listing.demo ? `<a class="btn" href="${esc(listing.demo)}" target="_blank" rel="noopener noreferrer">View live demo</a>` : ""}
      <button class="btn solid" id="buyListing" type="button">Buy original</button>
    `;
    } catch {
      document.querySelector("#listingTitle").textContent = "Listing unavailable";
      document.querySelector("#listingSummary").textContent = "Please return to Browse and try again.";
    }
  }

  detail.addEventListener("click", event => {
    if (!event.target.closest("#buyListing") || !currentListing) return;
    document.querySelector("#buySummary").textContent = `${currentListing.title} · ${pula(currentListing.price)}`;
    document.querySelector("#buyError").textContent = "";
    buyDialog.showModal();
  });
  document.querySelector("#cancelBuy").addEventListener("click", () => buyDialog.close());
  buyForm.addEventListener("submit", async event => {
    event.preventDefault();
    const error = document.querySelector("#buyError");
    error.textContent = "";
    const formData = new FormData(buyForm);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: currentListing.id,
          name: String(formData.get("name") || "").trim(),
          phone: String(formData.get("phone") || "").trim(),
          pay: String(formData.get("pay") || "")
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not place your order.");
      buyDialog.close();
      buyForm.reset();
      showToast("Order submitted.");
    } catch (failure) {
      error.textContent = failure.message === "Please sign in."
        ? "Please sign in before placing an order."
        : failure.message;
    }
  });
  load();
}

if (page === "sell") {
  const form = document.querySelector("#sellForm");
  const error = document.querySelector("#sellError");
  const status = document.querySelector("#sellStatus");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    error.textContent = "";
    status.textContent = "";
    const data = Object.fromEntries(new FormData(form));
    try {
      const response = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, price: Number(data.price), description: data.desc })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not publish listing.");
      status.textContent = "Listing published.";
      form.reset();
    } catch (failure) {
      error.textContent = failure.message === "Please sign in." ? "Please sign in before publishing a listing." : failure.message;
    }
  });
}

if (page === "seller-dashboard") {
  const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
  const pula = value => "P" + Number(value).toLocaleString("en-US");
  const panel = document.querySelector("#dashboardPanel");

  function renderItems(items, kind) {
    if (!items.length) return `<p>No ${kind} yet.</p>`;
    return `<div class="grid">${items.map(item => `
    <article class="card">
      <p class="tag">${esc(item.status || "pending")}</p>
      <h3>${esc(item.title)}</h3>
      ${item.price ? `<p class="price">${pula(item.price)}</p>` : ""}
      ${item.buyer ? `<p class="by">Buyer: ${esc(item.buyer)}</p>` : ""}
      ${item.name ? `<p class="by">From: ${esc(item.name)}</p>` : ""}
      ${item.brief ? `<p class="desc">${esc(item.brief)}</p>` : ""}
      ${item.moderation_reason ? `<p class="err">Admin note: ${esc(item.moderation_reason)}</p>` : ""}
      <p class="by">${esc(item.created_at || "")}</p>
    </article>
  `).join("")}</div>`;
  }

  async function load() {
    try {
      const meResponse = await fetch("/api/auth/me");
      const me = await meResponse.json();
      if (!me.user) {
        document.querySelector("#dashboardTitle").textContent = "Sign in required";
        document.querySelector("#dashboardLede").textContent = "Sign in to manage your listings.";
        panel.innerHTML = '<a class="btn solid" href="sign-in.html">Sign in</a>';
        return;
      }
      document.querySelector("#dashboardTitle").textContent = `Hello, ${me.user.name}`;
      document.querySelector("#dashboardLede").textContent = "Manage your listings, orders and custom requests.";
      const response = await fetch("/api/seller/dashboard");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Seller access is required.");
      document.querySelector("#dashboardStats").innerHTML = `
      <article class="card"><p>Listings</p><strong>${data.listings.length}</strong></article>
      <article class="card"><p>Orders</p><strong>${data.orders.length}</strong></article>
      <article class="card"><p>Custom requests</p><strong>${data.requests.length}</strong></article>
    `;
      panel.innerHTML = `
      <div class="dashboard-section"><div class="section-heading"><h2>Your listings</h2><a class="btn solid" href="sell.html">Add listing</a></div>${renderItems(data.listings, "listings")}</div>
      <div class="dashboard-section"><h2>Orders</h2>${renderItems(data.orders, "orders")}</div>
      <div class="dashboard-section"><h2>Custom requests</h2>${renderItems(data.requests, "custom requests")}</div>
    `;
    } catch (error) {
      panel.innerHTML = `<p class="err">${esc(error.message || "Could not load your dashboard.")}</p>`;
    }
  }
  load();
}

const heroImages = [
  "food-ordering.svg",
  "gym-classes.svg",
  "rentals.svg",
  "salon-booking.svg",
  "school-website.svg",
  "stock-tracker.svg"
];
const heroImage = document.querySelector(".hero-image img");
if (heroImage) heroImage.src = heroImages[Math.floor(Math.random() * heroImages.length)];

const header = document.querySelector(".top");
const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector("#main-nav");
if (header && toggle && nav) {
  const closeMenu = () => {
    header.classList.remove("menu-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open navigation menu");
  };
  toggle.addEventListener("click", () => {
    const isOpen = toggle.getAttribute("aria-expanded") === "true";
    header.classList.toggle("menu-open", !isOpen);
    toggle.setAttribute("aria-expanded", String(!isOpen));
    toggle.setAttribute("aria-label", isOpen ? "Open navigation menu" : "Close navigation menu");
  });
  nav.addEventListener("click", event => {
    if (event.target.closest("a")) closeMenu();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMenu();
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 760) closeMenu();
  });
}
