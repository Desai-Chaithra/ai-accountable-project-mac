/* Shared behaviour for the three Accountable mockups.
   Hash routes, search, dialogs and avatar menu. No backend: everything is in memory. */
(function () {
  "use strict";

  var theme = document.body.getAttribute("data-theme") || "1";
  var T = {
    money: function (n) { return "$" + Math.round(Number(n) || 0).toLocaleString("en-US"); },
    moneyText: function (s) { return Number(String(s).replace(/[^0-9]/g, "")) || 0; },
    esc: function (s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
  };

  /* ---------------- sample data (mirrors the mockup boards) ---------------- */
  var orgs = [
    { id: 1, name: "Northwind Retail", industry: "Retail", contacts: 4, deals: 5, website: "northwind.example" },
    { id: 2, name: "Helix Manufacturing", industry: "Manufacturing", contacts: 3, deals: 4, website: "helix.example" },
    { id: 3, name: "Blue Harbor Finance", industry: "Finance", contacts: 3, deals: 3, website: "blueharbor.example" },
    { id: 4, name: "Calder Health", industry: "Healthcare", contacts: 3, deals: 4, website: "calder.example" },
    { id: 5, name: "Solstice Technology", industry: "Technology", contacts: 4, deals: 5, website: "solstice.example" },
    { id: 6, name: "Vantage Logistics", industry: "Logistics", contacts: 3, deals: 3, website: "vantage.example" },
    { id: 7, name: "Meridian Legal", industry: "Professional services", contacts: 2, deals: 1, website: "meridian.example" },
    { id: 8, name: "Cedar & Co", industry: "Retail", contacts: 2, deals: 1, website: "cedar.example" }
  ];

  var contacts = [
    { id: 1, name: "Priya Nair", title: "VP Operations", org: "Northwind Retail", status: "customer", email: "priya@northwind.example", phone: "(415) 555-0134" },
    { id: 2, name: "Tom Becker", title: "Plant Director", org: "Helix Manufacturing", status: "qualified", email: "tom.becker@helix.example", phone: "(312) 555-0177" },
    { id: 3, name: "Ana Ruiz", title: "CFO", org: "Blue Harbor Finance", status: "customer", email: "ana.ruiz@blueharbor.example", phone: "(646) 555-0119" },
    { id: 4, name: "Dr. Lena Ortiz", title: "Chief Medical Officer", org: "Calder Health", status: "qualified", email: "lena.ortiz@calder.example", phone: "(617) 555-0142" },
    { id: 5, name: "Grace Kim", title: "Head of Digital", org: "Solstice Technology", status: "customer", email: "grace.kim@solstice.example", phone: "(206) 555-0168" },
    { id: 6, name: "Marcus Bell", title: "Security Lead", org: "Vantage Logistics", status: "qualified", email: "marcus.bell@vantage.example", phone: "(469) 555-0121" },
    { id: 7, name: "Evan Ross", title: "Procurement Manager", org: "Meridian Legal", status: "lead", email: "evan.ross@meridian.example", phone: "(212) 555-0188" },
    { id: 8, name: "Sofia Marin", title: "Store Director", org: "Cedar & Co", status: "lead", email: "sofia.marin@cedar.example", phone: "(503) 555-0155" },
    { id: 9, name: "Noah Patel", title: "CTO", org: "Northwind Retail", status: "qualified", email: "noah.patel@northwind.example", phone: "(415) 555-0190" },
    { id: 10, name: "Hannah Weiss", title: "Finance Director", org: "Helix Manufacturing", status: "lead", email: "hannah.weiss@helix.example", phone: "(312) 555-0102" }
  ];

  var deals = [
    { id: 1, name: "Website rebuild", org: "Northwind Retail", contact: "Priya Nair", stage: "new", value: 48000, probability: 10, close: "2027-01-16" },
    { id: 2, name: "Data warehouse pilot", org: "Helix Manufacturing", contact: "Tom Becker", stage: "new", value: 72000, probability: 10, close: "2027-01-22" },
    { id: 3, name: "Support retainer", org: "Blue Harbor Finance", contact: "Ana Ruiz", stage: "new", value: 24000, probability: 10, close: "2027-02-03" },
    { id: 4, name: "ERP discovery", org: "Calder Health", contact: "Dr. Lena Ortiz", stage: "qualified", value: 65000, probability: 25, close: "2027-02-06" },
    { id: 5, name: "Mobile app phase 2", org: "Northwind Retail", contact: "Priya Nair", stage: "qualified", value: 54000, probability: 25, close: "2027-01-29" },
    { id: 6, name: "Security review", org: "Vantage Logistics", contact: "Marcus Bell", stage: "qualified", value: 18500, probability: 25, close: "2026-12-08" },
    { id: 7, name: "Commerce replatform", org: "Solstice Technology", contact: "Grace Kim", stage: "proposal", value: 96000, probability: 50, close: "2027-02-20" },
    { id: 8, name: "Analytics rollout", org: "Blue Harbor Finance", contact: "Ana Ruiz", stage: "proposal", value: 42000, probability: 50, close: "2027-01-30" },
    { id: 9, name: "Field service app", org: "Helix Manufacturing", contact: "Tom Becker", stage: "proposal", value: 38000, probability: 50, close: "2026-12-19" },
    { id: 10, name: "Enterprise licence", org: "Vantage Logistics", contact: "Marcus Bell", stage: "negotiation", value: 120000, probability: 75, close: "2027-01-12" },
    { id: 11, name: "Managed services", org: "Calder Health", contact: "Dr. Lena Ortiz", stage: "negotiation", value: 84000, probability: 75, close: "2026-12-22" },
    { id: 12, name: "Partner portal", org: "Solstice Technology", contact: "Grace Kim", stage: "negotiation", value: 58000, probability: 75, close: "2026-12-05" },
    { id: 13, name: "CRM rollout", org: "Northwind Retail", contact: "Priya Nair", stage: "won", value: 100000, probability: 100, close: "2026-12-02" },
    { id: 14, name: "Cloud migration", org: "Solstice Technology", contact: "Grace Kim", stage: "won", value: 88000, probability: 100, close: "2026-11-18" },
    { id: 15, name: "Payroll integration", org: "Blue Harbor Finance", contact: "Ana Ruiz", stage: "lost", value: 36000, probability: 0, close: "2026-11-07" }
  ];

  var stageNames = { new: "New", qualified: "Qualified", proposal: "Proposal", negotiation: "Negotiation", won: "Won", lost: "Lost" };
  var stageProb = { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 };
  var recent = [
    { kind: "win", text: "Moved from Negotiation to Won", sub: "Northwind Retail · CRM rollout", when: "Dec 9" },
    { kind: "call", text: "Call with Priya Nair about rollout dates", sub: "Northwind Retail", when: "Dec 9" },
    { kind: "email", text: "Sent revised proposal", sub: "Solstice Technology · Commerce replatform", when: "Dec 8" },
    { kind: "move", text: "Moved from Proposal to Negotiation", sub: "Vantage Logistics · Enterprise licence", when: "Dec 8" },
    { kind: "note", text: "Budget approved for Q1", sub: "Calder Health · ERP discovery", when: "Dec 7" },
    { kind: "move", text: "Moved from Qualified to Proposal", sub: "Blue Harbor Finance · Analytics rollout", when: "Dec 5" },
    { kind: "call", text: "Security questions answered", sub: "Vantage Logistics", when: "Dec 4" },
    { kind: "email", text: "Contract redlines returned", sub: "Solstice Technology", when: "Dec 3" },
    { kind: "note", text: "Intro call, exploring options", sub: "Helix Manufacturing", when: "Dec 2" },
    { kind: "move", text: "Moved from New to Qualified", sub: "Northwind Retail · Mobile app phase 2", when: "Dec 1" }
  ];

  var state = { q: "", route: "dashboard", sort: {} };
  var icon = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    organizations: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M16 9h2a2 2 0 0 1 2 2v10"/><path d="M2 21h20"/><path d="M8 7h4M8 11h4M8 15h4"/>',
    contacts: '<circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>',
    deals: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M3 12h18"/>',
    pipeline: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>'
  };

  /* ---------------- routing ---------------- */
  var routes = ["dashboard", "organizations", "contacts", "deals", "pipeline"];
  function currentRoute() {
    var h = (location.hash || "").replace(/^#\/?/, "").replace(/\/$/, "");
    return routes.indexOf(h) >= 0 ? h : "dashboard";
  }
  function go(route) {
    if (currentRoute() !== route) { location.hash = "#/" + route; }
    else { show(route); }
  }
  function show(route) {
    state.route = route;
    state.q = "";
    var input = document.querySelector("[data-search]");
    if (input) input.value = "";
    document.querySelectorAll("[data-view]").forEach(function (v) {
      v.hidden = v.getAttribute("data-view") !== route;
    });
    document.querySelectorAll("[data-route]").forEach(function (a) {
      var on = a.getAttribute("data-route") === route;
      a.classList.toggle("on", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    document.title = "Accountable · " + route.charAt(0).toUpperCase() + route.slice(1);
    if (["organizations", "contacts", "deals"].indexOf(route) >= 0) renderTable(route);
    if (route === "pipeline") filterCards("");
    if (route === "dashboard") filterDashboard("");
    closeMenu();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", function () { show(currentRoute()); });

  /* ---------------- tables ---------------- */
  var tableDefs = {
    organizations: {
      columns: [
        { key: "name", label: "Name" },
        { key: "industry", label: "Industry" },
        { key: "contacts", label: "Contacts", right: true },
        { key: "deals", label: "Deals", right: true },
        { key: "website", label: "Website" }
      ],
      rows: function () {
        return orgs.map(function (o) {
          return { id: o.id, cells: [
            '<div class="p-name">' + T.esc(o.name) + '</div>',
            T.esc(o.industry),
            '<span class="p-mono">' + o.contacts + '</span>',
            '<span class="p-mono">' + o.deals + '</span>',
            '<span class="p-link">' + T.esc(o.website) + '</span>'
          ] };
        });
      },
      search: function (o) { return o.name + " " + o.industry + " " + o.website; }
    },
    contacts: {
      columns: [
        { key: "name", label: "Name" },
        { key: "organization", label: "Organization" },
        { key: "status", label: "Status" },
        { key: "email", label: "Email" }
      ],
      rows: function () {
        return contacts.map(function (c) {
          return { id: c.id, cells: [
            '<div class="p-name">' + T.esc(c.name) + '</div><div class="p-under">' + T.esc(c.title) + '</div>',
            T.esc(c.org || "No organization"),
            '<span class="p-chip ' + c.status + '">' + c.status.charAt(0).toUpperCase() + c.status.slice(1) + '</span>',
            '<span class="p-link">' + T.esc(c.email) + '</span>'
          ] };
        });
      },
      search: function (c) { return c.name + " " + c.title + " " + c.org + " " + c.email; }
    },
    deals: {
      columns: [
        { key: "name", label: "Deal" },
        { key: "org", label: "Organization" },
        { key: "stage", label: "Stage" },
        { key: "value", label: "Value", right: true },
        { key: "probability", label: "Probability", right: true },
        { key: "close", label: "Close date", right: true }
      ],
      rows: function () {
        return deals.map(function (d) {
          var late = d.stage !== "won" && d.stage !== "lost" && d.close < "2026-12-10";
          return { id: d.id, cells: [
            '<div class="p-name">' + T.esc(d.name) + '</div><div class="p-under">' + T.esc(d.contact) + '</div>',
            T.esc(d.org || "No organization"),
            '<span class="p-chip">' + '<span class="p-stage p-st--' + d.stage + '">' + stageNames[d.stage] + '</span></span>',
            '<span class="p-mono p-right" style="display:block">' + T.money(d.value) + '</span>',
            '<span class="p-mono">' + d.probability + '%</span>',
            '<span class="p-mono">' + T.esc(shortDay(d.close)) + (late ? '<span class="p-late">LATE</span>' : '') + '</span>'
          ] };
        });
      },
      search: function (d) { return d.name + " " + d.org + " " + d.contact + " " + stageNames[d.stage]; }
    }
  };

  function shortDay(iso) {
    if (!iso) return "";
    var m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var parts = String(iso).split("-");
    return m[Number(parts[1]) - 1] + " " + Number(parts[2]);
  }

  function filtered(kind) {
    var def = tableDefs[kind];
    var q = state.q.trim().toLowerCase();
    var rows = def.rows().filter(function (r) {
      return !q || def.search(dealsOrOrg(r.id, kind)).toLowerCase().indexOf(q) >= 0;
    });
    var s = state.sort[kind];
    if (s) {
      var idx = def.columns.findIndex(function (c) { return c.key === s.key; });
      rows.sort(function (a, b) {
        var av = cellText(a.cells[idx]), bv = cellText(b.cells[idx]);
        var an = Number(String(av).replace(/[^0-9.-]/g, "")), bn = Number(String(bv).replace(/[^0-9.-]/g, ""));
        var cmp = (!isNaN(an) && !isNaN(bn) && av !== "" && bv !== "") ? an - bn : av.localeCompare(bv);
        return cmp * s.dir;
      });
    }
    return rows;
  }
  function dealsOrOrg(id, kind) {
    var list = kind === "organizations" ? orgs : kind === "contacts" ? contacts : deals;
    return list.filter(function (x) { return x.id === id; })[0] || {};
  }
  function cellText(html) { return String(html).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(); }

  function renderTable(kind) {
    var host = document.querySelector('[data-table="' + kind + '"]');
    if (!host) return;
    var def = tableDefs[kind];
    var rows = filtered(kind);
    var s = state.sort[kind];
    var head = "<tr>" + def.columns.map(function (c) {
      var active = s && s.key === c.key;
      return '<th data-sort="' + c.key + '" class="' + (active ? "sorted" : "") + (c.right ? " p-right" : "") + '">' +
        c.label + '<span class="arrow">' + (active ? (s.dir > 0 ? "↑" : "↓") : "↕") + "</span></th>";
    }).join("") + "</tr>";
    var body = rows.length ? rows.map(function (r) {
      return "<tr>" + r.cells.map(function (cell, i) {
        return "<td" + (def.columns[i].right ? ' class="p-right"' : "") + ">" + cell + "</td>";
      }).join("") + "</tr>";
    }).join("") : '<tr><td colspan="' + def.columns.length + '"><div class="p-empty"><b>No matches</b>Try a different name or organization.</div></td></tr>';

    host.innerHTML = '<table class="p-table"><thead>' + head + "</thead><tbody>" + body + "</tbody></table>";
    var meta = document.querySelector('[data-count="' + kind + '"]');
    if (meta) meta.innerHTML = "<b>" + rows.length + "</b> " + (rows.length === 1 ? "record" : "records") + (state.q ? ' matching "' + T.esc(state.q) + '"' : "");
    host.querySelectorAll("th[data-sort]").forEach(function (th) {
      th.addEventListener("click", function () {
        var key = th.getAttribute("data-sort");
        var cur = state.sort[kind];
        state.sort[kind] = { key: key, dir: cur && cur.key === key ? -cur.dir : 1 };
        renderTable(kind);
      });
    });
  }

  /* ---------------- search ---------------- */
  var searchInput = document.querySelector("[data-search]");
  if (searchInput) {
    searchInput.addEventListener("input", function () {
      state.q = searchInput.value;
      if (["organizations", "contacts", "deals"].indexOf(state.route) >= 0) renderTable(state.route);
      else if (state.route === "pipeline") filterCards(state.q);
      else filterDashboard(state.q);
    });
    searchInput.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { searchInput.value = ""; state.q = ""; show(state.route); }
    });
  }
  function filterCards(q) {
    q = (q || "").trim().toLowerCase();
    document.querySelectorAll("[data-view='pipeline'] .card").forEach(function (card) {
      card.style.display = !q || card.textContent.toLowerCase().indexOf(q) >= 0 ? "" : "none";
    });
  }
  function filterDashboard(q) {
    q = (q || "").trim().toLowerCase();
    document.querySelectorAll("[data-recent] > *").forEach(function (item) {
      item.style.display = !q || item.textContent.toLowerCase().indexOf(q) >= 0 ? "" : "none";
    });
  }

  /* ---------------- avatar menu ---------------- */
  var menu = document.createElement("div");
  menu.className = "p-menu";
  menu.innerHTML = '<div class="who"><b>Sam Kaur</b><span>sam@accountable.example</span></div><hr>' +
    '<button data-menu-item="settings">Settings</button><button data-menu-item="signout">Sign out</button>';
  document.body.appendChild(menu);

  function closeMenu() { menu.classList.remove("open"); }
  document.querySelectorAll("[data-avatar]").forEach(function (btn) {
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (menu.classList.contains("open")) { closeMenu(); return; }
      var r = btn.getBoundingClientRect();
      menu.style.top = r.bottom + 10 + "px";
      menu.style.left = Math.max(12, r.right - 210) + "px";
      menu.classList.add("open");
    });
  });
  menu.addEventListener("click", function (e) {
    var b = e.target.closest("[data-menu-item]");
    if (!b) return;
    closeMenu();
    toast(b.getAttribute("data-menu-item") === "settings" ? "Settings are not part of this mockup." : "Sign-in arrives in a later version.");
  });
  document.addEventListener("click", function () { closeMenu(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });

  /* ---------------- toast ---------------- */
  var toastEl = document.createElement("div");
  toastEl.className = "p-toast";
  toastEl.innerHTML = "<i></i><span></span>";
  document.body.appendChild(toastEl);
  var toastTimer;
  function toast(msg) {
    toastEl.querySelector("span").textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2800);
  }

  /* ---------------- dialogs ---------------- */
  var overlay = document.createElement("div");
  overlay.className = "p-overlay";
  overlay.hidden = true;
  overlay.innerHTML =
    '<div class="p-modal" role="dialog" aria-modal="true" aria-labelledby="pModalTitle">' +
      '<div class="p-modal-head"><div><h3 id="pModalTitle"></h3><p id="pModalSub"></p></div><button class="p-close" type="button" aria-label="Close">×</button></div>' +
      '<form class="p-form" id="pForm" novalidate></form>' +
      '<div class="p-modal-foot"><button type="button" class="p-btn" data-close>Cancel</button><button type="submit" form="pForm" class="p-btn primary" id="pSave">Save</button></div>' +
    "</div>";
  document.body.appendChild(overlay);
  var modalTitle = overlay.querySelector("#pModalTitle");
  var modalSub = overlay.querySelector("#pModalSub");
  var form = overlay.querySelector("#pForm");
  var saveBtn = overlay.querySelector("#pSave");

  function closeModal() { overlay.hidden = true; document.body.style.overflow = ""; }
  overlay.querySelector(".p-close").addEventListener("click", closeModal);
  overlay.querySelector("[data-close]").addEventListener("click", closeModal);
  overlay.addEventListener("mousedown", function (e) { if (e.target === overlay) closeModal(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !overlay.hidden) closeModal(); });

  function opts(list, valueKey, labelKey, selected) {
    return list.map(function (x) {
      return '<option value="' + T.esc(x[valueKey]) + '"' + (String(x[valueKey]) === String(selected) ? " selected" : "") + ">" + T.esc(x[labelKey]) + "</option>";
    }).join("");
  }

  var forms = {
    deal: {
      title: "New deal", sub: "Added to the stage you choose.",
      html:
        '<div class="p-field span2"><label for="d-name">Deal name</label><input id="d-name" name="name" required maxlength="200" placeholder="e.g. Analytics rollout"></div>' +
        '<div class="p-field"><label for="d-contact">Main contact</label><select id="d-contact" name="contact" required>' + opts(contacts, "name", "name") + "</select></div>" +
        '<div class="p-field"><label for="d-org">Organization</label><select id="d-org" name="org"><option value="">No organization</option>' + opts(orgs, "name", "name") + "</select></div>" +
        '<div class="p-field"><label for="d-stage">Stage</label><select id="d-stage" name="stage">' + opts(Object.keys(stageNames).map(function (k) { return { v: k, l: stageNames[k] }; }), "v", "l", "new") + "</select></div>" +
        '<div class="p-field"><label for="d-value">Value (USD)</label><input id="d-value" name="value" type="number" min="0" step="500" required placeholder="48000"></div>' +
        '<div class="p-field"><label for="d-prob">Probability (%)</label><input id="d-prob" name="probability" type="number" min="0" max="100" value="10" required></div>' +
        '<div class="p-field"><label for="d-close">Close date</label><input id="d-close" name="close" type="date" value="2027-01-16" required></div>',
      init: function () {
        var contactSel = form.querySelector('[name="contact"]');
        var orgSel = form.querySelector('[name="org"]');
        var stageSel = form.querySelector('[name="stage"]');
        var prob = form.querySelector('[name="probability"]');
        contactSel.addEventListener("change", function () {
          var c = contacts.filter(function (x) { return x.name === contactSel.value; })[0];
          if (c) orgSel.value = c.org;
        });
        stageSel.addEventListener("change", function () { prob.value = stageProb[stageSel.value]; });
        var c = contacts[0]; if (c) orgSel.value = c.org;
      },
      save: function (data) {
        var stage = data.stage;
        var value = Math.max(0, Number(data.value) || 0);
        var d = {
          id: Date.now(), name: data.name.trim(), org: data.org || "", contact: data.contact,
          stage: stage, value: value, probability: Math.min(100, Math.max(0, Number(data.probability) || 0)),
          close: data.close || "2027-01-16"
        };
        deals.push(d);
        renderTable("deals");
        addDealCard(d);
        bumpTotals(d);
        toast("Deal added to " + stageNames[d.stage] + ".");
      }
    },
    activity: {
      title: "Log activity", sub: "A note, call or email on one record.",
      html:
        '<div class="p-field"><label for="a-type">Type</label><select id="a-type" name="type"><option value="note">Note</option><option value="call">Call</option><option value="email">Email</option></select></div>' +
        '<div class="p-field"><label for="a-date">Date</label><input id="a-date" name="date" type="date" value="2026-12-10" required></div>' +
        '<div class="p-field span2"><label for="a-record">Related to</label><select id="a-record" name="record">' +
          '<optgroup label="Contacts">' + opts(contacts, "name", "name") + "</optgroup>" +
          '<optgroup label="Deals">' + opts(deals.map(function (d) { return { n: d.name + " · " + (d.org || "No organization") }; }), "n", "n") + "</optgroup>" +
        "</select></div>" +
        '<div class="p-field span2"><label for="a-desc">Description</label><textarea id="a-desc" name="description" required maxlength="2000" placeholder="What happened?"></textarea></div>' +
        '<div class="p-field"><label for="a-follow">Follow-up date</label><input id="a-follow" name="follow" type="date"></div>' +
        '<div class="p-field"><label for="a-done">Follow-up done</label><select id="a-done" name="done"><option value="0">Not yet</option><option value="1">Done</option></select></div>',
      save: function (data) {
        var type = data.type;
        var item = { kind: type, text: data.description.trim(), sub: data.record, when: shortDay(data.date) };
        recent.unshift(item); recent = recent.slice(0, 10);
        addActivity(item);
        toast("Activity logged.");
      }
    },
    organization: {
      title: "New organization", sub: "A company we do business with.",
      html:
        '<div class="p-field span2"><label for="o-name">Name</label><input id="o-name" name="name" required maxlength="200" placeholder="e.g. Northwind Retail"></div>' +
        '<div class="p-field"><label for="o-industry">Industry</label><input id="o-industry" name="industry" maxlength="100" placeholder="e.g. Retail"></div>' +
        '<div class="p-field"><label for="o-site">Website</label><input id="o-site" name="website" maxlength="300" placeholder="e.g. northwind.example"></div>' +
        '<div class="p-field span2"><label for="o-notes">Notes</label><textarea id="o-notes" name="notes" maxlength="5000" placeholder="Anything worth remembering"></textarea></div>',
      save: function (data) {
        orgs.push({ id: Date.now(), name: data.name.trim(), industry: data.industry.trim() || "—", contacts: 0, deals: 0, website: data.website.trim() || "—" });
        renderTable("organizations");
        toast("Organization added.");
      }
    },
    contact: {
      title: "New contact", sub: "A lead, qualified contact or customer.",
      html:
        '<div class="p-field"><label for="c-name">Name</label><input id="c-name" name="name" required maxlength="200" placeholder="Full name"></div>' +
        '<div class="p-field"><label for="c-title">Job title</label><input id="c-title" name="title" maxlength="100"></div>' +
        '<div class="p-field"><label for="c-email">Email</label><input id="c-email" name="email" type="email" placeholder="name@company.example"></div>' +
        '<div class="p-field"><label for="c-phone">Phone</label><input id="c-phone" name="phone"></div>' +
        '<div class="p-field"><label for="c-org">Organization</label><select id="c-org" name="org" required>' + opts(orgs, "name", "name") + "</select></div>" +
        '<div class="p-field"><label for="c-status">Status</label><select id="c-status" name="status"><option value="lead">Lead</option><option value="qualified">Qualified</option><option value="customer">Customer</option></select></div>',
      save: function (data) {
        contacts.push({ id: Date.now(), name: data.name.trim(), title: data.title.trim() || "—", org: data.org, status: data.status, email: data.email.trim() || "—", phone: data.phone.trim() || "—" });
        renderTable("contacts");
        toast("Contact added.");
      }
    }
  };

  var currentType = null;
  function openModal(type) {
    currentType = type;
    var def = forms[type];
    modalTitle.textContent = def.title;
    modalSub.textContent = def.sub;
    form.innerHTML = def.html;
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    if (def.init) def.init();
    setTimeout(function () {
      var first = form.querySelector("input,select,textarea");
      if (first) first.focus();
    }, 30);
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var def = forms[currentType];
    var data = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (el.name) data[el.name] = el.value;
    });
    if (form.querySelector(":invalid")) {
      form.querySelector(":invalid").focus();
      toast("Please fill in the required fields.");
      return;
    }
    def.save(data);
    closeModal();
  });

  /* buttons anywhere */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-action]");
    if (!b) return;
    e.preventDefault();
    var action = b.getAttribute("data-action");
    if (forms[action]) openModal(action);
  });

  /* ---------------- pipeline additions ---------------- */
  function pct(v) { return Math.round(Number(v) || 0) + "%"; }
  function cardHTML(d) {
    if (theme === "1") {
      return '<div class="card" data-deal="' + d.id + '"><div class="top"><div class="name">' + T.esc(d.name) + '</div><div class="prob">' + pct(d.probability) + '</div></div>' +
        '<div class="org">' + T.esc(d.org || "No organization") + '</div><div class="contact">' + T.esc(d.contact) + '</div>' +
        '<div class="foot"><span class="money">' + T.money(d.value) + '</span><span class="date">' + shortDay(d.close) + '</span></div></div>';
    }
    if (theme === "2") {
      return '<div class="card" data-deal="' + d.id + '"><div class="nm">' + T.esc(d.name) + '</div><div class="meta">' + T.esc(d.org || "No organization") + '</div>' +
        '<div class="person">' + T.esc(d.contact) + " · " + pct(d.probability) + '</div><div class="row"><span class="money">' + T.money(d.value) + '</span><span class="due">' + shortDay(d.close) + '</span></div></div>';
    }
    return '<div class="card" data-deal="' + d.id + '"><div class="top"><div class="nm">' + T.esc(d.name) + '</div><div class="p">' + pct(d.probability) + '</div></div>' +
      '<div class="org">' + T.esc(d.org || "No organization") + '</div><div class="who">' + T.esc(d.contact) + '</div>' +
      '<div class="bot"><span class="m">' + T.money(d.value) + '</span><span class="d">' + shortDay(d.close) + '</span></div></div>';
  }

  function addDealCard(d) {
    var col = document.querySelector('[data-view="pipeline"] .col[data-stage="' + d.stage + '"]');
    if (!col) return;
    var anchor = col.querySelector(".add-card, .add");
    if (anchor) anchor.insertAdjacentHTML("afterend", cardHTML(d));
    else col.insertAdjacentHTML("beforeend", cardHTML(d));
  }

  function addActivity(item) {
    var host = document.querySelector("[data-recent]");
    if (!host) return;
    var el;
    if (theme === "1") {
      var ico = item.kind === "note" ? "✎" : item.kind === "call" ? "☎" : item.kind === "email" ? "✉" : "→";
      el = '<div class="act"><div class="ico">' + ico + '</div><div class="txt">' + T.esc(item.text) + "<span>" + T.esc(item.sub) + '</span></div><div class="when">' + T.esc(item.when) + "</div></div>";
    } else if (theme === "2") {
      el = '<div class="item"><div class="txt">' + T.esc(item.text) + "<span>" + T.esc(item.sub) + '</span></div><div class="when">' + T.esc(item.when) + "</div></div>";
    } else {
      var ic = item.kind === "note" ? "✎" : item.kind === "call" ? "☎" : item.kind === "email" ? "✉" : "→";
      el = '<div class="act"><div class="dot">' + ic + '</div><div class="tx">' + T.esc(item.text) + "<span>" + T.esc(item.sub) + '</span></div><div class="dt">' + T.esc(item.when) + "</div></div>";
    }
    host.insertAdjacentHTML("afterbegin", el);
    while (host.children.length > 10) host.removeChild(host.lastElementChild);
  }

  function bumpTotals(d) {
    var isOpen = d.stage !== "won" && d.stage !== "lost";
    var col = document.querySelector('[data-view="pipeline"] .col[data-stage="' + d.stage + '"]');
    var map = {
      "1": { c: ".col-title .n", v: ".col-money .v", e: ".col-money .e" },
      "2": { c: ".col-title .n", v: ".col-val b", e: ".col-val span" },
      "3": { c: ".col-head .ct", v: ".col-total b", e: ".col-total span" }
    }[theme];
    if (col) {
      var c = col.querySelector(map.c);
      if (c) c.textContent = String((parseInt(c.textContent, 10) || 0) + 1);
      var v = col.querySelector(map.v);
      if (v) v.textContent = T.money(T.moneyText(v.textContent) + d.value);
      if (isOpen) {
        var e = col.querySelector(map.e);
        if (e) {
          var extra = Math.round(d.value * d.probability / 100);
          if (theme === "1") e.textContent = T.money(T.moneyText(e.textContent) + extra);
          else e.textContent = T.money(T.moneyText(e.textContent) + extra) + " exp";
        }
      }
    }
    var totalSel = theme === "1" ? ".board-totals .bt .v" : theme === "2" ? ".chips .pill b" : ".totals .t .v";
    var t = document.querySelectorAll("[data-view='pipeline'] " + totalSel);
    if (t.length >= 2 && isOpen) {
      t[0].textContent = T.money(T.moneyText(t[0].textContent) + d.value);
      t[1].textContent = T.money(T.moneyText(t[1].textContent) + Math.round(d.value * d.probability / 100));
    }
    if (t.length >= 3 && isOpen) t[2].textContent = String((parseInt(t[2].textContent, 10) || 0) + 1);
  }

  /* ---------------- nav + initial view ---------------- */
  document.querySelectorAll("[data-route]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      go(a.getAttribute("data-route"));
    });
  });

  // The brand mark goes home.
  document.querySelectorAll("[data-home]").forEach(function (el) {
    el.addEventListener("click", function (e) { e.preventDefault(); go("dashboard"); });
  });

  // Prevent "#" placeholders from jumping the page.
  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[href="#"]');
    if (a) e.preventDefault();
  });

  show(currentRoute());
})();
