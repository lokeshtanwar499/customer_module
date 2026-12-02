import { useEffect, useState } from "react";
import "./App.css";

const API_URL = "http://127.0.0.1:8000/customers/";
const PAGE_SIZE = 10;

const emptyForm = {
  name: "",
  phone: "",
  email: "",
  gender: "",
  date_of_birth: "",
  notes: "",
};

function App() {
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function loadCustomers() {
    setLoading(true);
    setError("");

    const params = new URLSearchParams({ page: String(page) });
    if (search.trim()) params.set("search", search.trim());
    if (status) params.set("status", status);

    try {
      const response = await fetch(`${API_URL}?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Customers load nahi hue.");
      }

      if (Array.isArray(data)) {
        setCustomers(data);
        setTotal(data.length);
      } else {
        setCustomers(data.results || []);
        setTotal(data.count || 0);
      }
    } catch (err) {
      setError(
        `${err.message} Django server aur CORS settings check karo.`
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCustomers();
  }, [page, search, status]);

  function openAddModal() {
    setEditingCustomer(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setModalOpen(true);
  }

  function openEditModal(customer) {
    setEditingCustomer(customer);
    setForm({
      name: customer.name || "",
      phone: customer.phone || "",
      email: customer.email || "",
      gender: customer.gender || "",
      date_of_birth: customer.date_of_birth || "",
      notes: customer.notes || "",
    });
    setError("");
    setSuccess("");
    setModalOpen(true);
  }

  function handleFormChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function saveCustomer(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const url = editingCustomer
      ? `${API_URL}${editingCustomer.id}/`
      : API_URL;

    try {
      const response = await fetch(url, {
        method: editingCustomer ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = response.status === 204 ? null : await response.json();

      if (!response.ok) {
        const message =
          typeof data === "object" ? JSON.stringify(data) : "Save nahi hua.";
        throw new Error(message);
      }

      setModalOpen(false);
      setEditingCustomer(null);
      setForm(emptyForm);
      setSuccess(editingCustomer ? "Customer updated." : "Customer added.");

      if (!editingCustomer) setPage(1);
      await loadCustomers();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleCustomerStatus(customer) {
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}${customer.id}/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !customer.is_active }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(JSON.stringify(data));
      }

      setSuccess(customer.is_active ? "Customer deactivated successfully." : "Customer activated successfully.");
      await loadCustomers();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteCustomer(customer) {
    const confirmed = window.confirm(
      `${customer.name} want to delete ?`
    );
    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}delete/${customer.id}/`, {
        method: "POST",
      });

      if (!response.ok) throw new Error("Customer not deleted.");

      setSuccess("Customer deleted.");

      if (customers.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        await loadCustomers();
      }
    } catch (err) {
      setError(err.message);
    }
  }

  function changeSearch(event) {
    setSearch(event.target.value);
    setPage(1);
  }

  function changeStatus(event) {
    setStatus(event.target.value);
    setPage(1);
  }

  const firstRecord = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastRecord = Math.min(page * PAGE_SIZE, total);

  return (
    <main className="customer-page">
      <header className="page-header">
        <div>
          <p className="eyebrow">CUSTOMER MANAGEMENT</p>
          <h1>Customers</h1>
          <p className="subtitle">Search and manage your customer profiles</p>
        </div>

        <button className="button button-primary" onClick={openAddModal}>
          <span aria-hidden="true">＋</span> Add Customer
        </button>
      </header>

      {error && <div className="notice notice-error">{error}</div>}
      {success && <div className="notice notice-success">{success}</div>}

      <section className="toolbar" aria-label="Customer search and filters">
        <label className="search-field">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            placeholder="Search by name, mobile or email..."
            value={search}
            onChange={changeSearch}
          />
        </label>

        <select
          className="status-filter"
          value={status}
          onChange={changeStatus}
          aria-label="Filter customers by status"
        >
          <option value="">All customers</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>

        <div className="customer-count">
          {total.toLocaleString()} {total === 1 ? "customer" : "customers"}
        </div>
      </section>

      <section className="table-card">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Email</th>
                <th>Gender</th>
                <th>Date of birth</th>
                <th>Status</th>
                <th>Created</th>
                <th className="actions-heading">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="table-message">Loading customers…</td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="table-message">No customers found.</td>
                </tr>
              ) : (
                customers.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <div className="customer-cell">
                        <div className="avatar">
                          {(customer.name || "?").charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <strong>{customer.name}</strong>
                          <small>{customer.phone}</small>
                        </div>
                      </div>
                    </td>

                    <td>{customer.email || "—"}</td>
                    <td>{customer.gender || "—"}</td>
                    <td>{customer.date_of_birth || "—"}</td>

                    <td>
                      <span
                        className={`status-badge ${
                          customer.is_active ? "is-active" : "is-inactive"
                        }`}
                      >
                        {customer.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td>
                      {customer.created_at
                        ? new Date(customer.created_at).toLocaleDateString()
                        : "—"}
                    </td>

                    <td>
                      <div className="row-actions">
                        <button
                          className="icon-button edit-button"
                          onClick={() => openEditModal(customer)}
                          title="Edit customer"
                          aria-label={`Edit ${customer.name}`}
                        >
                          ✎
                        </button>

                        <button
                          className="icon-button status-button"
                          onClick={() => toggleCustomerStatus(customer)}
                          title={customer.is_active ? "Deactivate" : "Activate"}
                          aria-label={
                            customer.is_active
                              ? `Deactivate ${customer.name}`
                              : `Activate ${customer.name}`
                          }
                        >
                          {customer.is_active ? "⏻" : "✓"}
                        </button>

                        <button
                          className="icon-button delete-button"
                          onClick={() => deleteCustomer(customer)}
                          title="Delete customer"
                          aria-label={`Delete ${customer.name}`}
                        >
                          ×
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <footer className="table-footer">
          <span>
            Showing {firstRecord}–{lastRecord} of {total}
          </span>

          <div className="pagination">
            <button
              onClick={() => setPage((current) => current - 1)}
              disabled={page <= 1 || loading}
              aria-label="Previous page"
            >
              ‹
            </button>

            <span>Page {page} of {pageCount}</span>

            <button
              onClick={() => setPage((current) => current + 1)}
              disabled={page >= pageCount || loading}
              aria-label="Next page"
            >
              ›
            </button>
          </div>
        </footer>
      </section>

      {modalOpen && (
        <div
          className="modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModalOpen(false);
          }}
        >
          <section
            className="customer-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <header className="modal-header">
              <h2 id="modal-title">
                {editingCustomer ? "Edit Customer" : "Add Customer"}
              </h2>
              <button
                className="close-button"
                onClick={() => setModalOpen(false)}
                aria-label="Close dialog"
              >
                ×
              </button>
            </header>

            <form className="customer-form" onSubmit={saveCustomer}>
              <p className="form-section-title">BASIC INFORMATION</p>

              <div className="form-grid">
                <label>
                  Name <span className="required">*</span>
                  <input
                    name="name"
                    autoComplete="off"
                    value={form.name}
                    onChange={handleFormChange}
                    required
                  />
                </label>

                <label>
                  Mobile <span className="required">*</span>
                  <input
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength="10"
                    value={form.phone}
                    onChange={handleFormChange}
                    required
                  />
                  <small>Enter exactly 10 digits.</small>
                </label>

                <label className="full-width">
                  Email
                  <input
                    name="email"
                    type="email"
                    autoComplete="off"
                    value={form.email}
                    onChange={handleFormChange}
                  />
                </label>
              </div>

              <p className="form-section-title">PERSONAL DETAILS</p>

              <div className="form-grid">
                <label>
                  Gender
                  <select
                    name="gender"
                    value={form.gender}
                    onChange={handleFormChange}
                  >
                    <option value="">Select...</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </label>

                <label>
                  Date of Birth
                  <input
                    name="date_of_birth"
                    type="date"
                    value={form.date_of_birth}
                    onChange={handleFormChange}
                  />
                </label>

                <label className="full-width">
                  Notes
                  <textarea
                    name="notes"
                    rows="3"
                    value={form.notes}
                    onChange={handleFormChange}
                  />
                </label>
              </div>

              <footer className="modal-footer">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="button button-primary">
                  {editingCustomer ? "Save Changes" : "Create Customer"}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default App;