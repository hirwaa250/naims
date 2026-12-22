# NAIMS - Network Asset and Incident Management System

A web application for a network team to manage its device inventory, IP addresses, incidents, device monitoring, reports, users and audit log.

Built during my industrial attachment at CODEPULSE Africa Ltd (Core Applications and Network Department), September - December 2026.

**Live site:** https://superb-choux-4dd3e4.netlify.app

## Modules

- **Dashboard** - device, status and incident summaries with charts
- **Device Inventory** - add, edit, search and filter network devices
- **IP Address Management (IPAM)** - subnets, utilisation and IP allocation
- **Incident Management** - report, assign, update and resolve incidents with a resolution timeline
- **Network Monitoring** - device up/down status, latency and last check time
- **Reports** - incidents per month, mean time to resolve, incidents by priority, devices by type
- **Users and Audit Log** - four roles (Admin, Network Engineer, Technician, Viewer) and a record of user actions

## Technology

HTML, CSS, JavaScript, Bootstrap 5, Bootstrap Icons and Chart.js. It is a single-page application: data is kept in the browser's local storage, so the system runs without a server and can be hosted on any static host (it is deployed on Netlify).

## Run locally

Open `index.html` in a web browser. The demo login is filled in on the sign-in page.

## Note

This is a prototype. Monitoring values come from sample data; connecting the monitoring module to live ICMP or SNMP polling on a server is planned as future work.

Author: Fabrice Hirwa
