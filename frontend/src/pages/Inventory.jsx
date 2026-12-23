import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Pencil, Plus, ScanLine, Search, Trash2, X } from 'lucide-react';
import { apiRequest } from '../services/api';
import { PageTransition } from '../components/MotionPrimitives';
import './Inventory.css';

const EMPTY_FORM = {
  name: '',
  category: '',
  score: '90',
  status: 'Fresh',
  shelfLife: '',
  recommendation: ''
};

const Inventory = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Add / Edit modal state
  const [modalMode, setModalMode] = useState(null); // 'add' | 'edit' | null
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchInventory = useCallback(async () => {
    try {
      const data = await apiRequest('/api/inventory');
      setItems(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load inventory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  const openAddModal = () => {
    setFormData(EMPTY_FORM);
    setFormError('');
    setEditingId(null);
    setModalMode('add');
  };

  const openEditModal = (item) => {
    setFormData({
      name: item.name || '',
      category: item.category || '',
      score: item.score !== undefined && item.score !== null ? String(item.score) : '100',
      status: item.status || 'Fresh',
      shelfLife: item.shelfLife || '',
      recommendation: item.recommendation || ''
    });
    setFormError('');
    setEditingId(item._id);
    setModalMode('edit');
  };

  const closeFormModal = () => {
    if (submitting) return;
    setModalMode(null);
    setEditingId(null);
    setFormError('');
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');

    const trimmedName = formData.name.trim();
    const trimmedCategory = formData.category.trim();
    const parsedScore = Number(formData.score);

    if (!trimmedName) {
      setFormError('Produce name is required.');
      return;
    }
    if (!trimmedCategory) {
      setFormError('Category is required.');
      return;
    }
    if (formData.score === '' || !Number.isFinite(parsedScore) || parsedScore < 0 || parsedScore > 100) {
      setFormError('Freshness score must be a number between 0 and 100.');
      return;
    }

    const payload = {
      name: trimmedName,
      category: trimmedCategory,
      score: parsedScore,
      status: formData.status,
      shelfLife: formData.shelfLife.trim(),
      recommendation: formData.recommendation.trim()
    };

    setSubmitting(true);
    try {
      if (modalMode === 'add') {
        await apiRequest('/api/inventory', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        setSuccessMsg('Inventory item added.');
      } else if (modalMode === 'edit' && editingId) {
        await apiRequest(`/api/inventory/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        setSuccessMsg('Inventory item updated.');
      }
      setModalMode(null);
      setEditingId(null);
      await fetchInventory();
    } catch (err) {
      setFormError(err.message || 'Unable to save inventory item.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setSuccessMsg('');

    try {
      await apiRequest(`/api/inventory/${deleteTarget._id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setSuccessMsg('Inventory item deleted.');
      await fetchInventory();
    } catch (err) {
      setError(err.message || 'Unable to delete item.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const filteredItems = items.filter((item) => {
    const matchesSearch = (item.name || '')
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const itemStatus = (item.status || '').toUpperCase();
    const matchesFilter =
      statusFilter === 'All' || itemStatus === statusFilter.toUpperCase();
    return matchesSearch && matchesFilter;
  });

  return (
    <PageTransition className="inventory-wrap">
      <div className="inventory-toolbar">
        <div className="search-wrap input-wrap">
          <Search size={18} className="input-icon-left" />
          <input
            type="text"
            placeholder="Search produce batches..."
            className="field-input has-icon"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search inventory"
          />
        </div>

        <div className="toolbar-actions">
          <select
            className="field-input filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="All">All Statuses</option>
            <option value="FRESH">Fresh Only</option>
            <option value="NEAR EXPIRY">Near Expiry</option>
            <option value="SPOILED">Spoiled Only</option>
          </select>

          <button type="button" className="btn btn-primary" onClick={openAddModal}>
            <Plus size={17} /> Add Inventory
          </button>

          <Link to="/scanner" className="btn btn-secondary">
            <ScanLine size={17} /> Scan New Item
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert-banner alert-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="alert-banner alert-success" role="status">
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="surface-card inventory-table-card">
        {loading ? (
          <div className="inventory-empty">Loading inventory ledger...</div>
        ) : filteredItems.length > 0 ? (
          <div className="table-scroll">
            <table className="inv-table">
              <thead>
                <tr>
                  <th>Produce</th>
                  <th>Category</th>
                  <th>Freshness Score</th>
                  <th>Status</th>
                  <th>Shelf Life</th>
                  <th>Recommendation</th>
                  <th aria-label="Actions"></th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const statusClass = (item.status || 'fresh')
                    .toLowerCase()
                    .replace(/\s+/g, '-');
                  const score = Number(item.score) || 0;
                  const barColor =
                    score > 70
                      ? 'var(--status-fresh)'
                      : score > 30
                      ? 'var(--status-warning)'
                      : 'var(--status-spoiled)';

                  return (
                    <tr key={item._id}>
                      <td>
                        <strong>{item.name}</strong>
                      </td>
                      <td className="muted-cell">{item.category}</td>
                      <td>
                        <div className="score-cell">
                          <div className="score-track">
                            <div
                              className="score-fill"
                              style={{ width: `${Math.min(100, Math.max(0, score))}%`, backgroundColor: barColor }}
                            />
                          </div>
                          <span className="font-mono score-num">{score}%</span>
                        </div>
                      </td>
                      <td>
                        <span className={`status-badge status-${statusClass}`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="muted-cell">{item.shelfLife || 'N/A'}</td>
                      <td className="rec-cell">{item.recommendation || '—'}</td>
                      <td className="action-cell">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn-icon-edit"
                            onClick={() => openEditModal(item)}
                            title="Edit item"
                            aria-label={`Edit ${item.name}`}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon-delete"
                            onClick={() => setDeleteTarget(item)}
                            title="Remove from inventory"
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="inventory-empty">
            No items match your current search or filter.
          </div>
        )}
      </div>

      {/* Add / Edit Inventory Modal */}
      {modalMode && (
        <div className="inv-modal-backdrop" role="presentation" onClick={closeFormModal}>
          <div
            className="surface-card inv-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inv-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="inv-modal-header">
              <h2 id="inv-modal-title">
                {modalMode === 'add' ? 'Add Inventory Item' : 'Edit Inventory Item'}
              </h2>
              <button
                type="button"
                className="inv-modal-close"
                onClick={closeFormModal}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div className="alert-banner alert-error" role="alert">
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="inv-modal-form" noValidate>
              <div className="inv-form-grid">
                <div className="field-group">
                  <label htmlFor="inv-name" className="field-label">Produce Name *</label>
                  <input
                    id="inv-name"
                    type="text"
                    className="field-input"
                    placeholder="e.g. Organic Apple"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="inv-category" className="field-label">Category *</label>
                  <input
                    id="inv-category"
                    type="text"
                    className="field-input"
                    placeholder="e.g. Fruits, Vegetables, Produce"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    required
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="inv-score" className="field-label">Freshness Score (0–100) *</label>
                  <input
                    id="inv-score"
                    type="number"
                    min="0"
                    max="100"
                    className="field-input"
                    value={formData.score}
                    onChange={(e) => setFormData({ ...formData, score: e.target.value })}
                    required
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="inv-status" className="field-label">Status</label>
                  <select
                    id="inv-status"
                    className="field-input"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="Fresh">Fresh</option>
                    <option value="Near Expiry">Near Expiry</option>
                    <option value="Spoiled">Spoiled</option>
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="inv-shelflife" className="field-label">Estimated Shelf Life</label>
                <input
                  id="inv-shelflife"
                  type="text"
                  className="field-input"
                  placeholder="e.g. 14–21 Days"
                  value={formData.shelfLife}
                  onChange={(e) => setFormData({ ...formData, shelfLife: e.target.value })}
                />
              </div>

              <div className="field-group">
                <label htmlFor="inv-rec" className="field-label">Storage / Disposal Recommendation</label>
                <input
                  id="inv-rec"
                  type="text"
                  className="field-input"
                  placeholder="e.g. Store in refrigerator crisper drawer"
                  value={formData.recommendation}
                  onChange={(e) => setFormData({ ...formData, recommendation: e.target.value })}
                />
              </div>

              <div className="inv-modal-actions">
                <button type="button" className="btn btn-secondary" onClick={closeFormModal} disabled={submitting}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting
                    ? 'Saving...'
                    : modalMode === 'add'
                    ? 'Add Item'
                    : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="inv-modal-backdrop"
          role="presentation"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="surface-card inv-modal inv-modal-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="inv-modal-header">
              <h2 id="delete-modal-title">Confirm Deletion</h2>
              <button
                type="button"
                className="inv-modal-close"
                onClick={() => !deleting && setDeleteTarget(null)}
                aria-label="Close confirmation"
              >
                <X size={18} />
              </button>
            </div>
            <p className="delete-confirm-text">
              Are you sure you want to remove <strong>{deleteTarget.name}</strong> from your
              inventory ledger? This action cannot be undone.
            </p>
            <div className="inv-modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger-soft"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageTransition>
  );
};

export default Inventory;
