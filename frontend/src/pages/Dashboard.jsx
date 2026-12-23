import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Clock,
  Info,
  Package,
  ScanLine,
  ShieldCheck
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';
import { apiRequest } from '../services/api';
import { PageTransition, StaggerGroup, StaggerItem } from '../components/MotionPrimitives';
import './Dashboard.css';

const Dashboard = () => {
  const [inventory, setInventory] = useState([]);
  const [scanHistory, setScanHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');

  useEffect(() => {
    let active = true;

    const loadDashboardData = async () => {
      try {
        const [invResult, histResult] = await Promise.allSettled([
          apiRequest('/api/inventory'),
          apiRequest('/api/analysis/history')
        ]);

        if (!active) return;

        if (invResult.status === 'fulfilled') {
          setInventory(Array.isArray(invResult.value) ? invResult.value : []);
        } else {
          setError(invResult.reason?.message || 'Unable to load dashboard telemetry.');
        }

        if (histResult.status === 'fulfilled') {
          setScanHistory(Array.isArray(histResult.value) ? histResult.value : []);
          setHistoryError('');
        } else {
          setScanHistory([]);
          setHistoryError(histResult.reason?.message || 'Unable to retrieve scan history.');
        }
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Unable to load dashboard telemetry.');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDashboardData();
    return () => {
      active = false;
    };
  }, []);

  let fresh = 0;
  let warning = 0;
  let spoiled = 0;

  inventory.forEach((item) => {
    const status = (item.status || '').toLowerCase();
    if (status === 'fresh') fresh++;
    else if (status === 'near expiry' || status === 'warning') warning++;
    else spoiled++;
  });

  const stats = {
    total: inventory.length,
    fresh,
    warning,
    spoiled
  };

  const pieData = [
    { name: 'Fresh', value: stats.fresh, color: '#1d7448' },
    { name: 'Near Expiry', value: stats.warning, color: '#b56c08' },
    { name: 'Spoiled', value: stats.spoiled, color: '#b63327' }
  ].filter((d) => d.value > 0);

  const categoryData = inventory.reduce((acc, item) => {
    const cat = item.category || 'Uncategorized';
    const existing = acc.find((x) => x.category === cat);
    const score = Number(item.score) || 0;
    if (existing) {
      existing.count += 1;
      existing.avgScore = Math.round(
        (existing.avgScore * (existing.count - 1) + score) / existing.count
      );
    } else {
      acc.push({ category: cat, count: 1, avgScore: Math.round(score) });
    }
    return acc;
  }, []);

  const healthRate =
    stats.total > 0 ? Math.round((stats.fresh / stats.total) * 100) : 0;

  if (loading) {
    return (
      <div className="dashboard-loading">
        Loading inventory and freshness analytics...
      </div>
    );
  }

  return (
    <PageTransition className="dashboard-wrap">
      {error && (
        <div className="alert-banner alert-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Summary Cards */}
      <StaggerGroup className="kpi-grid">
        <StaggerItem>
          <div className="surface-card kpi-card">
            <div className="kpi-icon kpi-icon-neutral">
              <Package size={20} />
            </div>
            <div>
              <span className="kpi-label">Tracked Batches</span>
              <strong className="kpi-value font-mono">{stats.total}</strong>
            </div>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="surface-card kpi-card">
            <div className="kpi-icon kpi-icon-fresh">
              <ShieldCheck size={20} />
            </div>
            <div>
              <span className="kpi-label">Fresh Items</span>
              <strong className="kpi-value font-mono">{stats.fresh}</strong>
            </div>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="surface-card kpi-card">
            <div className="kpi-icon kpi-icon-warning">
              <Activity size={20} />
            </div>
            <div>
              <span className="kpi-label">Near Expiry</span>
              <strong className="kpi-value font-mono">{stats.warning}</strong>
            </div>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="surface-card kpi-card">
            <div className="kpi-icon kpi-icon-spoiled">
              <AlertTriangle size={20} />
            </div>
            <div>
              <span className="kpi-label">Spoiled</span>
              <strong className="kpi-value font-mono">{stats.spoiled}</strong>
            </div>
          </div>
        </StaggerItem>
      </StaggerGroup>

      {/* Charts */}
      <div className="charts-grid">
        <section className="surface-card chart-panel">
          <div className="panel-header">
            <h3>Freshness Distribution</h3>
            <span className="panel-meta">By current inventory status</span>
          </div>

          {pieData.length > 0 ? (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={96}
                    paddingAngle={3}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid rgba(26,36,31,0.12)',
                      borderRadius: '10px',
                      color: '#1a241f'
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-chart">No inventory data available yet.</div>
          )}
        </section>

        <section className="surface-card chart-panel">
          <div className="panel-header">
            <h3>Average Score by Category</h3>
            <span className="panel-meta">Mean freshness percentage</span>
          </div>

          {categoryData.length > 0 ? (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={categoryData}>
                  <XAxis dataKey="category" stroke="#526058" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="#526058" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid rgba(26,36,31,0.12)',
                      borderRadius: '10px',
                      color: '#1a241f'
                    }}
                    cursor={{ fill: 'rgba(34, 107, 71, 0.06)' }}
                  />
                  <Bar
                    dataKey="avgScore"
                    name="Avg Freshness %"
                    fill="#226b47"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-chart">No category scores recorded yet.</div>
          )}
        </section>
      </div>

      {/* Operational Insights & Recent Scans */}
      <div className="bottom-grid">
        <section className="surface-card insights-panel">
          <div className="insights-title-row">
            <Info size={19} className="insights-icon" />
            <h3>Operational Quality Summary</h3>
          </div>
          <ul className="insights-list">
            <li>
              <strong>{stats.warning}</strong>{' '}
              {stats.warning === 1 ? 'item is' : 'items are'} nearing expiration and should be
              prioritized for immediate dispatch or processing.
            </li>
            <li>
              <strong>{stats.spoiled}</strong>{' '}
              {stats.spoiled === 1 ? 'item has' : 'items have'} reached spoilage and should be
              isolated for composting or biogas disposal.
            </li>
            <li>
              Overall batch health is currently at{' '}
              <strong className="font-mono">{healthRate}%</strong> optimal freshness across{' '}
              <strong className="font-mono">{stats.total}</strong> tracked items.
            </li>
          </ul>
          <div className="insights-actions">
            <Link to="/scanner" className="btn btn-primary">
              <ScanLine size={16} /> Run New Inspection
            </Link>
            <Link to="/inventory" className="btn btn-secondary">
              View Inventory <ArrowRight size={16} />
            </Link>
          </div>
        </section>

        <section className="surface-card history-panel">
          <div className="panel-header">
            <h3>Recent ML Scan History</h3>
            <span className="panel-meta">Latest logged classifications</span>
          </div>

          {historyError ? (
            <div className="alert-banner alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{historyError}</span>
            </div>
          ) : scanHistory.length > 0 ? (
            <div className="history-list">
              {scanHistory.slice(0, 5).map((scan) => {
                const badgeClass = (scan.freshness_category || 'fresh')
                  .toLowerCase()
                  .replace(/\s+/g, '-');
                return (
                  <div key={scan._id} className="history-row">
                    <div>
                      <strong>{scan.food_name}</strong>
                      <div className="history-meta">
                        <Clock size={12} />
                        <span>
                          {scan.created_at
                            ? new Date(scan.created_at).toLocaleString()
                            : 'Recent'}
                        </span>
                      </div>
                    </div>
                    <div className="history-right">
                      <span className="font-mono history-score">
                        {scan.freshness_score}%
                      </span>
                      <span className={`status-badge status-${badgeClass}`}>
                        {scan.freshness_category}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-history">
              <p>
                No persisted scan history records yet. Run an inspection in the Freshness
                Scanner to log results.
              </p>
              <Link to="/scanner" className="btn btn-secondary">
                Open Scanner
              </Link>
            </div>
          )}
        </section>
      </div>
    </PageTransition>
  );
};

export default Dashboard;
