// NAIMS - Network Asset and Incident Management System (front-end prototype)
(function () {
  const KEY = 'naims-db-v1';
  const db = JSON.parse(localStorage.getItem(KEY) || 'null') || JSON.parse(JSON.stringify(window.NAIMS_SEED));
  const save = () => localStorage.setItem(KEY, JSON.stringify(db));
  let session = JSON.parse(localStorage.getItem('naims-session') || 'null') || { userId: 1 };
  const me = () => db.users.find(u => u.id === session.userId) || db.users[0];
  const $app = document.getElementById('app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const site = id => (db.sites.find(s => s.id === +id) || {}).name || '-';
  const dev = id => db.devices.find(d => d.id === +id);
  const user = id => db.users.find(u => u.id === +id);
  const charts = [];

  // ---------- networking helpers ----------
  const ip2n = ip => ip.split('.').reduce((a, o) => a * 256 + (+o), 0);
  const n2ip = n => [24, 16, 8, 0].map(s => Math.floor(n / Math.pow(2, s)) % 256).join('.');
  const hosts = c => Math.pow(2, 32 - c) - 2;
  const subnetInfo = s => {
    const size = Math.pow(2, 32 - s.cidr), net = ip2n(s.network);
    return { first: n2ip(net + 1), last: n2ip(net + size - 2), broadcast: n2ip(net + size - 1), mask: n2ip(Math.pow(2, 32) - size), usable: hosts(s.cidr) };
  };
  const util = s => Math.round(((s.used + s.reserved) / hosts(s.cidr)) * 100);
  const utilClass = p => p >= 90 ? 'bg-danger' : p >= 80 ? 'bg-warning' : 'bg-success';

  // ---------- badges ----------
  const prioBadge = p => `<span class="badge ${{ Critical: 'bg-danger', High: 'bg-warning text-dark', Medium: 'bg-info text-dark', Low: 'bg-secondary' }[p]}">${p}</span>`;
  const statusBadge = s => `<span class="badge ${{ Open: 'bg-primary', 'In Progress': 'bg-warning text-dark', Resolved: 'bg-success', Closed: 'bg-dark' }[s]}">${s}</span>`;
  const devStatus = s => `<span class="status-dot ${{ Up: 'dot-up', Down: 'dot-down', Warning: 'dot-warn' }[s]}"></span>${s === 'Up' ? 'Online' : s === 'Down' ? 'Offline' : 'Degraded'}`;
  const typeIcon = t => ({ Router: 'bi-router', Firewall: 'bi-shield-lock', Switch: 'bi-hdd-network', 'Access Point': 'bi-wifi', Server: 'bi-server', Storage: 'bi-device-hdd', Printer: 'bi-printer', 'CCTV Recorder': 'bi-camera-video' }[t] || 'bi-cpu');

  // ---------- layout ----------
  function nav(active) {
    const u = me();
    const link = (h, ic, t) => `<li class="nav-item"><a class="nav-link ${active === h ? 'active' : ''}" href="#${h}"><i class="bi ${ic}"></i> ${t}</a></li>`;
    return `<nav class="navbar navbar-expand-lg navbar-dark bg-dark py-2"><div class="container-fluid px-4">
      <a class="navbar-brand" href="#dashboard"><i class="bi bi-diagram-3-fill"></i> NAIMS</a>
      <ul class="navbar-nav me-auto">${link('dashboard', 'bi-speedometer2', 'Dashboard')}${link('devices', 'bi-hdd-network', 'Devices')}${link('subnets', 'bi-diagram-2', 'IP Management')}${link('incidents', 'bi-exclamation-triangle', 'Incidents')}${link('monitoring', 'bi-activity', 'Monitoring')}${link('reports', 'bi-bar-chart-line', 'Reports')}${u.role === 'Admin' ? link('users', 'bi-people', 'Users') : ''}</ul>
      <span class="navbar-text text-white me-3"><i class="bi bi-person-circle"></i> ${esc(u.name)} (${esc(u.role)})</span>
      <a class="btn btn-outline-light btn-sm" href="#logout"><i class="bi bi-box-arrow-right"></i> Logout</a>
    </div></nav>`;
  }
  const footer = () => `<footer class="site-footer"><p>&copy; 2026 Network Asset and Incident Management System (NAIMS). All rights reserved.</p><p>Developed for the CODEPULSE Africa Ltd Network Team.</p></footer>`;
  function page(active, title, icon, body, action = '') {
    charts.splice(0).forEach(c => c.destroy());
    $app.innerHTML = `${nav(active)}<main class="container-fluid px-4 py-4">
      <div class="d-flex justify-content-between align-items-center mb-3"><h2 class="page-title mb-0"><i class="bi ${icon}"></i> ${title}</h2>${action}</div>${body}</main>${footer()}`;
  }

  // ---------- views ----------
  function login() {
    charts.splice(0).forEach(c => c.destroy());
    $app.innerHTML = `<div class="login-wrap"><div class="card login-card shadow-lg"><div class="card-body p-4">
      <div class="text-center mb-3"><i class="bi bi-diagram-3-fill text-primary" style="font-size:3rem"></i>
      <h3 class="mb-0">NAIMS</h3><div class="small-muted">Network Asset &amp; Incident Management System</div></div>
      <form id="loginForm"><div class="mb-3"><label class="form-label">Username</label><div class="input-group"><span class="input-group-text"><i class="bi bi-person"></i></span><input class="form-control" id="lu" value="fhirwa" required></div></div>
      <div class="mb-3"><label class="form-label">Password</label><div class="input-group"><span class="input-group-text"><i class="bi bi-lock"></i></span><input type="password" class="form-control" id="lp" value="password123" required></div></div>
      <div class="d-flex justify-content-between mb-3"><div class="form-check"><input class="form-check-input" type="checkbox" id="rm" checked><label class="form-check-label" for="rm">Remember me</label></div><a href="#login" class="small">Forgot password?</a></div>
      <button class="btn btn-dark w-100"><i class="bi bi-box-arrow-in-right"></i> Sign In</button>
      <div id="lerr" class="text-danger small mt-2"></div></form>
      <hr><div class="small-muted text-center">Authorized CODEPULSE Africa Ltd network staff only.<br>All access is logged.</div></div></div></div>`;
    document.getElementById('loginForm').onsubmit = e => {
      e.preventDefault();
      const u = db.users.find(x => x.username === document.getElementById('lu').value.trim());
      if (!u) { document.getElementById('lerr').textContent = 'Invalid username or password.'; return; }
      session = { userId: u.id }; localStorage.setItem('naims-session', JSON.stringify(session)); location.hash = 'dashboard';
    };
  }

  function dashboard() {
    const up = db.devices.filter(d => d.status === 'Up').length, down = db.devices.filter(d => d.status === 'Down').length;
    const open = db.incidents.filter(i => i.status === 'Open' || i.status === 'In Progress').length;
    const card = (cls, n, label, icon, foot, href) => `<div class="col-md-3"><div class="card stat-card ${cls}"><div class="card-body"><h3 class="mb-0">${n}</h3><div>${label}</div><i class="bi ${icon} stat-icon"></i></div><a href="#${href}" class="card-footer text-decoration-none d-block">${foot} <i class="bi bi-arrow-right"></i></a></div></div>`;
    const recent = db.incidents.slice(0, 5).map(i => `<tr><td><a href="#incident/${i.id}">#${i.id}</a></td><td>${esc(i.title)}</td><td>${prioBadge(i.priority)}</td><td>${statusBadge(i.status)}</td><td class="small-muted">${i.created}</td></tr>`).join('');
    const subs = db.subnets.slice(0, 6).map(s => { const p = util(s); return `<div class="mb-2"><div class="d-flex justify-content-between small"><span><b>${s.network}/${s.cidr}</b> - ${esc(s.name)}</span><span>${p}%</span></div><div class="progress util-bar"><div class="progress-bar ${utilClass(p)}" style="width:${p}%"></div></div></div>`; }).join('');
    page('dashboard', 'Dashboard', 'bi-speedometer2', `<p class="text-muted mt-n2">Welcome back, ${esc(me().name)}! Here is the current state of the CODEPULSE network.</p>
      <div class="row g-3 mb-4">${card('bg-primary', db.devices.length, 'Total Devices', 'bi-hdd-network', 'View inventory', 'devices')}${card('bg-success', up, 'Devices Online', 'bi-check-circle', 'Live monitoring', 'monitoring')}${card('bg-danger', down, 'Devices Offline', 'bi-x-octagon', 'View offline devices', 'monitoring')}${card('bg-warning text-dark', open, 'Open Incidents', 'bi-exclamation-triangle', 'View incidents', 'incidents')}</div>
      <div class="row g-3"><div class="col-lg-7"><div class="card h-100"><div class="card-header bg-white"><b><i class="bi bi-clock-history"></i> Recent Incidents</b></div><div class="card-body p-0"><table class="table table-hover mb-0"><thead class="table-light"><tr><th>ID</th><th>Title</th><th>Priority</th><th>Status</th><th>Reported</th></tr></thead><tbody>${recent}</tbody></table></div></div></div>
      <div class="col-lg-5"><div class="card mb-3"><div class="card-header bg-white"><b><i class="bi bi-pie-chart"></i> Devices by Status</b></div><div class="card-body" style="height:180px"><canvas id="c1"></canvas></div></div>
      <div class="card"><div class="card-header bg-white"><b><i class="bi bi-diagram-2"></i> Subnet Utilisation</b></div><div class="card-body">${subs}</div></div></div></div>`);
    charts.push(new Chart(document.getElementById('c1'), { type: 'doughnut', data: { labels: ['Online', 'Degraded', 'Offline'], datasets: [{ data: [up, db.devices.filter(d => d.status === 'Warning').length, down], backgroundColor: ['#198754', '#ffc107', '#dc3545'] }] }, options: { maintainAspectRatio: false, animation: false, plugins: { legend: { position: 'right' } } } }));
  }

  function devices() {
    const q = (sessionStorage.getItem('devq') || '').toLowerCase();
    const rows = db.devices.filter(d => !q || JSON.stringify(d).toLowerCase().includes(q)).map(d => `<tr><td>${d.id}</td><td><b>${esc(d.hostname)}</b>${d.critical ? ' <span class="badge bg-danger-subtle text-danger-emphasis">Critical</span>' : ''}</td><td><i class="bi ${typeIcon(d.type)}"></i> ${d.type}</td><td>${esc(d.vendor)} ${esc(d.model)}</td><td><code>${d.ip}</code></td><td>${site(d.site)}</td><td>${devStatus(d.status)}</td>
      <td class="text-nowrap"><a class="btn btn-info btn-sm" href="#device/${d.id}"><i class="bi bi-eye"></i></a> <a class="btn btn-warning btn-sm" href="#device-edit/${d.id}"><i class="bi bi-pencil-square"></i></a> <button class="btn btn-danger btn-sm"><i class="bi bi-trash"></i></button></td></tr>`).join('');
    page('devices', 'Device Inventory', 'bi-hdd-network', `<div class="card mb-3"><div class="card-body"><div class="row g-2">
      <div class="col-md-6"><input class="form-control" id="dq" placeholder="Search by hostname, IP address, vendor, model or serial number..." value="${esc(q)}"></div>
      <div class="col-md-2"><select class="form-select"><option>All Types</option><option>Router</option><option>Switch</option><option>Firewall</option><option>Access Point</option><option>Server</option></select></div>
      <div class="col-md-2"><select class="form-select"><option>All Sites</option>${db.sites.map(s => `<option>${s.name}</option>`).join('')}</select></div>
      <div class="col-md-2 d-grid"><button class="btn btn-outline-primary" id="dqb"><i class="bi bi-search"></i> Search</button></div></div></div></div>
      <div class="card"><div class="card-header bg-white d-flex justify-content-between"><b><i class="bi bi-list-ul"></i> Devices (${db.devices.length} total)</b><button class="btn btn-outline-success btn-sm"><i class="bi bi-filetype-csv"></i> Export CSV</button></div><div class="card-body p-0"><table class="table table-striped align-middle mb-0"><thead class="table-dark"><tr><th>ID</th><th>Hostname</th><th>Type</th><th>Vendor / Model</th><th>Management IP</th><th>Site</th><th>Status</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div></div>`,
      `<a class="btn btn-dark" href="#device-new"><i class="bi bi-plus-lg"></i> Add New Device</a>`);
    document.getElementById('dqb').onclick = () => { sessionStorage.setItem('devq', document.getElementById('dq').value); devices(); };
  }

  function deviceForm(id) {
    const d = id ? dev(id) : { hostname: '', type: 'Switch', vendor: '', model: '', serial: '', ip: '', site: 1, rack: '', critical: false, installed: '2026-11-30', warranty: '', firmware: '' };
    const opt = (arr, v) => arr.map(x => `<option ${x == v ? 'selected' : ''}>${x}</option>`).join('');
    const subnetOpts = db.subnets.map(s => `<option>${s.network}/${s.cidr} - ${s.name}</option>`).join('');
    page('devices', id ? 'Edit Device' : 'Add New Device', id ? 'bi-pencil-square' : 'bi-plus-circle', `<div class="card"><div class="card-body"><form id="df" class="row g-3">
      <div class="col-md-4"><label class="form-label">Hostname *</label><input class="form-control" name="hostname" value="${esc(d.hostname)}" placeholder="e.g. CPA-ACC-SW-3F" required></div>
      <div class="col-md-4"><label class="form-label">Device Type *</label><select class="form-select" name="type">${opt(['Router', 'Switch', 'Firewall', 'Access Point', 'Server', 'Storage', 'Printer', 'CCTV Recorder'], d.type)}</select></div>
      <div class="col-md-4"><label class="form-label">Site *</label><select class="form-select" name="site">${db.sites.map(s => `<option value="${s.id}" ${s.id == d.site ? 'selected' : ''}>${s.name}</option>`).join('')}</select></div>
      <div class="col-md-4"><label class="form-label">Vendor *</label><input class="form-control" name="vendor" value="${esc(d.vendor)}" placeholder="e.g. Cisco" required></div>
      <div class="col-md-4"><label class="form-label">Model *</label><input class="form-control" name="model" value="${esc(d.model)}" placeholder="e.g. Catalyst 2960X-48" required></div>
      <div class="col-md-4"><label class="form-label">Serial Number *</label><input class="form-control" name="serial" value="${esc(d.serial)}" placeholder="Unique serial number" required></div>
      <div class="col-md-4"><label class="form-label">Subnet</label><select class="form-select">${subnetOpts}</select></div>
      <div class="col-md-4"><label class="form-label">Management IP Address *</label><input class="form-control" name="ip" value="${esc(d.ip)}" placeholder="Next free: 10.10.0.23" pattern="^(\\d{1,3}\\.){3}\\d{1,3}$" required><div class="form-text">Checked against IPAM for conflicts.</div></div>
      <div class="col-md-4"><label class="form-label">Rack / Location</label><input class="form-control" name="rack" value="${esc(d.rack)}" placeholder="e.g. IDF-3F"></div>
      <div class="col-md-4"><label class="form-label">Firmware / OS Version</label><input class="form-control" name="firmware" value="${esc(d.firmware)}"></div>
      <div class="col-md-4"><label class="form-label">Installation Date</label><input type="date" class="form-control" name="installed" value="${d.installed}"></div>
      <div class="col-md-4"><label class="form-label">Warranty Expiry</label><input type="date" class="form-control" name="warranty" value="${d.warranty}"></div>
      <div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" name="critical" id="crit" ${d.critical ? 'checked' : ''}><label class="form-check-label" for="crit">Critical device (auto-create an incident when it goes offline)</label></div></div>
      <div class="col-12 d-flex gap-2 justify-content-end"><a href="#devices" class="btn btn-secondary"><i class="bi bi-list"></i> View Devices</a><button type="reset" class="btn btn-outline-secondary"><i class="bi bi-arrow-counterclockwise"></i> Reset</button><button class="btn btn-dark"><i class="bi bi-save"></i> ${id ? 'Update Device' : 'Save Device'}</button></div>
      <div id="derr" class="text-danger"></div></form></div></div>`);
    document.getElementById('df').onsubmit = e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target)); f.critical = !!f.critical; f.site = +f.site;
      const clash = db.devices.find(x => x.ip === f.ip && x.id !== (id ? +id : -1));
      if (clash) { document.getElementById('derr').textContent = `IP conflict: ${f.ip} is already assigned to ${clash.hostname}.`; return; }
      if (id) Object.assign(dev(id), f); else db.devices.push({ ...f, id: Math.max(...db.devices.map(x => x.id)) + 1, status: 'Up', latency: 2 });
      db.audit.unshift({ at: new Date().toISOString().slice(0, 16).replace('T', ' '), user: me().name, action: id ? 'UPDATE' : 'CREATE', entity: 'Device ' + f.hostname, detail: id ? 'Device updated' : 'Device added' });
      save(); location.hash = 'devices';
    };
  }

  function deviceView(id) {
    const d = dev(id); if (!d) return devices();
    const inc = db.incidents.filter(i => i.device === d.id);
    const hist = Array.from({ length: 24 }, (_, i) => d.status === 'Down' && i > 20 ? null : Math.max(1, (d.latency || 3) + Math.round(Math.sin(i / 2) * 2 + (i % 5 === 0 ? 3 : 0))));
    page('devices', d.hostname, typeIcon(d.type), `<div class="row g-3"><div class="col-lg-5"><div class="card"><div class="card-header bg-white"><b>Device Information</b></div><div class="card-body p-0"><table class="table kv mb-0">
      <tr><th>Status</th><td>${devStatus(d.status)}</td></tr><tr><th>Type</th><td>${d.type}${d.critical ? ' <span class="badge bg-danger">Critical</span>' : ''}</td></tr><tr><th>Vendor / Model</th><td>${esc(d.vendor)} ${esc(d.model)}</td></tr>
      <tr><th>Serial Number</th><td>${esc(d.serial)}</td></tr><tr><th>Management IP</th><td><code>${d.ip}</code></td></tr><tr><th>Site</th><td>${site(d.site)}</td></tr><tr><th>Rack / Location</th><td>${esc(d.rack)}</td></tr>
      <tr><th>Firmware / OS</th><td>${esc(d.firmware)}</td></tr><tr><th>Installed</th><td>${d.installed}</td></tr><tr><th>Warranty Expiry</th><td>${d.warranty}${d.warranty < '2026-12-01' ? ' <span class="badge bg-warning text-dark">Expired</span>' : ''}</td></tr></table></div>
      <div class="card-footer bg-white d-flex gap-2"><a class="btn btn-warning btn-sm" href="#device-edit/${d.id}"><i class="bi bi-pencil-square"></i> Edit</a><a class="btn btn-danger btn-sm" href="#incident-new"><i class="bi bi-exclamation-triangle"></i> Report Incident</a><a class="btn btn-secondary btn-sm ms-auto" href="#devices">Back</a></div></div></div>
      <div class="col-lg-7"><div class="card mb-3"><div class="card-header bg-white"><b><i class="bi bi-activity"></i> Latency - last 24 checks (ms)</b></div><div class="card-body" style="height:220px"><canvas id="lat"></canvas></div></div>
      <div class="card"><div class="card-header bg-white"><b><i class="bi bi-exclamation-triangle"></i> Incident History (${inc.length})</b></div><div class="card-body p-0"><table class="table mb-0"><thead class="table-light"><tr><th>ID</th><th>Title</th><th>Priority</th><th>Status</th></tr></thead><tbody>${inc.map(i => `<tr><td><a href="#incident/${i.id}">#${i.id}</a></td><td>${esc(i.title)}</td><td>${prioBadge(i.priority)}</td><td>${statusBadge(i.status)}</td></tr>`).join('') || '<tr><td colspan="4" class="text-muted">No incidents recorded.</td></tr>'}</tbody></table></div></div></div></div>`);
    charts.push(new Chart(document.getElementById('lat'), { type: 'line', data: { labels: hist.map((_, i) => i + 1), datasets: [{ label: 'Latency (ms)', data: hist, borderColor: '#0d6efd', backgroundColor: 'rgba(13,110,253,.1)', fill: true, tension: .3, spanGaps: false }] }, options: { maintainAspectRatio: false, animation: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } } }));
  }

  function subnets() {
    const rows = db.subnets.map(s => { const p = util(s), i = subnetInfo(s); return `<tr><td><b>${s.network}/${s.cidr}</b><div class="small-muted">Mask ${i.mask}</div></td><td>${s.vlan}</td><td>${esc(s.name)}</td><td>${site(s.site)}</td><td><code>${s.gateway}</code></td><td>${i.usable}</td><td>${s.used}</td><td style="min-width:180px"><div class="progress util-bar"><div class="progress-bar ${utilClass(p)}" style="width:${p}%">${p}%</div></div>${p >= 80 ? '<div class="small text-danger"><i class="bi bi-exclamation-circle"></i> Above 80% - plan expansion</div>' : ''}</td><td><a class="btn btn-info btn-sm" href="#subnet/${s.id}"><i class="bi bi-grid-3x3"></i> IPs</a></td></tr>`; }).join('');
    const tot = db.subnets.reduce((a, s) => a + hosts(s.cidr), 0), used = db.subnets.reduce((a, s) => a + s.used + s.reserved, 0);
    page('subnets', 'IP Address Management', 'bi-diagram-2', `<div class="row g-3 mb-3"><div class="col-md-4"><div class="card"><div class="card-body"><div class="small-muted">Subnets</div><h3>${db.subnets.length}</h3></div></div></div><div class="col-md-4"><div class="card"><div class="card-body"><div class="small-muted">Usable Addresses</div><h3>${tot}</h3></div></div></div><div class="col-md-4"><div class="card"><div class="card-body"><div class="small-muted">Assigned + Reserved</div><h3>${used} <small class="text-muted fs-6">(${Math.round(used / tot * 100)}%)</small></h3></div></div></div></div>
      <div class="card"><div class="card-header bg-white"><b><i class="bi bi-list-ul"></i> Subnets</b></div><div class="card-body p-0"><table class="table table-striped align-middle mb-0"><thead class="table-dark"><tr><th>Network</th><th>VLAN</th><th>Name</th><th>Site</th><th>Gateway</th><th>Usable</th><th>Assigned</th><th>Utilisation</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div></div>`,
      `<button class="btn btn-dark"><i class="bi bi-plus-lg"></i> Add Subnet</button>`);
  }

  function subnetView(id) {
    const s = db.subnets.find(x => x.id === +id); if (!s) return subnets();
    const i = subnetInfo(s), base = ip2n(s.network), n = Math.min(Math.pow(2, 32 - s.cidr), 256);
    const devIps = new Map(db.devices.map(d => [d.ip, d.hostname]));
    let cells = '';
    for (let k = 0; k < n; k++) {
      const ip = n2ip(base + k); let cls = '';
      if (k === 0 || k === n - 1) cls = 'net'; else if (k === 73 && s.id === 2) cls = 'conflict'; else if (k <= s.reserved) cls = 'reserved'; else if (k <= s.reserved + s.used || devIps.has(ip)) cls = 'used';
      cells += `<div class="ip-cell ${cls}" title="${ip}${devIps.has(ip) ? ' - ' + devIps.get(ip) : ''}">.${k % 256}</div>`;
    }
    const assigned = db.devices.filter(d => ip2n(d.ip) > base && ip2n(d.ip) < base + n).map(d => `<tr><td><code>${d.ip}</code></td><td>${esc(d.hostname)}</td><td>${d.type}</td><td>Static</td></tr>`).join('');
    page('subnets', `Subnet ${s.network}/${s.cidr} - ${esc(s.name)}`, 'bi-grid-3x3', `<div class="row g-3"><div class="col-lg-4"><div class="card mb-3"><div class="card-header bg-white"><b>Subnet Details</b></div><div class="card-body p-0"><table class="table kv mb-0">
      <tr><th>Network</th><td>${s.network}/${s.cidr}</td></tr><tr><th>Subnet Mask</th><td>${i.mask}</td></tr><tr><th>VLAN</th><td>${s.vlan}</td></tr><tr><th>Gateway</th><td>${s.gateway}</td></tr><tr><th>Usable Range</th><td>${i.first} - ${i.last}</td></tr><tr><th>Broadcast</th><td>${i.broadcast}</td></tr><tr><th>Usable Hosts</th><td>${i.usable}</td></tr><tr><th>Utilisation</th><td>${util(s)}%</td></tr></table></div></div>
      <div class="card"><div class="card-header bg-white"><b>Assign IP Address</b></div><div class="card-body"><input class="form-control mb-2" value="${n2ip(base + s.reserved + s.used + 1)}"><select class="form-select mb-2"><option>Select device...</option>${db.devices.map(d => `<option>${d.hostname}</option>`).join('')}</select><button class="btn btn-dark w-100"><i class="bi bi-plus-circle"></i> Assign</button></div></div></div>
      <div class="col-lg-8"><div class="card mb-3"><div class="card-header bg-white d-flex justify-content-between"><b><i class="bi bi-grid-3x3"></i> IP Allocation Map</b><span class="small"><span class="badge bg-secondary">Network/Broadcast</span> <span class="badge bg-warning text-dark">Reserved</span> <span class="badge bg-primary">Assigned</span> <span class="badge bg-danger">Conflict</span> <span class="badge bg-success-subtle text-success-emphasis border">Free</span></span></div><div class="card-body"><div class="ip-grid">${cells}</div></div></div>
      <div class="card"><div class="card-header bg-white"><b>Devices in this Subnet</b></div><div class="card-body p-0"><table class="table mb-0"><thead class="table-light"><tr><th>IP Address</th><th>Hostname</th><th>Type</th><th>Assignment</th></tr></thead><tbody>${assigned || '<tr><td colspan="4" class="text-muted">No managed devices in this subnet.</td></tr>'}</tbody></table></div></div></div></div>`,
      `<a class="btn btn-secondary" href="#subnets"><i class="bi bi-arrow-left"></i> Back to Subnets</a>`);
  }

  function incidents() {
    const rows = db.incidents.map(i => { const d = dev(i.device); return `<tr><td>#${i.id}</td><td><b>${esc(i.title)}</b><div class="small-muted">${i.category}</div></td><td>${d ? esc(d.hostname) : '-'}</td><td>${prioBadge(i.priority)}</td><td>${statusBadge(i.status)}</td><td>${esc((user(i.assignedTo) || {}).name || '-')}</td><td class="small">${i.created}</td><td class="text-nowrap"><a class="btn btn-info btn-sm" href="#incident/${i.id}"><i class="bi bi-eye"></i></a> <a class="btn btn-warning btn-sm" href="#incident/${i.id}"><i class="bi bi-pencil-square"></i></a></td></tr>`; }).join('');
    const c = s => db.incidents.filter(i => i.status === s).length;
    page('incidents', 'Incident Management', 'bi-exclamation-triangle', `<div class="row g-3 mb-3">${['Open', 'In Progress', 'Resolved', 'Closed'].map((s, k) => `<div class="col-md-3"><div class="card border-start border-4 ${['border-primary', 'border-warning', 'border-success', 'border-dark'][k]}"><div class="card-body py-2"><div class="small-muted">${s}</div><h4 class="mb-0">${c(s)}</h4></div></div></div>`).join('')}</div>
      <div class="card mb-3"><div class="card-body"><div class="row g-2"><div class="col-md-6"><input class="form-control" placeholder="Search incidents by title, device or category..."></div><div class="col-md-2"><select class="form-select"><option>All Priorities</option><option>Critical</option><option>High</option><option>Medium</option><option>Low</option></select></div><div class="col-md-2"><select class="form-select"><option>All Statuses</option><option>Open</option><option>In Progress</option><option>Resolved</option><option>Closed</option></select></div><div class="col-md-2 d-grid"><button class="btn btn-outline-primary"><i class="bi bi-search"></i> Search</button></div></div></div></div>
      <div class="card"><div class="card-header bg-white"><b><i class="bi bi-list-ul"></i> Incidents (${db.incidents.length} total)</b></div><div class="card-body p-0"><table class="table table-striped align-middle mb-0"><thead class="table-dark"><tr><th>ID</th><th>Title</th><th>Device</th><th>Priority</th><th>Status</th><th>Assigned To</th><th>Reported</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div></div>`,
      `<a class="btn btn-danger" href="#incident-new"><i class="bi bi-plus-lg"></i> Report New Incident</a>`);
  }

  function incidentForm() {
    page('incidents', 'Report New Incident', 'bi-plus-circle', `<div class="card"><div class="card-body"><form id="inf" class="row g-3">
      <div class="col-md-8"><label class="form-label">Incident Title *</label><input class="form-control" name="title" placeholder="Short summary of the problem" required></div>
      <div class="col-md-4"><label class="form-label">Category *</label><select class="form-select" name="category"><option>Hardware</option><option>WAN</option><option>Wireless</option><option>IP Addressing</option><option>Security</option><option>Storage</option><option>End Device</option></select></div>
      <div class="col-md-4"><label class="form-label">Affected Device</label><select class="form-select" name="device"><option value="">-- Not device specific --</option>${db.devices.map(d => `<option value="${d.id}">${d.hostname} (${d.ip})</option>`).join('')}</select></div>
      <div class="col-md-4"><label class="form-label">Priority *</label><select class="form-select" name="priority"><option>Low</option><option selected>Medium</option><option>High</option><option>Critical</option></select><div class="form-text">SLA response: Critical 15 min, High 1 h, Medium 4 h, Low 1 day.</div></div>
      <div class="col-md-4"><label class="form-label">Assign To</label><select class="form-select" name="assignedTo"><option value="">-- Unassigned --</option>${db.users.filter(u => u.role === 'Technician' || u.role === 'Network Engineer').map(u => `<option value="${u.id}">${u.name} (${u.role})</option>`).join('')}</select></div>
      <div class="col-12"><label class="form-label">Description *</label><textarea class="form-control" name="description" rows="5" placeholder="Describe the symptoms, affected users, time it started and any troubleshooting already done..." required></textarea></div>
      <div class="col-md-6"><label class="form-label">Reported By</label><input class="form-control" value="${esc(me().name)}" readonly></div>
      <div class="col-md-6"><label class="form-label">Attachment (optional)</label><input type="file" class="form-control"></div>
      <div class="col-12 d-flex gap-2 justify-content-end"><a href="#incidents" class="btn btn-secondary"><i class="bi bi-list"></i> View Incidents</a><button type="reset" class="btn btn-outline-secondary"><i class="bi bi-arrow-counterclockwise"></i> Reset</button><button class="btn btn-danger"><i class="bi bi-send"></i> Submit Incident</button></div></form></div></div>`);
    document.getElementById('inf').onsubmit = e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target)), now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const id = Math.max(...db.incidents.map(x => x.id)) + 1;
      db.incidents.unshift({ id, ...f, device: f.device ? +f.device : null, assignedTo: f.assignedTo ? +f.assignedTo : null, status: 'Open', reportedBy: me().name, created: now, updated: now, resolved: null, notes: [{ at: now, by: me().name, text: 'Reported via NAIMS.' }] });
      db.audit.unshift({ at: now, user: me().name, action: 'CREATE', entity: 'Incident #' + id, detail: f.title });
      save(); location.hash = 'incident/' + id;
    };
  }

  function incidentView(id) {
    const i = db.incidents.find(x => x.id === +id); if (!i) return incidents();
    const d = dev(i.device);
    const steps = ['Open', 'In Progress', 'Resolved', 'Closed'], at = steps.indexOf(i.status);
    page('incidents', `Incident #${i.id}`, 'bi-exclamation-triangle', `<div class="card mb-3"><div class="card-body"><div class="d-flex justify-content-between">${steps.map((s, k) => `<div class="text-center flex-fill"><div class="rounded-circle mx-auto mb-1 ${k <= at ? 'bg-success' : 'bg-secondary-subtle'} text-white d-flex align-items-center justify-content-center" style="width:34px;height:34px">${k < at ? '<i class="bi bi-check-lg"></i>' : k + 1}</div><div class="small ${k === at ? 'fw-bold' : 'text-muted'}">${s}</div></div>`).join('<div class="flex-fill border-top border-2 mt-3"></div>')}</div></div></div>
      <div class="row g-3"><div class="col-lg-7"><div class="card mb-3"><div class="card-header bg-white"><h5 class="mb-0">${esc(i.title)}</h5></div><div class="card-body"><p>${esc(i.description)}</p><table class="table kv mb-0">
      <tr><th>Priority</th><td>${prioBadge(i.priority)}</td></tr><tr><th>Status</th><td>${statusBadge(i.status)}</td></tr><tr><th>Category</th><td>${i.category}</td></tr><tr><th>Affected Device</th><td>${d ? `<a href="#device/${d.id}">${esc(d.hostname)}</a> (<code>${d.ip}</code>) - ${devStatus(d.status)}` : '-'}</td></tr>
      <tr><th>Reported By</th><td>${esc(i.reportedBy)}</td></tr><tr><th>Assigned To</th><td>${esc((user(i.assignedTo) || {}).name || '-')}</td></tr><tr><th>Reported At</th><td>${i.created}</td></tr><tr><th>SLA Response Target</th><td>${{ Critical: '15 minutes', High: '1 hour', Medium: '4 hours', Low: '1 business day' }[i.priority]}</td></tr></table></div></div></div>
      <div class="col-lg-5"><div class="card mb-3"><div class="card-header bg-white"><b><i class="bi bi-chat-left-text"></i> Resolution Timeline</b></div><div class="card-body"><div class="timeline">${i.notes.map(n => `<div class="tl-item"><div class="small-muted">${n.at} - <b>${esc(n.by)}</b></div><div>${esc(n.text)}</div></div>`).join('')}</div>
      <textarea class="form-control mb-2" id="note" rows="2" placeholder="Add a progress note..."></textarea><div class="d-flex gap-2"><select class="form-select" id="st">${steps.map(s => `<option ${s === i.status ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="btn btn-dark text-nowrap" id="upd"><i class="bi bi-save"></i> Update</button></div><div id="uerr" class="text-danger small mt-1"></div></div></div></div></div>`,
      `<a class="btn btn-secondary" href="#incidents"><i class="bi bi-arrow-left"></i> Back to Incidents</a>`);
    document.getElementById('upd').onclick = () => {
      const ns = document.getElementById('st').value, txt = document.getElementById('note').value.trim(), now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      if (ns === 'Closed' && i.status !== 'Resolved' && i.status !== 'Closed') { document.getElementById('uerr').textContent = 'An incident must be resolved before it can be closed.'; return; }
      if (txt) i.notes.push({ at: now, by: me().name, text: txt });
      if (ns !== i.status) { i.notes.push({ at: now, by: me().name, text: `Status changed from ${i.status} to ${ns}.` }); i.status = ns; if (ns === 'Resolved') i.resolved = now; }
      i.updated = now; save(); incidentView(id);
    };
  }

  function monitoring() {
    const card = d => `<div class="col-md-4 col-xl-3"><div class="card h-100 border-${d.status === 'Up' ? 'success' : d.status === 'Down' ? 'danger' : 'warning'} border-2"><div class="card-body py-2">
      <div class="d-flex justify-content-between"><b class="small">${esc(d.hostname)}</b><i class="bi ${typeIcon(d.type)}"></i></div><div class="small-muted"><code>${d.ip}</code> - ${site(d.site)}</div>
      <div class="d-flex justify-content-between mt-1"><span class="small">${devStatus(d.status)}</span><span class="small">${d.latency == null ? '<span class="text-danger">timeout</span>' : d.latency + ' ms'}</span></div></div></div></div>`;
    const up = db.devices.filter(d => d.status !== 'Down').length;
    page('monitoring', 'Network Monitoring', 'bi-activity', `<div class="alert alert-${db.devices.some(d => d.status === 'Down') ? 'danger' : 'success'} d-flex justify-content-between align-items-center"><span><i class="bi bi-broadcast"></i> <b>${up}/${db.devices.length}</b> devices online. ${db.devices.filter(d => d.status === 'Down').map(d => `<b>${d.hostname}</b> is offline - incident #1024 created automatically.`).join(' ')}</span><span class="small">Checks every 60 s (ICMP) - last run 2026-11-30 09:21:00</span></div>
      <div class="row g-3">${db.devices.map(card).join('')}</div>`,
      `<button class="btn btn-outline-dark" onclick="this.innerHTML='<i class=\\'bi bi-arrow-repeat\\'></i> Checking...'"><i class="bi bi-arrow-repeat"></i> Run Check Now</button>`);
  }

  function reports() {
    const byType = {}; db.devices.forEach(d => byType[d.type] = (byType[d.type] || 0) + 1);
    const byPrio = ['Critical', 'High', 'Medium', 'Low'].map(p => db.incidents.filter(i => i.priority === p).length);
    page('reports', 'Reports &amp; Analytics', 'bi-bar-chart-line', `<div class="card mb-3"><div class="card-body"><div class="row g-2 align-items-end"><div class="col-md-3"><label class="form-label small">From</label><input type="date" class="form-control" value="2026-06-01"></div><div class="col-md-3"><label class="form-label small">To</label><input type="date" class="form-control" value="2026-11-30"></div><div class="col-md-2"><label class="form-label small">Site</label><select class="form-select"><option>All Sites</option></select></div><div class="col-md-4 d-flex gap-2"><button class="btn btn-dark flex-fill"><i class="bi bi-funnel"></i> Apply</button><button class="btn btn-outline-danger"><i class="bi bi-filetype-pdf"></i> PDF</button><button class="btn btn-outline-success"><i class="bi bi-filetype-csv"></i> CSV</button></div></div></div></div>
      <div class="row g-3 mb-3">${[['Incidents (6 months)', db.monthly.incidents.reduce((a, b) => a + b, 0), 'bi-exclamation-triangle', 'text-danger'], ['Mean Time to Resolve', db.monthly.mttr[5] + ' h', 'bi-stopwatch', 'text-primary'], ['Network Availability', '99.62%', 'bi-graph-up-arrow', 'text-success'], ['Warranties Expiring (90 days)', 2, 'bi-calendar-x', 'text-warning']].map(k => `<div class="col-md-3"><div class="card"><div class="card-body"><div class="small-muted">${k[0]}</div><h3 class="mb-0"><i class="bi ${k[2]} ${k[3]}"></i> ${k[1]}</h3></div></div></div>`).join('')}</div>
      <div class="row g-3"><div class="col-lg-6"><div class="card"><div class="card-header bg-white"><b>Incidents per Month &amp; MTTR (hours)</b></div><div class="card-body" style="height:260px"><canvas id="r1"></canvas></div></div></div>
      <div class="col-lg-3"><div class="card"><div class="card-header bg-white"><b>Incidents by Priority</b></div><div class="card-body" style="height:260px"><canvas id="r2"></canvas></div></div></div>
      <div class="col-lg-3"><div class="card"><div class="card-header bg-white"><b>Devices by Type</b></div><div class="card-body" style="height:260px"><canvas id="r3"></canvas></div></div></div></div>`);
    const o = { maintainAspectRatio: false, animation: false };
    charts.push(new Chart(document.getElementById('r1'), { data: { labels: db.monthly.labels, datasets: [{ type: 'bar', order: 1, label: 'Incidents', data: db.monthly.incidents, backgroundColor: '#0d6efd' }, { type: 'line', order: 0, label: 'MTTR (h)', data: db.monthly.mttr, borderColor: '#dc3545', backgroundColor: '#dc3545', yAxisID: 'y1', tension: .3 }] }, options: { ...o, scales: { y: { beginAtZero: true, title: { display: true, text: 'Incidents' } }, y1: { position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, title: { display: true, text: 'Hours' } } } } }));
    charts.push(new Chart(document.getElementById('r2'), { type: 'pie', data: { labels: ['Critical', 'High', 'Medium', 'Low'], datasets: [{ data: byPrio, backgroundColor: ['#dc3545', '#ffc107', '#0dcaf0', '#6c757d'] }] }, options: { ...o, plugins: { legend: { position: 'bottom' } } } }));
    charts.push(new Chart(document.getElementById('r3'), { type: 'bar', data: { labels: Object.keys(byType), datasets: [{ data: Object.values(byType), backgroundColor: '#198754' }] }, options: { ...o, indexAxis: 'y', plugins: { legend: { display: false } } } }));
  }

  function users() {
    const roleBadge = r => `<span class="badge ${{ Admin: 'bg-danger', 'Network Engineer': 'bg-primary', Technician: 'bg-info text-dark', Viewer: 'bg-secondary' }[r]}">${r}</span>`;
    page('users', 'User Management &amp; Audit Log', 'bi-people', `<div class="row g-3"><div class="col-lg-7"><div class="card"><div class="card-header bg-white d-flex justify-content-between"><b><i class="bi bi-people"></i> Users (${db.users.length})</b><button class="btn btn-dark btn-sm"><i class="bi bi-person-plus"></i> Add User</button></div><div class="card-body p-0"><table class="table table-striped align-middle mb-0"><thead class="table-dark"><tr><th>Name</th><th>Username</th><th>Role</th><th>Status</th><th>Last Login</th><th></th></tr></thead><tbody>${db.users.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(u.username)}</td><td>${roleBadge(u.role)}</td><td><span class="badge bg-success">${u.status}</span></td><td class="small">${u.lastLogin}</td><td><button class="btn btn-warning btn-sm"><i class="bi bi-pencil-square"></i></button></td></tr>`).join('')}</tbody></table></div></div>
      <div class="card mt-3"><div class="card-header bg-white"><b><i class="bi bi-shield-check"></i> Role Permissions</b></div><div class="card-body p-0"><table class="table table-sm text-center mb-0"><thead class="table-light"><tr><th class="text-start">Permission</th><th>Admin</th><th>Network Engineer</th><th>Technician</th><th>Viewer</th></tr></thead><tbody>${[['View dashboard, devices, subnets', 1, 1, 1, 1], ['Add / edit devices and subnets', 1, 1, 0, 0], ['Report incidents', 1, 1, 1, 1], ['Update assigned incidents', 1, 1, 1, 0], ['Assign / close incidents', 1, 1, 0, 0], ['Export reports', 1, 1, 0, 1], ['Manage users & view audit log', 1, 0, 0, 0]].map(p => `<tr><td class="text-start">${p[0]}</td>${p.slice(1).map(v => `<td>${v ? '<i class="bi bi-check-circle-fill text-success"></i>' : '<i class="bi bi-x-circle text-danger"></i>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div></div>
      <div class="col-lg-5"><div class="card"><div class="card-header bg-white"><b><i class="bi bi-journal-text"></i> Audit Log</b></div><div class="card-body p-0"><table class="table table-sm mb-0"><thead class="table-light"><tr><th>Time</th><th>User</th><th>Action</th><th>Entity</th></tr></thead><tbody>${db.audit.map(a => `<tr><td class="small">${a.at}</td><td class="small">${esc(a.user)}</td><td><span class="badge bg-${{ CREATE: 'success', UPDATE: 'primary', ASSIGN: 'info text-dark', RESOLVE: 'dark', DELETE: 'danger' }[a.action] || 'secondary'}">${a.action}</span></td><td class="small">${esc(a.entity)}<div class="small-muted">${esc(a.detail)}</div></td></tr>`).join('')}</tbody></table></div></div></div></div>`);
  }

  // ---------- router ----------
  function route() {
    const [p, arg] = (location.hash.slice(1) || 'login').split('/');
    if (p === 'logout') { localStorage.removeItem('naims-session'); location.hash = 'login'; return; }
    ({ login, dashboard, devices, 'device-new': () => deviceForm(), 'device-edit': () => deviceForm(arg), device: () => deviceView(arg), subnets, subnet: () => subnetView(arg), incidents, 'incident-new': incidentForm, incident: () => incidentView(arg), monitoring, reports, users }[p] || dashboard)();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  route();
})();
