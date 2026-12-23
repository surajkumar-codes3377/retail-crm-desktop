/*
 * data.js — Data-access layer for Samsung Store CRM
 * -------------------------------------------------
 * This module is the ONLY place that knows how customer data is stored.
 * Right now it uses an in-memory JavaScript array and simulates async
 * behaviour by returning Promises.
 *
 * IMPORTANT (future MySQL / REST integration):
 *   The rest of the app (app.js) NEVER touches the array directly.
 *   It only ever calls these four async functions:
 *       getAllCustomers()
 *       addCustomer(customer)
 *       updateCustomer(id, customer)
 *       deleteCustomer(id)
 *
 *   To connect a real MySQL-backed REST API later, replace ONLY the bodies
 *   of these functions with fetch() calls, e.g.:
 *
 *       async function getAllCustomers() {
 *           const res = await fetch('/api/customers');
 *           return res.json();
 *       }
 *       async function addCustomer(customer) {
 *           const res = await fetch('/api/customers', {
 *               method: 'POST',
 *               headers: { 'Content-Type': 'application/json' },
 *               body: JSON.stringify(customer)
 *           });
 *           return res.json();
 *       }
 *       // ...and so on for update (PUT /api/customers/:id) and delete (DELETE).
 *
 *   No other file needs to change.
 *
 * DATA MODEL (maps 1:1 to a MySQL `customers` table):
 *   id                INT PRIMARY KEY AUTO_INCREMENT
 *   name              VARCHAR  (required)
 *   whatsapp_number   VARCHAR  (required)
 *   address           VARCHAR
 *   budget            INT / DECIMAL (single value)
 *   model_interested  VARCHAR  (optional)
 *   remarks           TEXT
 *   interested        ENUM('Yes','No','Maybe','Purchased')
 */
(function (global) {
    'use strict';

    // --- In-memory "table" (stand-in for MySQL) -------------------------
    let customers = [
        {
            id: 1,
            name: 'Aarav Sharma',
            whatsapp_number: '9198765001',
            address: '12 MG Road, Bengaluru',
            budget: 90000,
            model_interested: 'Galaxy S24 Ultra',
            remarks: 'Wants trade-in for old S21. Prefers Titanium Black.',
            interested: 'Yes'
        },
        {
            id: 2,
            name: 'Priya Menon',
            whatsapp_number: '9198765002',
            address: '45 Anna Salai, Chennai',
            budget: 35000,
            model_interested: 'Galaxy A55',
            remarks: 'Comparing with a competitor. Follow up next week.',
            interested: 'Maybe'
        },
        {
            id: 3,
            name: 'Rahul Verma',
            whatsapp_number: '9198765003',
            address: '78 Park Street, Kolkata',
            budget: 120000,
            model_interested: 'Galaxy Z Fold6',
            remarks: 'High-value customer, interested in foldables.',
            interested: 'Yes'
        },
        {
            id: 4,
            name: 'Sneha Iyer',
            whatsapp_number: '9198765004',
            address: '23 FC Road, Pune',
            budget: 18000,
            model_interested: 'Galaxy M15',
            remarks: 'Budget conscious. Asked about EMI options.',
            interested: 'Maybe'
        },
        {
            id: 5,
            name: 'Vikram Singh',
            whatsapp_number: '9198765005',
            address: '9 Civil Lines, Jaipur',
            budget: 25000,
            model_interested: '',
            remarks: 'Just browsing, no strong intent yet.',
            interested: 'No'
        },
        {
            id: 6,
            name: 'Ananya Desai',
            whatsapp_number: '9198765006',
            address: '56 SG Highway, Ahmedabad',
            budget: 75000,
            model_interested: 'Galaxy S24+',
            remarks: 'Wants Buds2 Pro bundled. Ready to buy this weekend.',
            interested: 'Yes'
        },
        {
            id: 7,
            name: 'Karan Malhotra',
            whatsapp_number: '9198765007',
            address: '3 Sector 17, Chandigarh',
            budget: 50000,
            model_interested: 'Galaxy A73',
            remarks: 'Needs a phone with a good camera for travel.',
            interested: 'Maybe'
        },
        {
            id: 8,
            name: 'Divya Nair',
            whatsapp_number: '9198765008',
            address: '101 Marine Drive, Kochi',
            budget: 15000,
            model_interested: 'Galaxy M05',
            remarks: 'Gift for a family member.',
            interested: 'No'
        }
    ];
    // Tracks the next auto-increment id (mirrors MySQL AUTO_INCREMENT).
    let nextId = customers.length + 1;

    // Simulated network/DB latency so the UI behaves like a real API.
    const SIMULATED_DELAY_MS = 150;

    function delay(ms) {
        return new Promise(function (resolve) {
            setTimeout(resolve, ms);
        });
    }

    // Deep-clone a customer so callers can never mutate the internal store
    // by reference (matches how a real API would return fresh objects).
    function clone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    // Normalise/whitelist incoming fields to exactly the model columns.
    function sanitize(input) {
        return {
            name: String(input.name || '').trim(),
            whatsapp_number: String(input.whatsapp_number || '').trim(),
            address: String(input.address || '').trim(),
            budget: input.budget === '' || input.budget === null || input.budget === undefined
                ? null
                : Number(input.budget),
            model_interested: String(input.model_interested || '').trim(),
            remarks: String(input.remarks || '').trim(),
            interested: ['Yes', 'No', 'Maybe', 'Purchased'].indexOf(input.interested) !== -1
                ? input.interested
                : 'Maybe'
        };
    }

    // --- Public async API ----------------------------------------------

    /**
     * Return all customers.
     * @returns {Promise<Array<Object>>}
     */
    async function getAllCustomers() {
        await delay(SIMULATED_DELAY_MS);
        return customers.map(clone);
    }

    /**
     * Add a new customer. The id is assigned by the data layer.
     * @param {Object} customer
     * @returns {Promise<Object>} the created customer (with id)
     */
    async function addCustomer(customer) {
        await delay(SIMULATED_DELAY_MS);
        const record = sanitize(customer);
        record.id = nextId++;
        customers.push(record);
        return clone(record);
    }

    /**
     * Update an existing customer by id.
     * @param {number} id
     * @param {Object} customer
     * @returns {Promise<Object>} the updated customer
     */
    async function updateCustomer(id, customer) {
        await delay(SIMULATED_DELAY_MS);
        const numericId = Number(id);
        const index = customers.findIndex(function (c) {
            return c.id === numericId;
        });
        if (index === -1) {
            throw new Error('Customer not found: ' + id);
        }
        const updated = sanitize(customer);
        updated.id = numericId;
        customers[index] = updated;
        return clone(updated);
    }

    /**
     * Delete a customer by id.
     * @param {number} id
     * @returns {Promise<boolean>} true if a record was removed
     */
    async function deleteCustomer(id) {
        await delay(SIMULATED_DELAY_MS);
        const numericId = Number(id);
        const index = customers.findIndex(function (c) {
            return c.id === numericId;
        });
        if (index === -1) {
            throw new Error('Customer not found: ' + id);
        }
        customers.splice(index, 1);
        return true;
    }

    // Expose the data-access module on the global object.
    global.CustomerAPI = {
        getAllCustomers: getAllCustomers,
        addCustomer: addCustomer,
        updateCustomer: updateCustomer,
        deleteCustomer: deleteCustomer
    };
})(window);


