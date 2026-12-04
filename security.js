App.renderSecurityManagement = function() {
  if (!this.isAdministrator()) { this.navigate("dashboard"); return; }
  const active = employees.filter(u => u.registeredAccount && u.accountStatus !== "Disabled").length;
  const disabled = employees.filter(u => u.registeredAccount && u.accountStatus === "Disabled").length;
  const admins = employees.filter(u => u.registeredAccount && u.role === "Administrator").length;
  const failed = this.auditLogs.filter(l => l.action === "Failed login").length;
  const root = document.getElementById("pageRoot");
  root.innerHTML = this.heading("ADMINISTRATOR ONLY", "Security Management", "Manage user access, review system activity, and monitor account security.") + `
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-top">Active accounts <span class="stat-icon">✓</span></div><div class="stat-number">${active}</div><div class="stat-note">Accounts allowed to sign in</div></div>
      <div class="stat-card"><div class="stat-top">Disabled accounts <span class="stat-icon">⊘</span></div><div class="stat-number">${disabled}</div><div class="stat-note">Access currently restricted</div></div>
      <div class="stat-card"><div class="stat-top">Administrators <span class="stat-icon">♙</span></div><div class="stat-number">${admins}</div><div class="stat-note">Privileged accounts</div></div>
      <div class="stat-card"><div class="stat-top">Failed sign-ins <span class="stat-icon">!</span></div><div class="stat-number">${failed}</div><div class="stat-note">Recorded in activity logs</div></div>
    </div>
    <div class="security-module-grid">
      <button class="security-module-card" data-security-page="userManagement"><span>♙</span><strong>User Management</strong><small>Review accounts, update roles, and enable or disable access.</small><b>Manage users →</b></button>
      <button class="security-module-card" data-security-page="activityLogs"><span>≡</span><strong>Activity Logs</strong><small>Review recorded sign-ins, registrations, and administrator actions.</small><b>View activity →</b></button>
      <button class="security-module-card" data-security-page="securityCenter"><span>◈</span><strong>Security Center</strong><small>Review account protection indicators and security reminders.</small><b>Open security center →</b></button>
    </div>
    <section class="panel"><div class="panel-header"><div><h2>Recent security activity</h2><p>Latest recorded events</p></div><button class="link-button" id="securityViewLogs">View all logs →</button></div>
      ${this.auditLogs.slice(0,5).map(l=>`<div class="activity-row"><div class="stat-icon">•</div><div style="flex:1"><strong>${this.escape(l.action)}</strong><small>${this.escape(l.userName)} · ${this.escape(l.details)}</small></div><span class="meta">${this.escape(l.date)}</span></div>`).join("") || '<div class="empty-state">No activity has been recorded yet.</div>'}
    </section>`;
  root.querySelectorAll("[data-security-page]").forEach(b => b.addEventListener("click", () => this.navigate(b.dataset.securityPage)));
  document.getElementById("securityViewLogs").addEventListener("click", () => this.navigate("activityLogs"));
};

App.renderUserManagement = function() {
  if (!this.isAdministrator()) { this.navigate("dashboard"); return; }
  const root = document.getElementById("pageRoot");
  root.innerHTML = this.heading("ACCESS CONTROL", "User Management", "Review employee accounts and control their system access.") + `
    <div class="panel">
      <div class="toolbar"><div class="search-box"><input id="securityUserSearch" placeholder="Search by name, ID, email, or department"></div>
      <select id="securityStatusFilter" class="select-control"><option value="">All statuses</option><option>Active</option><option>Disabled</option></select></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>User</th><th>Department</th><th>Role</th><th>Status</th><th>Access controls</th></tr></thead><tbody id="securityUserRows"></tbody></table></div>
      <p class="meta">Changes are recorded in Activity Logs. Do not disable your own administrator account.</p>
    </div>`;
  const draw = () => {
    const q = document.getElementById("securityUserSearch").value.toLowerCase().trim();
    const status = document.getElementById("securityStatusFilter").value;
    const users = employees.filter(u => u.registeredAccount && (!status || (u.accountStatus || "Active") === status) &&
      [u.name,u.id,u.email,u.department].some(v => String(v || "").toLowerCase().includes(q)));
    document.getElementById("securityUserRows").innerHTML = users.map(u => `<tr>
      <td><div class="person-cell"><div class="avatar">${this.initials(u.name)}</div><div><strong>${this.escape(u.name)}</strong><small>${this.escape(u.id)} · ${this.escape(u.email)}</small></div></div></td>
      <td>${this.escape(u.department)}</td>
      <td><select class="select-control security-role" data-user-id="${this.escape(u.id)}" ${u.id === this.currentUser.id ? "disabled" : ""}>
        <option value="Employee" ${u.role === "Employee" ? "selected" : ""}>Employee</option>
        <option value="Administrator" ${u.role === "Administrator" ? "selected" : ""}>Administrator</option></select></td>
      <td><span class="tag ${u.accountStatus === "Disabled" ? "tag-disabled" : "tag-active"}">${u.accountStatus || "Active"}</span></td>
      <td><button class="${u.accountStatus === "Disabled" ? "secondary-button" : "danger-button"} security-toggle" data-user-id="${this.escape(u.id)}" ${u.id === this.currentUser.id ? "disabled" : ""}>${u.accountStatus === "Disabled" ? "Enable" : "Disable"}</button></td>
    </tr>`).join("") || '<tr><td colspan="5" class="empty-state">No matching accounts found.</td></tr>';
    root.querySelectorAll(".security-role").forEach(sel => sel.addEventListener("change", () => {
      const target = employees.find(x => x.id === sel.dataset.userId);
      if (!target || target.id === this.currentUser.id) return;
      const oldRole = target.role;
      target.role = sel.value;
      this.saveRegisteredEmployees();
      this.logActivity("Role changed", `${target.id}: ${oldRole} → ${target.role}.`);
      this.renderUserManagement();
    }));
    root.querySelectorAll(".security-toggle").forEach(btn => btn.addEventListener("click", () => {
      const target = employees.find(x => x.id === btn.dataset.userId);
      if (!target || target.id === this.currentUser.id) return;
      const next = target.accountStatus === "Disabled" ? "Active" : "Disabled";
      if (next === "Disabled" && target.role === "Administrator" &&
          employees.filter(x => x.registeredAccount && x.role === "Administrator" && x.accountStatus !== "Disabled").length <= 1) {
        alert("The last active administrator cannot be disabled.");
        return;
      }
      target.accountStatus = next;
      this.saveRegisteredEmployees();
      this.logActivity(next === "Disabled" ? "Account disabled" : "Account enabled", `${target.id} (${target.name}) is now ${next.toLowerCase()}.`);
      this.renderUserManagement();
    }));
  };
  document.getElementById("securityUserSearch").addEventListener("input", draw);
  document.getElementById("securityStatusFilter").addEventListener("change", draw);
  draw();
};

App.renderActivityLogs = function() {
  if (!this.isAdministrator()) { this.navigate("dashboard"); return; }
  const root = document.getElementById("pageRoot");
  root.innerHTML = this.heading("AUDIT TRAIL", "Activity Logs", "Review sign-in activity and important account or security changes.") + `
    <div class="panel"><div class="toolbar"><div class="search-box"><input id="activitySearch" placeholder="Search activity, user, or details"></div>
      <select id="activityType" class="select-control"><option value="">All events</option><option>Successful login</option><option>Failed login</option><option>Session ended</option><option>Account registered</option><option>Role changed</option><option>Account disabled</option><option>Account enabled</option><option>Profile updated</option></select></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Date and time</th><th>User</th><th>Event</th><th>Details</th></tr></thead><tbody id="activityRows"></tbody></table></div>
      <p class="meta">Logs are stored in this browser for this demonstration and are limited to the latest 500 events.</p>
    </div>`;
  const draw = () => {
    const q = document.getElementById("activitySearch").value.toLowerCase().trim();
    const type = document.getElementById("activityType").value;
    const rows = this.auditLogs.filter(l => (!type || l.action === type) &&
      [l.date,l.userId,l.userName,l.action,l.details].some(v => String(v).toLowerCase().includes(q)));
    document.getElementById("activityRows").innerHTML = rows.map(l => `<tr><td>${this.escape(l.date)}</td><td><strong>${this.escape(l.userName)}</strong><br><small>${this.escape(l.userId)}</small></td><td><span class="tag">${this.escape(l.action)}</span></td><td>${this.escape(l.details)}</td></tr>`).join("") || '<tr><td colspan="4" class="empty-state">No activity matches your search.</td></tr>';
  };
  document.getElementById("activitySearch").addEventListener("input", draw);
  document.getElementById("activityType").addEventListener("change", draw);
  draw();
};

App.renderSecurityCenter = function() {
  if (!this.isAdministrator()) { this.navigate("dashboard"); return; }
  const activeAdmins = employees.filter(u => u.registeredAccount && u.role === "Administrator" && u.accountStatus !== "Disabled").length;
  const disabled = employees.filter(u => u.registeredAccount && u.accountStatus === "Disabled").length;
  const recentFailures = this.auditLogs.filter(l => l.action === "Failed login").slice(0,10);
  const root = document.getElementById("pageRoot");
  root.innerHTML = this.heading("SYSTEM HEALTH", "Security Center", "A quick review of account protection and security-related events.") + `
    <div class="security-status-banner"><div><strong>Browser demo security overview</strong><p>This version records activity and controls account status within this browser.</p></div><span class="tag tag-warning">Demo mode</span></div>
    <div class="content-grid">
      <section class="panel"><div class="panel-header"><div><h2>Account protection</h2><p>Current account configuration</p></div></div>
        <div class="security-check-row"><span class="security-check-icon">✓</span><div><strong>Administrator access controls</strong><small>Security pages are hidden from non-administrator navigation.</small></div></div>
        <div class="security-check-row"><span class="security-check-icon">✓</span><div><strong>Disabled account sign-in check</strong><small>Accounts marked disabled are rejected by the login screen.</small></div></div>
        <div class="security-check-row"><span class="security-check-icon">✓</span><div><strong>Activity recording</strong><small>Sign-ins and key account changes are recorded locally.</small></div></div>
      </section>
      <section class="panel"><div class="panel-header"><div><h2>Security indicators</h2><p>Live counts from this browser</p></div></div>
        <div class="security-metric"><span>Active administrators</span><strong>${activeAdmins}</strong></div>
        <div class="security-metric"><span>Disabled accounts</span><strong>${disabled}</strong></div>
        <div class="security-metric"><span>Failed sign-in events</span><strong>${this.auditLogs.filter(l=>l.action==="Failed login").length}</strong></div>
      </section>
    </div>
    <section class="panel"><div class="panel-header"><div><h2>Recent failed sign-ins</h2><p>Most recent unsuccessful login events</p></div><button class="link-button" id="securityOpenLogs">Open activity logs →</button></div>
      ${recentFailures.map(l=>`<div class="activity-row"><div class="stat-icon">!</div><div style="flex:1"><strong>${this.escape(l.userId)}</strong><small>${this.escape(l.details)}</small></div><span class="meta">${this.escape(l.date)}</span></div>`).join("") || '<div class="empty-state">No failed sign-ins have been recorded.</div>'}
    </section>
    <div class="notice security-note"><strong>Important:</strong> This project currently uses browser storage and front-end JavaScript. It is suitable as a school/demo prototype, not as production-grade security. Real protection requires server-side authentication, authorization checks, secure password hashing, and a database-backed audit log.</div>`;
  document.getElementById("securityOpenLogs").addEventListener("click", () => this.navigate("activityLogs"));
};
