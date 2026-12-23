/*
 * electron/preload.js — Samsung Store CRM
 * ---------------------------------------
 * Intentionally minimal. The renderer (the existing frontend) talks to the
 * local Express API over HTTP via fetch(), so no privileged bridge is needed.
 * Kept in place so contextIsolation has a defined preload entry point and so
 * future IPC can be added safely.
 */
'use strict';
