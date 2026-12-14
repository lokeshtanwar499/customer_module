import { useEffect, useState } from "react";
import "./App.css";

const API_URL = "http://127.0.0.1:8000/customers/";
const PRODUCT_API_URL = `${API_URL}products/`;
const ORDER_API_URL = `${API_URL}orders/`;

const EMPTY_CUSTOMER = {
  name: "",
  phone: "",
  email: "",
  gender: "",
  date_of_birth: "",
  notes: "",
};

const EMPTY_PRODUCT = {
  name: "",
  code: "",
  price: "",
  gst_rate: "18",
  gst_type: "exclusive",
  is_active: true,
};

const EMPTY_ORDER_LINE = {
  product: "",
  quantity: 1,
};

async function getResponseError(response) {
  try {
    const data = await response.json();

    if (typeof data === "string") return data;

    return Object.entries(data)
      .map(([field, messages]) => {
        const text = Array.isArray(messages)
          ? messages.join(", ")
          : String(messages);
        return `${field}: ${text}`;
      })
      .join(" | ");
  } catch {
    return `Request failed (${response.status}).`;
  }
}

function App() {
  const [activeModule, setActiveModule] = useState("customers");

  const [customers, setCustomers] = useState([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerStatus, setCustomerStatus] = useState("");
  const [customersLoading, setCustomersLoading] = useState(false);

  const [products, setProducts] = useState([]);
  const [productSearch, setProductSearch] = useState("");
  const [productStatus, setProductStatus] = useState("");
  const [productsLoading, setProductsLoading] = useState(false);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);

  const [customerForm, setCustomerForm] = useState(EMPTY_CUSTOMER);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);

  const [selectedCustomer, setSelectedCustomer] = useState("");
  const [orderLines, setOrderLines] = useState([{ ...EMPTY_ORDER_LINE }]);
  const [discountAmount, setDiscountAmount] = useState("");
  const [discountNote, setDiscountNote] = useState("");
  const [orderSaving, setOrderSaving] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [exporting, setExporting] = useState(false);

  async function loadCustomers() {
    setCustomersLoading(true);
    setError("");

    const params = new URLSearchParams();
    if (customerSearch.trim()) params.set("search", customerSearch.trim());
    if (customerStatus) params.set("status", customerStatus);

    const query = params.toString();
    const url = query ? `${API_URL}?${query}` : API_URL;

    try {
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(await getResponseError(response));
      }

      const data = await response.json();
      setCustomers(Array.isArray(data) ? data : data.results || []);
    } catch (err) {
      setError(`${err.message} Django server aur CORS settings check karo.`);
    } finally {
      setCustomersLoading(false);
    }
  }

  async function loadProducts() {
    setProductsLoading(true);
    setError("");

    const params = new URLSearchParams();
    if (productSearch.trim()) params.set("search", productSearch.trim());
    if (productStatus) params.set("status", productStatus);

    const query = params.toString();
    const url = query ? `${PRODUCT_API_URL}?${query}` : PRODUCT_API_URL;

    try {
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(await getResponseError(response));
      }

      const data = await response.json();
      setProducts(Array.isArray(data) ? data : data.results || []);
    } catch (err) {
      setError(`${err.message} Django server aur CORS settings check karo.`);
    } finally {
      setProductsLoading(false);
    }
  }

  useEffect(() => {
    loadCustomers();
  }, [customerSearch, customerStatus]);

  useEffect(() => {
    if (activeModule === "products" || activeModule === "orders") {
      loadProducts();
    }
  }, [activeModule, productSearch, productStatus]);

  function changeModule(module) {
    setActiveModule(module);
    setError("");
    setSuccess("");
  }

  function openAddCustomer() {
    setEditingCustomer(null);
    setCustomerForm(EMPTY_CUSTOMER);
    setError("");
    setSuccess("");
    setCustomerModalOpen(true);
  }

  function openEditCustomer(customer) {
    setEditingCustomer(customer);
    setCustomerForm({
      name: customer.name || "",
      phone: customer.phone || "",
      email: customer.email || "",
      gender: customer.gender || "",
      date_of_birth: customer.date_of_birth || "",
      notes: customer.notes || "",
    });
    setError("");
    setSuccess("");
    setCustomerModalOpen(true);
  }

  function handleCustomerChange(event) {
    const { name, value } = event.target;
    setCustomerForm((current) => ({ ...current, [name]: value }));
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
        // Tumhara backend customer update ke liye POST use karta hai.
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(customerForm),
      });

      if (!response.ok) {
        throw new Error(await getResponseError(response));
      }

      setCustomerModalOpen(false);
      setEditingCustomer(null);
      setCustomerForm(EMPTY_CUSTOMER);
      setSuccess(
        editingCustomer
          ? "Customer updated successfully."
          : "Customer added successfully."
      );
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
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !customer.is_active }),
      });

      if (!response.ok) {
        throw new Error(await getResponseError(response));
      }

      setSuccess(
        customer.is_active
          ? "Customer deactivated successfully."
          : "Customer activated successfully."
      );
      await loadCustomers();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteCustomer(customer) {
    if (!window.confirm(`Delete customer ${customer.name}?`)) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}delete/${customer.id}/`, {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error(await getResponseError(response));
      }

      setSuccess("Customer deleted successfully.");
      await loadCustomers();
    } catch (err) {
      setError(err.message);
    }
  }

  async function downloadCustomerReport() {
    setError("");
    setSuccess("");
    setExporting(true);

    try {
      const response = await fetch(`${API_URL}export/`);

      if (!response.ok) {
        throw new Error(await getResponseError(response));
      }

      const fileBlob = await response.blob();
      const fileUrl = window.URL.createObjectURL(fileBlob);
      const link = document.createElement("a");

      link.href = fileUrl;
      link.download = "customers.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => window.URL.revokeObjectURL(fileUrl), 1000);
      setSuccess("Customer report downloaded.");
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  }

  function openAddProduct() {
    setProductForm(EMPTY_PRODUCT);
    setError("");
    setSuccess("");
    setProductModalOpen(true);
  }

  function handleProductChange(event) {
    const { name, value } = event.target;
    setProductForm((current) => ({ ...current, [name]: value }));
  }

  async function saveProduct(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    try {
      const response = await fetch(PRODUCT_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(productForm),
      });

      if (!response.ok) {
        throw new Error(await getResponseError(response));
      }

      setProductModalOpen(false);
      setProductForm(EMPTY_PRODUCT);
      setSuccess("Product created successfully.");
      await loadProducts();
    } catch (err) {
      setError(err.message);
    }
  }

  function updateOrderLine(index, field, value) {
    setOrderLines((current) =>
      current.map((line, lineIndex) =>
        lineIndex === index ? { ...line, [field]: value } : line
      )
    );
  }

  function addOrderLine() {
    setOrderLines((current) => [...current, { ...EMPTY_ORDER_LINE }]);
  }

  function removeOrderLine(index) {
    setOrderLines((current) =>
      current.length === 1
        ? current
        : current.filter((_, lineIndex) => lineIndex !== index)
    );
  }

  function getOrderTotals() {
    let subtotal = 0;
    let gstTotal = 0;
    let beforeDiscount = 0;

    for (const line of orderLines) {
      const product = products.find(
        (item) => String(item.id) === String(line.product)
      );
      const quantity = Math.max(0, Number(line.quantity) || 0);

      if (!product || quantity === 0) continue;

      const price = Number(product.price || 0);
      const rate = Number(product.gst_rate || 0);
      const grossOrBase = price * quantity;

      if (product.gst_type === "inclusive") {
        const gst = rate ? (grossOrBase * rate) / (100 + rate) : 0;
        subtotal += grossOrBase - gst;
        gstTotal += gst;
        beforeDiscount += grossOrBase;
      } else {
        const gst = (grossOrBase * rate) / 100;
        subtotal += grossOrBase;
        gstTotal += gst;
        beforeDiscount += grossOrBase + gst;
      }
    }

    const discount = Math.max(0, Number(discountAmount) || 0);

    return {
      subtotal,
      gstTotal,
      beforeDiscount,
      discount,
      total: Math.max(0, beforeDiscount - discount),
    };
  }

  async function createOrder(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setLastOrder(null);

    const validLines = orderLines.filter(
      (line) => line.product && Number(line.quantity) > 0
    );

    if (!selectedCustomer) {
      setError("Order ke liye customer select karo.");
      return;
    }

    if (validLines.length === 0) {
      setError("Order mein kam se kam ek product add karo.");
      return;
    }

    const discount = Number(discountAmount || 0);
    if (discount > 0 && !discountNote.trim()) {
      setError("Reason for discount/note likho.");
      return;
    }

    setOrderSaving(true);

    try {
      const response = await fetch(ORDER_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: Number(selectedCustomer),
          items: validLines.map((line) => ({
            product: Number(line.product),
            quantity: Number(line.quantity),
          })),
          discount_amount: discount.toFixed(2),
          discount_note: discountNote.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const message = Object.entries(data)
          .map(([field, value]) =>
            `${field}: ${Array.isArray(value) ? value.join(", ") : value}`
          )
          .join(" | ");
        throw new Error(message || "Order create nahi hua.");
      }

      setLastOrder(data);
      setSuccess("Order created successfully.");
      setSelectedCustomer("");
      setOrderLines([{ ...EMPTY_ORDER_LINE }]);
      setDiscountAmount("");
      setDiscountNote("");
      await loadProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setOrderSaving(false);
    }
  }

  function money(value) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(Number(value || 0));
  }

  const activeCustomers = customers.filter((customer) => customer.is_active);
  const activeProducts = products.filter((product) => product.is_active);
  const orderTotals = getOrderTotals();

  return (
    <main className="app-page">
      <nav className="module-nav" aria-label="Main modules">
        <button
          className={activeModule === "customers" ? "module-tab active" : "module-tab"}
          onClick={() => changeModule("customers")}
        >
          Customers
        </button>
        <button
          className={activeModule === "products" ? "module-tab active" : "module-tab"}
          onClick={() => changeModule("products")}
        >
          Products
        </button>
        <button
          className={activeModule === "orders" ? "module-tab active" : "module-tab"}
          onClick={() => changeModule("orders")}
        >
          Create Order
        </button>
      </nav>

      {activeModule === "customers" && (
        <>
          <header className="page-header">
            <div>
              <p className="eyebrow">CUSTOMER MANAGEMENT</p>
              <h1>Customers</h1>
              <p className="subtitle">Search and manage customer profiles</p>
            </div>

            <div className="header-actions">
              <button
                className="button button-secondary"
                onClick={downloadCustomerReport}
                disabled={exporting}
              >
                {exporting ? "Downloading..." : "Download Excel Report"}
              </button>
              <button className="button button-primary" onClick={openAddCustomer}>
                ＋ Add Customer
              </button>
            </div>
          </header>

          {error && <div className="notice notice-error">{error}</div>}
          {success && <div className="notice notice-success">{success}</div>}

          <section className="toolbar">
            <label className="search-field">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder="Search name, mobile, or email..."
                value={customerSearch}
                onChange={(event) => setCustomerSearch(event.target.value)}
              />
            </label>
            <select
              className="status-filter"
              value={customerStatus}
              onChange={(event) => setCustomerStatus(event.target.value)}
            >
              <option value="">All customers</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <div className="record-count">
              {customers.length} {customers.length === 1 ? "customer" : "customers"}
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
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {customersLoading ? (
                    <tr><td colSpan="7" className="table-message">Loading customers…</td></tr>
                  ) : customers.length === 0 ? (
                    <tr><td colSpan="7" className="table-message">No customers found.</td></tr>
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
                          <span className={`status-badge ${customer.is_active ? "is-active" : "is-inactive"}`}>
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
                              onClick={() => openEditCustomer(customer)}
                              title="Edit customer"
                            >
                              ✎
                            </button>
                            <button
                              className="icon-button status-button"
                              onClick={() => toggleCustomerStatus(customer)}
                              title={customer.is_active ? "Deactivate" : "Activate"}
                            >
                              {customer.is_active ? "⏻" : "✓"}
                            </button>
                            <button
                              className="icon-button delete-button"
                              onClick={() => deleteCustomer(customer)}
                              title="Delete customer"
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
          </section>
        </>
      )}

      {activeModule === "products" && (
        <>
          <header className="page-header">
            <div>
              <p className="eyebrow">PRODUCT MANAGEMENT</p>
              <h1>Products</h1>
              <p className="subtitle">Manage products, prices, and GST settings</p>
            </div>
            <button className="button button-primary" onClick={openAddProduct}>
              ＋ Add Product
            </button>
          </header>

          {error && <div className="notice notice-error">{error}</div>}
          {success && <div className="notice notice-success">{success}</div>}

          <section className="toolbar">
            <label className="search-field">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder="Search product name or code..."
                value={productSearch}
                onChange={(event) => setProductSearch(event.target.value)}
              />
            </label>
            <select
              className="status-filter"
              value={productStatus}
              onChange={(event) => setProductStatus(event.target.value)}
            >
              <option value="">All products</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <div className="record-count">
              {products.length} {products.length === 1 ? "product" : "products"}
            </div>
          </section>

          <section className="table-card">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Code</th>
                    <th>Entered price</th>
                    <th>GST rate</th>
                    <th>GST type</th>
                    <th>GST amount</th>
                    <th>Final price</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {productsLoading ? (
                    <tr><td colSpan="8" className="table-message">Loading products…</td></tr>
                  ) : products.length === 0 ? (
                    <tr><td colSpan="8" className="table-message">No products found.</td></tr>
                  ) : (
                    products.map((product) => {
                      const price = Number(product.price || 0);
                      const rate = Number(product.gst_rate || 0);
                      const inclusive = product.gst_type === "inclusive";
                      const gst = inclusive
                        ? (rate ? (price * rate) / (100 + rate) : 0)
                        : (price * rate) / 100;
                      const finalPrice = inclusive ? price : price + gst;

                      return (
                        <tr key={product.id}>
                          <td><strong>{product.name}</strong></td>
                          <td>{product.code}</td>
                          <td>{money(price)}</td>
                          <td>{rate}%</td>
                          <td>{inclusive ? "Inclusive" : "Exclusive"}</td>
                          <td>{money(gst)}</td>
                          <td><strong>{money(finalPrice)}</strong></td>
                          <td>
                            <span className={`status-badge ${product.is_active ? "is-active" : "is-inactive"}`}>
                              {product.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {activeModule === "orders" && (
        <>
          <header className="page-header">
            <div>
              <p className="eyebrow">ORDER MANAGEMENT</p>
              <h1>Create Order</h1>
              <p className="subtitle">Select a customer, add products, and review GST totals</p>
            </div>
          </header>

          {error && <div className="notice notice-error">{error}</div>}
          {success && <div className="notice notice-success">{success}</div>}

          <form className="order-card" onSubmit={createOrder}>
            <label className="order-customer-field">
              Customer *
              <select
                value={selectedCustomer}
                onChange={(event) => setSelectedCustomer(event.target.value)}
                required
              >
                <option value="">Select a customer</option>
                {activeCustomers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name} — {customer.phone}
                  </option>
                ))}
              </select>
            </label>

            {activeCustomers.length === 0 && (
              <p className="form-help">
                Active customers load nahi hue. Customer tab check karo ya pehle customer add karo.
              </p>
            )}

            <div className="order-lines-heading">
              <h2>Products</h2>
              <button
                type="button"
                className="button button-secondary"
                onClick={addOrderLine}
              >
                ＋ Add product row
              </button>
            </div>

            <div className="order-lines">
              {orderLines.map((line, index) => {
                const selectedProduct = products.find(
                  (product) => String(product.id) === String(line.product)
                );

                return (
                  <div className="order-line" key={index}>
                    <label>
                      Product *
                      <select
                        value={line.product}
                        onChange={(event) =>
                          updateOrderLine(index, "product", event.target.value)
                        }
                        required
                      >
                        <option value="">Select a product</option>
                        {activeProducts.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name} ({product.code}) — {money(product.price)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Quantity *
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={line.quantity}
                        onChange={(event) =>
                          updateOrderLine(index, "quantity", event.target.value)
                        }
                        required
                      />
                    </label>

                    <div className="order-line-info">
                      {selectedProduct
                        ? `${selectedProduct.gst_rate}% GST · ${selectedProduct.gst_type}`
                        : "Choose product"}
                    </div>

                    <button
                      type="button"
                      className="remove-line-button"
                      onClick={() => removeOrderLine(index)}
                      disabled={orderLines.length === 1}
                      aria-label="Remove product row"
                      title="Remove product"
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>

            <section className="discount-panel">
              <h2>Extra discount</h2>
              <div className="discount-fields">
                <label>
                  Discount amount (₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discountAmount}
                    onChange={(event) => setDiscountAmount(event.target.value)}
                    placeholder="0.00"
                  />
                </label>
                <label>
                  Reason / note
                  <input
                    value={discountNote}
                    onChange={(event) => setDiscountNote(event.target.value)}
                    placeholder="Reason for discount"
                    required={Number(discountAmount) > 0}
                  />
                </label>
              </div>
            </section>

            <section className="order-summary">
              <div><span>Taxable subtotal</span><strong>{money(orderTotals.subtotal)}</strong></div>
              <div><span>GST total</span><strong>{money(orderTotals.gstTotal)}</strong></div>
              <div><span>Total before discount</span><strong>{money(orderTotals.beforeDiscount)}</strong></div>
              <div><span>Extra discount</span><strong>− {money(orderTotals.discount)}</strong></div>
              <div className="grand-total"><span>Order total</span><strong>{money(orderTotals.total)}</strong></div>
              <p className="form-help">
                Yeh preview hai; final GST aur total backend calculate karke save karega.
              </p>
            </section>

            <footer className="order-footer">
              <button
                className="button button-primary"
                type="submit"
                disabled={orderSaving || productsLoading || activeCustomers.length === 0}
              >
                {orderSaving ? "Creating order..." : "Create Order"}
              </button>
            </footer>
          </form>

          {lastOrder && (
            <section className="order-created-card">
              <h2>Order saved</h2>
              <p>Order ID: <strong>{lastOrder.id}</strong></p>
              <p>Customer ID: <strong>{lastOrder.customer}</strong></p>
              <p>Final total: <strong>{money(lastOrder.total_amount)}</strong></p>
            </section>
          )}
        </>
      )}

      {customerModalOpen && (
        <div className="modal-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setCustomerModalOpen(false);
        }}>
          <section className="modal-card" role="dialog" aria-modal="true">
            <header className="modal-header">
              <h2>{editingCustomer ? "Edit Customer" : "Add Customer"}</h2>
              <button className="close-button" onClick={() => setCustomerModalOpen(false)}>×</button>
            </header>

            <form className="modal-form" onSubmit={saveCustomer}>
              <div className="form-grid">
                <label>Name *
                  <input name="name" value={customerForm.name} onChange={handleCustomerChange} required />
                </label>
                <label>Mobile *
                  <input
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength="10"
                    value={customerForm.phone}
                    onChange={handleCustomerChange}
                    required
                  />
                </label>
                <label className="full-width">Email
                  <input name="email" type="email" value={customerForm.email} onChange={handleCustomerChange} />
                </label>
                <label>Gender
                  <select name="gender" value={customerForm.gender} onChange={handleCustomerChange}>
                    <option value="">Select...</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label>Date of birth
                  <input name="date_of_birth" type="date" value={customerForm.date_of_birth} onChange={handleCustomerChange} />
                </label>
                <label className="full-width">Notes
                  <textarea name="notes" rows="3" value={customerForm.notes} onChange={handleCustomerChange} />
                </label>
              </div>

              <footer className="modal-footer">
                <button type="button" className="button button-secondary" onClick={() => setCustomerModalOpen(false)}>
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

      {productModalOpen && (
        <div className="modal-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setProductModalOpen(false);
        }}>
          <section className="modal-card" role="dialog" aria-modal="true">
            <header className="modal-header">
              <h2>Add Product</h2>
              <button className="close-button" onClick={() => setProductModalOpen(false)}>×</button>
            </header>

            <form className="modal-form" onSubmit={saveProduct}>
              <div className="form-grid">
                <label>Product name *
                  <input name="name" value={productForm.name} onChange={handleProductChange} required />
                </label>
                <label>Product code *
                  <input name="code" value={productForm.code} onChange={handleProductChange} required />
                </label>
                <label>Price (₹) *
                  <input
                    name="price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={productForm.price}
                    onChange={handleProductChange}
                    required
                  />
                </label>
                <label>GST rate (%) *
                  <input
                    name="gst_rate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={productForm.gst_rate}
                    onChange={handleProductChange}
                    required
                  />
                </label>
                <label className="full-width">GST type *
                  <select name="gst_type" value={productForm.gst_type} onChange={handleProductChange}>
                    <option value="exclusive">Exclusive — GST added to price</option>
                    <option value="inclusive">Inclusive — GST included in price</option>
                  </select>
                </label>
              </div>

              <footer className="modal-footer">
                <button type="button" className="button button-secondary" onClick={() => setProductModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary">
                  Create Product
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