import { useEffect, useState, useRef } from 'react';
import { adminApi, transactionApi } from '../api';
import type { Transaction, User } from '../types';
import { useStore } from '../store';
import { format } from 'date-fns';
import * as echarts from 'echarts';

type TabType = 'overview' | 'breeding' | 'transactions' | 'mortality' | 'regional' | 'reports' | 'users' | 'pending';

const AdminDashboard = () => {
  const { user } = useStore();
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [breedingStats, setBreedingStats] = useState<any[]>([]);
  const [transactionTrend, setTransactionTrend] = useState<any[]>([]);
  const [mortalityStats, setMortalityStats] = useState<any[]>([]);
  const [regionalStats, setRegionalStats] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [pendingTransactions, setPendingTransactions] = useState<Transaction[]>([]);

  const breedingChartRef = useRef<HTMLDivElement>(null);
  const transactionChartRef = useRef<HTMLDivElement>(null);
  const mortalityChartRef = useRef<HTMLDivElement>(null);
  const regionalChartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadData();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'breeding' && breedingStats.length > 0 && breedingChartRef.current) {
      renderBreedingChart();
    }
    if (activeTab === 'transactions' && transactionTrend.length > 0 && transactionChartRef.current) {
      renderTransactionChart();
    }
    if (activeTab === 'mortality' && mortalityStats.length > 0 && mortalityChartRef.current) {
      renderMortalityChart();
    }
    if (activeTab === 'regional' && regionalStats.length > 0 && regionalChartRef.current) {
      renderRegionalChart();
    }
  }, [activeTab, breedingStats, transactionTrend, mortalityStats, regionalStats]);

  const loadData = async () => {
    setLoading(true);
    try {
      const promises: any[] = [];
      
      if (activeTab === 'overview') {
        promises.push(adminApi.getOverview());
      } else if (activeTab === 'breeding') {
        promises.push(adminApi.getBreedingStats());
      } else if (activeTab === 'transactions') {
        promises.push(adminApi.getTransactionTrend());
      } else if (activeTab === 'mortality') {
        promises.push(adminApi.getMortalityStats());
      } else if (activeTab === 'regional') {
        promises.push(adminApi.getRegionalStats());
      } else if (activeTab === 'reports') {
        promises.push(adminApi.getReports());
      } else if (activeTab === 'users') {
        promises.push(adminApi.getUsers());
      } else if (activeTab === 'pending') {
        promises.push(adminApi.getPendingTransactions());
      }

      const results = await Promise.all(promises);
      
      if (activeTab === 'overview') {
        setOverview(results[0].data);
      } else if (activeTab === 'breeding') {
        setBreedingStats(results[0].data);
      } else if (activeTab === 'transactions') {
        setTransactionTrend(results[0].data);
      } else if (activeTab === 'mortality') {
        setMortalityStats(results[0].data);
      } else if (activeTab === 'regional') {
        setRegionalStats(results[0].data);
      } else if (activeTab === 'reports') {
        setReports(results[0].data);
      } else if (activeTab === 'users') {
        setUsers(results[0].data);
      } else if (activeTab === 'pending') {
        setPendingTransactions(results[0].data);
      }
    } finally {
      setLoading(false);
    }
  };

  const renderBreedingChart = () => {
    if (!breedingChartRef.current) return;
    const chart = echarts.init(breedingChartRef.current);
    const breeds = breedingStats.map((s) => s.breed);
    const counts = breedingStats.map((s) => s.count);
    
    chart.setOption({
      title: { text: '各品种繁育数量对比', left: 'center' },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: breeds, axisLabel: { rotate: 45 } },
      yAxis: { type: 'value', name: '数量' },
      series: [
        {
          type: 'bar',
          data: counts,
          itemStyle: { color: '#10b981' },
          label: { show: true, position: 'top' },
        },
      ],
    });
  };

  const renderTransactionChart = () => {
    if (!transactionChartRef.current) return;
    const chart = echarts.init(transactionChartRef.current);
    const months = transactionTrend.map((t) => t.month);
    const volumes = transactionTrend.map((t) => t.volume);
    const amounts = transactionTrend.map((t) => t.amount);
    
    chart.setOption({
      title: { text: '交易量月度趋势', left: 'center' },
      tooltip: { trigger: 'axis' },
      legend: { data: ['交易笔数', '交易金额'], top: 30 },
      xAxis: { type: 'category', data: months },
      yAxis: [
        { type: 'value', name: '笔数' },
        { type: 'value', name: '金额(万元)', position: 'right' },
      ],
      series: [
        {
          name: '交易笔数',
          type: 'line',
          data: volumes,
          smooth: true,
          itemStyle: { color: '#10b981' },
        },
        {
          name: '交易金额',
          type: 'line',
          yAxisIndex: 1,
          data: amounts.map((a) => a / 10000),
          smooth: true,
          itemStyle: { color: '#f59e0b' },
        },
      ],
    });
  };

  const renderMortalityChart = () => {
    if (!mortalityChartRef.current) return;
    const chart = echarts.init(mortalityChartRef.current);
    const breeds = mortalityStats.map((m) => m.breed);
    const rates = mortalityStats.map((m) => m.rate);
    
    chart.setOption({
      title: { text: '各品种因病死亡率', left: 'center' },
      tooltip: { trigger: 'axis', formatter: '{b}: {c}%' },
      xAxis: { type: 'category', data: breeds, axisLabel: { rotate: 45 } },
      yAxis: { type: 'value', name: '死亡率(%)', max: 100 },
      series: [
        {
          type: 'bar',
          data: rates,
          itemStyle: {
            color: (params: any) => {
              const value = params.value;
              if (value > 20) return '#ef4444';
              if (value > 10) return '#f59e0b';
              return '#10b981';
            },
          },
          label: { show: true, position: 'top', formatter: '{c}%' },
        },
      ],
    });
  };

  const renderRegionalChart = () => {
    if (!regionalChartRef.current) return;
    const chart = echarts.init(regionalChartRef.current);
    const regions = regionalStats.map((r) => r.region);
    const orderCounts = regionalStats.map((r) => r.orderCount);
    const disputeRates = regionalStats.map((r) => r.disputeRate);
    const revenues = regionalStats.map((r) => r.revenue);
    
    chart.setOption({
      title: { text: '各区域服务订单热力图', left: 'center' },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      legend: { data: ['订单量', '纠纷率(%)', '收入(万元)'], top: 30 },
      xAxis: { type: 'category', data: regions, axisLabel: { rotate: 45 } },
      yAxis: [
        { type: 'value', name: '订单量' },
        { type: 'value', name: '纠纷率(%)', position: 'right', max: 10 },
      ],
      series: [
        {
          name: '订单量',
          type: 'bar',
          data: orderCounts,
          itemStyle: { color: '#10b981' },
        },
        {
          name: '纠纷率(%)',
          type: 'line',
          yAxisIndex: 1,
          data: disputeRates,
          itemStyle: { color: '#ef4444' },
        },
        {
          name: '收入(万元)',
          type: 'bar',
          data: revenues.map((r) => r / 10000),
          itemStyle: { color: '#f59e0b' },
        },
      ],
    });
  };

  const handleApproveTransaction = async (id: number) => {
    if (!confirm('确认批准此交易？')) return;
    try {
      await transactionApi.approveTransaction(id);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  const handleRejectTransaction = async (id: number) => {
    const note = prompt('请输入拒绝原因：');
    if (note === null) return;
    try {
      await transactionApi.rejectTransaction(id, note);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  const handleGenerateReport = async () => {
    if (!confirm('确认生成当月运营报告？')) return;
    try {
      await adminApi.generateReport();
      loadData();
      alert('报告生成成功！');
    } catch (err: any) {
      alert(err.response?.data?.error || '生成失败');
    }
  };

  const tabs = [
    { key: 'overview', label: '概览', icon: '📊' },
    { key: 'breeding', label: '繁育统计', icon: '🐾' },
    { key: 'transactions', label: '交易趋势', icon: '📈' },
    { key: 'mortality', label: '死亡率', icon: '💔' },
    { key: 'regional', label: '区域统计', icon: '🗺️' },
    { key: 'reports', label: '运营报告', icon: '📋' },
    { key: 'pending', label: '待审批', icon: '⏳' },
    { key: 'users', label: '用户管理', icon: '👥' },
  ];

  if (loading) {
    return <div className="flex items-center justify-center h-64">加载中...</div>;
  }

  const roleColors: Record<string, string> = {
    OWNER: 'bg-blue-100 text-blue-700',
    BREEDER: 'bg-green-100 text-green-700',
    VET: 'bg-purple-100 text-purple-700',
    ADMIN: 'bg-orange-100 text-orange-700',
  };

  const roleLabels: Record<string, string> = {
    OWNER: '宠物主人',
    BREEDER: '繁育员',
    VET: '兽医',
    ADMIN: '管理员',
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-gray-800">管理员看板</h2>
          <p className="text-gray-500 text-sm mt-1">平台运营数据统计与管理</p>
        </div>
        {activeTab === 'reports' && (
          <button
            onClick={handleGenerateReport}
            className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
          >
            + 生成报告
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as TabType)}
            className={`px-4 py-2 rounded-lg font-medium transition flex items-center gap-2 ${
              activeTab === tab.key
                ? 'bg-primary-500 text-white'
                : 'bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            <span>{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'overview' && overview && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">总用户数</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">{overview.totalUsers}</p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-2xl">
                👥
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">宠物总数</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">{overview.totalPets}</p>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center text-2xl">
                🐾
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">交易总额</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">¥{overview.totalTransactionAmount?.toLocaleString()}</p>
              </div>
              <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center text-2xl">
                💰
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">待审批交易</p>
                <p className="text-3xl font-bold text-orange-600 mt-2">{overview.pendingTransactions}</p>
              </div>
              <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center text-2xl">
                ⏳
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'breeding' && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div ref={breedingChartRef} style={{ height: '400px' }} />
        </div>
      )}

      {activeTab === 'transactions' && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div ref={transactionChartRef} style={{ height: '400px' }} />
        </div>
      )}

      {activeTab === 'mortality' && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div ref={mortalityChartRef} style={{ height: '400px' }} />
        </div>
      )}

      {activeTab === 'regional' && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div ref={regionalChartRef} style={{ height: '400px' }} />
        </div>
      )}

      {activeTab === 'reports' && (
        reports.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <div className="text-6xl mb-4">📋</div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">暂无运营报告</h3>
            <p className="text-gray-500 mb-6">每月1号系统自动生成运营报告</p>
            <button
              onClick={handleGenerateReport}
              className="px-6 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
            >
              手动生成
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map((report) => (
              <div key={report.id} className="bg-white rounded-xl shadow-sm p-5">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold text-gray-800">
                      {report.month} 月度运营报告
                    </h3>
                    <div className="grid grid-cols-3 gap-6 mt-4">
                      <div>
                        <p className="text-sm text-gray-500">服务订单量</p>
                        <p className="text-xl font-bold text-gray-800">{report.totalOrders}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500">医疗纠纷率</p>
                        <p className="text-xl font-bold text-orange-600">{report.disputeRate}%</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500">平台收入</p>
                        <p className="text-xl font-bold text-green-600">¥{report.totalRevenue?.toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-400">
                      生成时间：{format(new Date(report.createdAt), 'MM-dd HH:mm')}
                    </p>
                    <button className="mt-2 px-3 py-1 text-sm text-primary-600 hover:bg-primary-50 rounded-lg transition">
                      📥 下载报告
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'pending' && (
        pendingTransactions.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <div className="text-6xl mb-4">✅</div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">暂无待审批交易</h3>
            <p className="text-gray-500">所有交易已处理完毕</p>
          </div>
        ) : (
          <div className="space-y-4">
            {pendingTransactions.map((t) => (
              <div key={t.id} className="bg-white rounded-xl shadow-sm p-5">
                <div className="flex justify-between items-start">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center text-2xl">
                      ⏳
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-gray-800">
                          {t.listing?.title}
                        </h3>
                        <span className="px-2 py-1 bg-orange-100 text-orange-700 rounded-full text-xs">
                          待审批
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        品种：{t.listing?.pet?.breed}
                      </p>
                      <div className="flex items-center gap-4 mt-2">
                        <p className="text-sm">
                          <span className="text-gray-500">买家：</span>
                          <span className="font-medium">{t.buyer?.name}</span>
                          <span className="text-gray-400 ml-1">(信用分：{users.find((u) => u.id === t.buyerId)?.creditScore || '-'})</span>
                        </p>
                        <p className="text-sm">
                          <span className="text-gray-500">卖家：</span>
                          <span className="font-medium">{t.seller?.name}</span>
                          <span className="text-gray-400 ml-1">(信用分：{users.find((u) => u.id === t.sellerId)?.creditScore || '-'})</span>
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold text-primary-600">¥{t.price}</p>
                    <p className="text-xs text-gray-400 mt-2">
                      {format(new Date(t.createdAt), 'MM-dd HH:mm')}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() => handleApproveTransaction(t.id)}
                        className="px-4 py-1.5 bg-green-500 hover:bg-green-600 text-white text-sm rounded-lg transition"
                      >
                        批准
                      </button>
                      <button
                        onClick={() => handleRejectTransaction(t.id)}
                        className="px-4 py-1.5 bg-red-500 hover:bg-red-600 text-white text-sm rounded-lg transition"
                      >
                        拒绝
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'users' && (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  用户
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  角色
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  联系方式
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  信用分
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  注册时间
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                        {u.name?.charAt(0)}
                      </div>
                      <div>
                        <p className="font-medium text-gray-800">{u.name}</p>
                        <p className="text-sm text-gray-500">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-1 rounded-full text-xs ${
                        roleColors[u.role] || 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {roleLabels[u.role] || u.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    {u.phone || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`font-medium ${
                        u.creditScore >= 80
                          ? 'text-green-600'
                          : u.creditScore >= 60
                          ? 'text-yellow-600'
                          : 'text-red-600'
                      }`}
                    >
                      {u.creditScore}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {format(new Date(u.createdAt), 'yyyy-MM-dd')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
