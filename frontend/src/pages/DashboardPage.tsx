import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { petApi, consultationApi, serviceApi, transactionApi } from '../api';
import type { Pet, Consultation, ServiceOrder, Transaction } from '../types';
import { format } from 'date-fns';

const DashboardPage = () => {
  const { user, fetchNotifications } = useStore();
  const [pets, setPets] = useState<Pet[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [petsRes, consRes, ordersRes, transRes] = await Promise.all([
        petApi.list(),
        consultationApi.list(),
        serviceApi.getOrders(),
        transactionApi.getTransactions(),
      ]);
      setPets(petsRes.data);
      setConsultations(consRes.data.slice(0, 5));
      setOrders(ordersRes.data.slice(0, 5));
      setTransactions(transRes.data.slice(0, 5));
    } finally {
      setLoading(false);
    }
  };

  const statusColors: Record<string, string> = {
    HEALTHY: 'bg-green-100 text-green-700',
    SICK: 'bg-red-100 text-red-700',
    COMPLETED: 'bg-green-100 text-green-700',
    IN_PROGRESS: 'bg-blue-100 text-blue-700',
    PENDING: 'bg-yellow-100 text-yellow-700',
    ASSIGNED: 'bg-blue-100 text-blue-700',
    ACTIVE: 'bg-green-100 text-green-700',
    APPROVED: 'bg-green-100 text-green-700',
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64">加载中...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-primary-500 to-primary-600 rounded-2xl p-6 text-white">
        <h2 className="text-2xl font-bold">欢迎回来，{user?.name}！</h2>
        <p className="mt-2 text-primary-100">
          今天是 {format(new Date(), 'yyyy年MM月dd日')}，祝您和爱宠健康快乐 🐾
        </p>
        <div className="mt-4 flex gap-4">
          <div className="bg-white/20 rounded-lg px-4 py-2">
            <p className="text-sm opacity-80">我的宠物</p>
            <p className="text-2xl font-bold">{pets.length}</p>
          </div>
          <div className="bg-white/20 rounded-lg px-4 py-2">
            <p className="text-sm opacity-80">问诊记录</p>
            <p className="text-2xl font-bold">{consultations.length}</p>
          </div>
          <div className="bg-white/20 rounded-lg px-4 py-2">
            <p className="text-sm opacity-80">服务订单</p>
            <p className="text-2xl font-bold">{orders.length}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-gray-800">我的宠物</h3>
            <Link to="/pets" className="text-sm text-primary-600 hover:underline">
              查看全部
            </Link>
          </div>
          {pets.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <p className="text-4xl mb-2">🐾</p>
              <p>还没有宠物，快去添加吧</p>
            </div>
          ) : (
            <div className="space-y-3">
              {pets.slice(0, 3).map((pet) => (
                <Link
                  key={pet.id}
                  to={`/pets/${pet.id}`}
                  className="flex items-center gap-4 p-3 rounded-lg hover:bg-gray-50 transition"
                >
                  <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center text-2xl">
                    {pet.species === '狗' ? '🐕' : '🐱'}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-800">{pet.name}</p>
                    <p className="text-sm text-gray-500">{pet.breed}</p>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-full text-xs ${
                      statusColors[pet.healthStatus] || 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {pet.healthStatus === 'HEALTHY' ? '健康' : pet.healthStatus}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-gray-800">最近问诊</h3>
            <Link to="/consultations" className="text-sm text-primary-600 hover:underline">
              查看全部
            </Link>
          </div>
          {consultations.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <p className="text-4xl mb-2">💊</p>
              <p>暂无问诊记录</p>
            </div>
          ) : (
            <div className="space-y-3">
              {consultations.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-lg border border-gray-100 hover:bg-gray-50 transition"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-sm text-gray-500">{c.pet?.name}</p>
                      <p className="text-gray-800 line-clamp-1">{c.symptoms}</p>
                    </div>
                    <span
                      className={`px-2 py-1 rounded-full text-xs ${
                        statusColors[c.status] || 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-gray-800">服务订单</h3>
            <Link to="/services" className="text-sm text-primary-600 hover:underline">
              查看全部
            </Link>
          </div>
          {orders.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <p className="text-4xl mb-2">🛁</p>
              <p>暂无服务订单</p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <div key={order.id} className="p-3 rounded-lg border border-gray-100">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-gray-800">
                        {order.serviceType === 'BATH'
                          ? '洗澡服务'
                          : order.serviceType === 'GROOMING'
                          ? '美容服务'
                          : '寄养服务'}
                      </p>
                      <p className="text-sm text-gray-500">
                        {format(new Date(order.scheduledDate), 'MM-dd HH:mm')}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-1 rounded-full text-xs ${
                        statusColors[order.status] || 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-gray-800">交易记录</h3>
            <Link to="/market" className="text-sm text-primary-600 hover:underline">
              查看全部
            </Link>
          </div>
          {transactions.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <p className="text-4xl mb-2">🛒</p>
              <p>暂无交易记录</p>
            </div>
          ) : (
            <div className="space-y-3">
              {transactions.map((t) => (
                <div key={t.id} className="p-3 rounded-lg border border-gray-100">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-gray-800">{t.listing?.title}</p>
                      <p className="text-sm text-gray-500">¥{t.price}</p>
                    </div>
                    <span
                      className={`px-2 py-1 rounded-full text-xs ${
                        statusColors[t.status] || 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
