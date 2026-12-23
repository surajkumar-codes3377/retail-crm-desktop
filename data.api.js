/*
 * data.api.js — LIVE data-access layer (MySQL-backed REST API)
 * ------------------------------------------------------------
 * Drop-in replacement for data.js. It exposes the SAME four functions
 * on window.CustomerAPI, so app.js needs ZERO changes.
 *
 * To switch the frontend from the in-memory mock to the live API,
 * change ONE line in index.html:
 *      <script src="data.js"></script>       <!-- mock -->
 *   => <script src="data.api.js"></script>   <!-- live MySQL API -->
 *
 * Make sure the API server (server/server.js) is running first.
 */
(function (global) {
    'use strict';

    // The frontend is now served from the SAME origin/port as the API
    // (Express serves both), so use a relative path. This makes the app
    // work no matter which port the Electron shell picks.
    var API_BASE = '/api/customers';

    async function request(url, options) {
        var res = await fetch(url, options);
        if (!res.ok) {
            var message = 'Request failed (' + res.status + ')';
            try {
                var body = await res.json();
                if (body && body.error) { message = body.error; }
            } catch (e) { /* ignore parse errors */ }
            throw new Error(message);
        }
        // DELETE may return an empty-ish body; guard against that.
        if (res.status === 204) { return null; }
        return res.json();
    }

    async function getAllCustomers() {
        return request(API_BASE);
    }

    async function addCustomer(customer) {
        return request(API_BASE, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(customer)
        });
    }

    async function updateCustomer(id, customer) {
        return request(API_BASE + '/' + encodeURIComponent(id), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(customer)
        });
    }

    async function deleteCustomer(id) {
        await request(API_BASE + '/' + encodeURIComponent(id), { method: 'DELETE' });
        return true;
    }

    global.CustomerAPI = {
        getAllCustomers: getAllCustomers,
        addCustomer: addCustomer,
        updateCustomer: updateCustomer,
        deleteCustomer: deleteCustomer
    };
})(window);
