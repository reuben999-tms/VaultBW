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
  const showPw = document.querySelector("#showPw");
  const error = document.querySelector("#err");
  const status = document.querySelector("#status");
  let mode = "in";
  let dashboardPath = "buyer-dashboard.html";

  function dashboardForRole(role) {
    if (role === "admin" || role === "both") return "dashboard.html";
    if (role === "seller") return "seller-dashboard.html";
    return "buyer-dashboard.html";
  }

  const setMode = nextMode => {
    mode = nextMode;
    const creating = mode === "up";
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
      document.querySelector("#dashboardTitle").textContent = `Welcome, ${me.user.name}`;
      document.querySelector("#dashboardLede").textContent = me.user.role === "both"
        ? "Choose the dashboard that matches what you want to manage."
        : "Manage your VaultBW account.";
      if (me.user.role === "admin") {
        const response = await fetch("/api/admin/dashboard");
        const data = await response.json();
        document.querySelector("#dashboardStats").innerHTML = `<article class="card"><p>Users</p><strong>${data.users.length}</strong></article><article class="card"><p>Listings</p><strong>${data.listings.length}</strong></article><article class="card"><p>Orders</p><strong>${data.orders.length}</strong></article>`;
        panel.innerHTML = '<p>You are viewing the admin dashboard.</p>';
        return;
      }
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
