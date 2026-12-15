import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import './Visitor.css';
import {
  FaSearch,
  FaUserCheck,
  FaClock,
  FaHistory,
  FaBan
} from 'react-icons/fa';

function Visitor({ residentId }) {
  const [visitors, setVisitors] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const getAuthConfig = () => {
    const token = sessionStorage.getItem('token');
    return {
      headers: {
        Authorization: `Bearer ${token}`
      }
    };
  };

  const fetchVisitors = async () => {
    if (!residentId) {
      setLoading(false);
      setErrorMsg('Resident information is unavailable.');
      return;
    }

    try {
      setLoading(true);
      setErrorMsg('');

      const response = await axios.get(
        `http://localhost:5000/api/resident/${residentId}/visitor_logs`,
        getAuthConfig()
      );

      setVisitors(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error('Error fetching visitors:', error);
      setErrorMsg(
        error.response?.data?.message ||
          error.response?.data?.error ||
          'Unable to load visitor history.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVisitors();
  }, [residentId]);

  // Client-side filtering for Tabs, Category, and Search
  const filteredVisitors = useMemo(() => {
    return visitors.filter((v) => {
      const status = (v.status || '').toLowerCase();
      const type = (v.type || 'Guest').toLowerCase();
      const query = searchQuery.trim().toLowerCase();

      // 1. Tab Filtering
      if (activeTab === 'inside') {
        // Inside Now: Approved and hasn't exited yet
        if (!(status === 'approved' && !v.exitTime)) return false;
      } else if (activeTab === 'Pending') {
        if (status !== 'pending' && status !== 'expected') return false;
      } else if (activeTab === 'Denied') {
        if (status !== 'denied' && status !== 'rejected' && status !== 'blocked') {
          return false;
        }
      }

      // 2. Category Filtering
      if (categoryFilter !== 'all') {
        if (type !== categoryFilter.toLowerCase()) return false;
      }

      // 3. Search Filtering (Name, Phone, Vehicle, or Gate)
      if (query) {
        const matchesName = (v.visName || '').toLowerCase().includes(query);
        const matchesPhone = (v.phone || '').toLowerCase().includes(query);
        const matchesVehicle = (v.vehicleNumber || v.vehicle || '')
          .toLowerCase()
          .includes(query);
        const matchesGate = (v.entryGate || '').toLowerCase().includes(query);

        if (!matchesName && !matchesPhone && !matchesVehicle && !matchesGate) {
          return false;
        }
      }

      return true;
    });
  }, [visitors, activeTab, categoryFilter, searchQuery]);

  const handleCheckIn = async (id) => {
    try {
      await axios.patch(
        `http://localhost:5000/api/visitors/${id}/entry`,
        {},
        getAuthConfig()
      );
      await fetchVisitors();
    } catch (error) {
      console.error('Error marking check-in:', error);
      setErrorMsg(
        error.response?.data?.message || 'Unable to mark visitor entry.'
      );
    }
  };

  const handleCheckOut = async (id) => {
    try {
      await axios.patch(
        `http://localhost:5000/api/visitors/${id}/exit`,
        {},
        getAuthConfig()
      );
      await fetchVisitors();
    } catch (error) {
      console.error('Error marking check-out:', error);
      setErrorMsg(
        error.response?.data?.message || 'Unable to mark visitor exit.'
      );
    }
  };

  const formatDateTime = (dt) => {
    if (!dt) return '--:--';
    return new Date(dt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="visitor-container">
      <div className="visitors-tabs">
        <button
          className={activeTab === 'all' ? 'tab-btn-active' : 'tab-btn'}
          onClick={() => setActiveTab('all')}
        >
          <FaHistory /> All Logs
        </button>

        <button
          className={activeTab === 'inside' ? 'tab-btn-active' : 'tab-btn'}
          onClick={() => setActiveTab('inside')}
        >
          <FaUserCheck /> Inside Now
        </button>

        <button
          className={activeTab === 'Pending' ? 'tab-btn-active' : 'tab-btn'}
          onClick={() => setActiveTab('Pending')}
        >
          <FaClock /> Expected / Pending
        </button>

        <button
          className={activeTab === 'Denied' ? 'tab-btn-active' : 'tab-btn'}
          onClick={() => setActiveTab('Denied')}
        >
          <FaBan /> Blocked/Denied
        </button>
      </div>

      <div className="filter-bar">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="search-box"
        >
          <FaSearch className="search-icon" />
          <input
            type="text"
            placeholder="Search by Name, Phone or Vehicle..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </form>

        <select
          className="category-select"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">All Categories</option>
          <option value="Guest">Guest</option>
          <option value="Delivery">Delivery</option>
          <option value="Cab">Cab</option>
          <option value="Service">Service</option>
        </select>
      </div>

      <div className="table-card">
        {loading ? (
          <div className="loading-state">Loading Visitors History...</div>
        ) : errorMsg ? (
          <div className="empty-state">{errorMsg}</div>
        ) : filteredVisitors.length === 0 ? (
          <div className="empty-state">No Visitors Found</div>
        ) : (
          <table className="visitors-table">
            <thead>
              <tr>
                <th>Visitors</th>
                <th>Category</th>
                <th>Date</th>
                <th>Entry Time</th>
                <th>Exit Time</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredVisitors.map((v) => {
                const statusLower = (v.status || 'Pending').toLowerCase();

                return (
                  <tr key={v.id}>
                    <td>
                      <div className="visitor-info-cell">
                        <span className="avatar-circle">
                          {(v.visName || 'V').charAt(0).toUpperCase()}
                        </span>

                        <div>
                          <strong>{v.visName}</strong>
                          <small>{v.phone || v.entryGate}</small>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span
                        className={`category-tag ${(
                          v.type || 'Guest'
                        ).toLowerCase()}`}
                      >
                        {v.type || 'Guest'}
                      </span>
                    </td>

                    <td>
                      {v.createdAt
                        ? new Date(v.createdAt).toLocaleDateString()
                        : '--'}
                    </td>

                    <td>{formatDateTime(v.entryTime)}</td>

                    <td>{formatDateTime(v.exitTime)}</td>

                    <td>
                      <span
                        className={`status-badge ${statusLower.replace(
                          /\s+/g,
                          '-'
                        )}`}
                      >
                        {v.status || 'Pending'}
                      </span>
                    </td>

                    <td>
                      {(statusLower === 'pending' ||
                        statusLower === 'expected') && (
                        <button
                          onClick={() => handleCheckIn(v.id)}
                          className="action-btn checkin-btn"
                        >
                          Check In
                        </button>
                      )}

                      {statusLower === 'approved' && !v.exitTime && (
                        <button
                          onClick={() => handleCheckOut(v.id)}
                          className="action-btn checkout-btn"
                        >
                          Check Out
                        </button>
                      )}

                      {(v.exitTime || statusLower === 'exited') && (
                        <span className="completed-lbl">Completed</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default Visitor;