import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Plus, Search, Trash2 } from 'lucide-react';
import { apiRequest } from '../services/api';
import { PageTransition } from '../components/MotionPrimitives';
import './Inventory.css';

const Inventory = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let active = true;
    const fetchInventory = async () => {
      try {
        const data = await apiRequest('/api/inventory');
        if (active) setItems(Array.isArray(data) ? data : []);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load inventory.');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchInventory();
    return () => {
      active = false;
    };
  }, []);

  const handleDelete = async (id) => {
    setDeletingId(id);
    setError('');
    try {
      await apiRequest(`/api/inventory/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((item) => item._id !== id));
    } catch (err) {
      setError(err.message || 'Unable to delete item.');
    } finally {
      setDeletingId(null);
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

          <Link to="/scanner" className="btn btn-primary">
            <Plus size={17} /> Scan New Item
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert-banner alert-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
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
                              style={{ width: `${score}%`, backgroundColor: barColor }}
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
                        <button
                          type="button"
                          className="btn-icon-delete"
                          onClick={() => handleDelete(item._id)}
                          disabled={deletingId === item._id}
                          title="Remove from inventory"
                          aria-label={`Delete ${item.name}`}
                        >
                          <Trash2 size={16} />
                        </button>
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
    </PageTransition>
  );
};

export default Inventory;
