'use client';

import { useEffect, useState, useCallback } from 'react';
import { BarChart3, Eye, Users, Clock, Monitor, Smartphone, Tablet, RefreshCw } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';

interface AnalyticsData {
  total_views: number;
  unique_viewers: number;
  avg_duration: number;
  views_by_day: Array<{ date: string; count: number }>;
  top_documents: Array<{ slug: string; type: string; views: number; avgDuration: number }>;
  recent_views: Array<{
    id: string;
    document_type: string;
    slug: string;
    viewer_ip: string;
    device_type: string;
    duration_seconds: number;
    sections_viewed: string[];
    viewed_at: string;
  }>;
  period: string;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return sec > 0 ? `${min}m ${sec}s` : `${min}m`;
}

function DeviceIcon({ type }: { type: string }) {
  if (type === 'mobile') return <Smartphone size={14} />;
  if (type === 'tablet') return <Tablet size={14} />;
  return <Monitor size={14} />;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('30d');
  const [docFilter, setDocFilter] = useState('');

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ period });
      if (docFilter) params.set('document_type', docFilter);
      const res = await fetch(`/api/analytics?${params}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [period, docFilter]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const metricClass = 'bg-white border border-gray-100 shadow-sm rounded-xl p-5';

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader />

      <main className="max-w-6xl mx-auto px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <BarChart3 size={20} className="text-[var(--gold)]" />
            <h1 className="text-xl font-bold text-gray-900">Analytics</h1>
          </div>
          <div className="flex items-center gap-3">
            {/* Period selector */}
            <div className="flex bg-white border border-gray-200 rounded-lg overflow-hidden">
              {['7d', '30d', '90d'].map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                    period === p
                      ? 'bg-[var(--gold)] text-[var(--navy)]'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {p === '7d' ? '7 Days' : p === '30d' ? '30 Days' : '90 Days'}
                </button>
              ))}
            </div>
            {/* Document type filter */}
            <select
              value={docFilter}
              onChange={(e) => setDocFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-gray-200 rounded-lg text-gray-600"
            >
              <option value="">All Types</option>
              <option value="proposal">Proposals</option>
              <option value="contract">Contracts</option>
              <option value="report">Reports</option>
            </select>
            <button
              onClick={fetchAnalytics}
              className="p-1.5 text-gray-400 hover:text-gray-900 transition-colors"
              title="Refresh"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>

        {loading && !data ? (
          <div className="text-gray-500 text-center py-20">Loading analytics...</div>
        ) : data ? (
          <div className="space-y-6">
            {/* Top-level metrics */}
            <div className="grid grid-cols-4 gap-4">
              <div className={metricClass}>
                <div className="flex items-center gap-2 text-gray-500 text-xs mb-2">
                  <Eye size={14} />
                  Total Views
                </div>
                <p className="text-2xl font-bold text-gray-900">{data.total_views}</p>
              </div>
              <div className={metricClass}>
                <div className="flex items-center gap-2 text-gray-500 text-xs mb-2">
                  <Users size={14} />
                  Unique Viewers
                </div>
                <p className="text-2xl font-bold text-gray-900">{data.unique_viewers}</p>
              </div>
              <div className={metricClass}>
                <div className="flex items-center gap-2 text-gray-500 text-xs mb-2">
                  <Clock size={14} />
                  Avg. Time on Page
                </div>
                <p className="text-2xl font-bold text-gray-900">{formatDuration(data.avg_duration)}</p>
              </div>
              <div className={metricClass}>
                <div className="flex items-center gap-2 text-gray-500 text-xs mb-2">
                  <BarChart3 size={14} />
                  Most Viewed
                </div>
                <p className="text-lg font-bold text-gray-900 truncate">
                  {data.top_documents[0]?.slug || '—'}
                </p>
              </div>
            </div>

            {/* Views over time chart */}
            <div className="bg-white border border-gray-100 shadow-sm rounded-xl p-5">
              <h2 className="text-sm font-bold text-gray-900 mb-4">Views Over Time</h2>
              <div className="flex items-end gap-1 h-32">
                {data.views_by_day.map(({ date, count }) => {
                  const maxCount = Math.max(...data.views_by_day.map((d) => d.count), 1);
                  const height = count > 0 ? Math.max((count / maxCount) * 100, 4) : 2;
                  return (
                    <div
                      key={date}
                      className="flex-1 group relative"
                      title={`${date}: ${count} views`}
                    >
                      <div
                        className="w-full bg-[var(--gold)]/70 hover:bg-[var(--gold)] rounded-t transition-colors"
                        style={{ height: `${height}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between text-[10px] text-gray-400 mt-1">
                <span>{data.views_by_day[0]?.date}</span>
                <span>{data.views_by_day[data.views_by_day.length - 1]?.date}</span>
              </div>
            </div>

            {/* Top Documents */}
            {data.top_documents.length > 0 && (
              <div className="bg-white border border-gray-100 shadow-sm rounded-xl p-5">
                <h2 className="text-sm font-bold text-gray-900 mb-4">Top Documents</h2>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-500 text-xs border-b border-gray-100">
                      <th className="pb-2 font-medium">Document</th>
                      <th className="pb-2 font-medium">Type</th>
                      <th className="pb-2 font-medium text-right">Views</th>
                      <th className="pb-2 font-medium text-right">Avg Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.top_documents.map((doc) => (
                      <tr key={`${doc.type}:${doc.slug}`} className="border-b border-gray-50">
                        <td className="py-2 font-medium text-gray-900 truncate max-w-[200px]">{doc.slug}</td>
                        <td className="py-2">
                          <span className={`inline-block px-2 py-0.5 text-xs rounded-full ${
                            doc.type === 'proposal' ? 'bg-blue-50 text-blue-700' :
                            doc.type === 'contract' ? 'bg-green-50 text-green-700' :
                            'bg-purple-50 text-purple-700'
                          }`}>
                            {doc.type}
                          </span>
                        </td>
                        <td className="py-2 text-right text-gray-700">{doc.views}</td>
                        <td className="py-2 text-right text-gray-500">{formatDuration(doc.avgDuration)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Recent Views */}
            <div className="bg-white border border-gray-100 shadow-sm rounded-xl p-5">
              <h2 className="text-sm font-bold text-gray-900 mb-4">Recent Views</h2>
              {data.recent_views.length === 0 ? (
                <p className="text-gray-400 text-sm py-4 text-center">No views in this period</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-500 text-xs border-b border-gray-100">
                      <th className="pb-2 font-medium">Document</th>
                      <th className="pb-2 font-medium">Viewer</th>
                      <th className="pb-2 font-medium">Device</th>
                      <th className="pb-2 font-medium text-right">Duration</th>
                      <th className="pb-2 font-medium text-right">Sections</th>
                      <th className="pb-2 font-medium text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent_views.map((view) => (
                      <tr key={view.id} className="border-b border-gray-50">
                        <td className="py-2 font-medium text-gray-900 truncate max-w-[150px]">{view.slug}</td>
                        <td className="py-2 text-gray-500 text-xs font-mono">{view.viewer_ip}</td>
                        <td className="py-2">
                          <span className="flex items-center gap-1 text-gray-500">
                            <DeviceIcon type={view.device_type} />
                            <span className="text-xs">{view.device_type || '—'}</span>
                          </span>
                        </td>
                        <td className="py-2 text-right text-gray-700">{formatDuration(view.duration_seconds)}</td>
                        <td className="py-2 text-right text-gray-500">{view.sections_viewed?.length || 0}</td>
                        <td className="py-2 text-right text-gray-500 text-xs">
                          {new Date(view.viewed_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ) : (
          <div className="text-gray-500 text-center py-20">Failed to load analytics</div>
        )}
      </main>
    </div>
  );
}
