import { useEffect, useState } from 'react';
import { serviceApi, petApi } from '../api';
import type { ServiceOrder, Pet, ServiceType } from '../types';
import { useStore } from '../store';
import { format } from 'date-fns';

const ServicesPage = () => {
  const { user } = useStore();
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    petId: '',
    serviceType: 'BATH' as ServiceType,
    scheduledDate: '',
    endDate: '',
    address: '',
    notes: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ordersRes, petsRes] = await Promise.all([
        serviceApi.getOrders(),
        petApi.list(),
      ]);
      setOrders(ordersRes.data);
      setPets(petsRes.data);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await serviceApi.createOrder({
        petId: parseInt(formData.petId),
        serviceType: formData.serviceType,
        scheduledDate: formData.scheduledDate,
        endDate: formData.endDate || undefined,
        address: formData.address,
        notes: formData.notes || undefined,
      });
      setShowModal(false);
      setFormData({
        petId: '',
        serviceType: 'BATH',
        scheduledDate: '',
        endDate: '',
        address: '',
        notes: '',
      });
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '创建失败');
    }
  };

  const handleComplete = async (id: number) => {
    if (!confirm('确认完成该服务订单？')) return;
    try {
      await serviceApi.completeOrder(id);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  const serviceTypeLabels: Record<ServiceType, string> = {
    BATH: '洗澡美容',
    GROOMING: '专业美容',
    BOARDING: '寄养服务',
  };

  const serviceTypeIcons: Record<ServiceType, string> = {
    BATH: '🛁',
    GROOMING: '✂️',
    BOARDING: '🏠',
  };

  const statusColors: Record<string, string> = {
    PENDING: 'bg-yellow-100 text-yellow-700',
    ASSIGNED: 'bg-blue-100 text-blue-700',
    IN_PROGRESS: 'bg-purple-100 text-purple-700',
    COMPLETED: 'bg-green-100 text-green-700',
    CANCELLED: 'bg-gray-100 text-gray-600',
  };

  const statusLabels: Record<string, string> = {
    PENDING: '等待派单',
    ASSIGNED: '已派单',
    IN_PROGRESS: '服务中',
    COMPLETED: '已完成',
    CANCELLED: '已取消',
  };

  const isProvider = user?.role === 'BREEDER' || user?.role === 'VET';

  if (loading) {
    return <div className="flex items-center justify-center h-64">加载中...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-gray-800">服务预约</h2>
          <p className="text-gray-500 text-sm mt-1">
            {isProvider ? '管理您的服务订单' : '预约上门洗澡、美容或寄养服务'}
          </p>
        </div>
        {!isProvider && (
          <button
            onClick={() => setShowModal(true)}
            className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
          >
            + 预约服务
          </button>
        )}
      </div>

      {!isProvider && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['BATH', 'GROOMING', 'BOARDING'] as ServiceType[]).map((type) => (
            <div
              key={type}
              className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition cursor-pointer"
              onClick={() => {
                setFormData({ ...formData, serviceType: type });
                setShowModal(true);
              }}
            >
              <div className="text-4xl mb-3">{serviceTypeIcons[type]}</div>
              <h3 className="font-semibold text-gray-800">{serviceTypeLabels[type]}</h3>
              <p className="text-sm text-gray-500 mt-1">
                {type === 'BATH' && '专业上门洗澡，包含基础护理'}
                {type === 'GROOMING' && '专业美容造型，打造爱宠形象'}
                {type === 'BOARDING' && '温馨寄养环境，24小时专人照料'}
              </p>
              <p className="text-primary-600 font-medium mt-3">立即预约 →</p>
            </div>
          ))}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm p-12 text-center">
          <div className="text-6xl mb-4">📋</div>
          <h3 className="text-xl font-semibold text-gray-700 mb-2">暂无服务订单</h3>
          <p className="text-gray-500 mb-6">
            {isProvider ? '等待系统派单' : '预约服务后订单会显示在这里'}
          </p>
          {!isProvider && (
            <button
              onClick={() => setShowModal(true)}
              className="px-6 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
            >
              立即预约
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="bg-white rounded-xl shadow-sm p-5 hover:shadow-md transition"
            >
              <div className="flex justify-between items-start">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center text-2xl">
                    {serviceTypeIcons[order.serviceType]}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-800">
                        {serviceTypeLabels[order.serviceType]}
                      </h3>
                      {order.timeLocked && (
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-600 text-xs rounded">
                          时间已锁定
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-500 mt-1">
                      宠物：{order.pet?.name}
                    </p>
                    <p className="text-sm text-gray-500 mt-1">
                      地址：{order.address}
                    </p>
                    <p className="text-sm text-gray-600 mt-2">
                      预约时间：{format(new Date(order.scheduledDate), 'yyyy-MM-dd HH:mm')}
                      {order.endDate && ` ~ ${format(new Date(order.endDate), 'yyyy-MM-dd HH:mm')}`}
                    </p>
                    {order.provider && (
                      <p className="text-sm text-primary-600 mt-2">
                        服务人员：{order.provider.user.name}
                        {order.provider.user.phone && ` (${order.provider.user.phone})`}
                      </p>
                    )}
                    {order.notes && (
                      <p className="text-sm text-gray-500 mt-2">备注：{order.notes}</p>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-sm ${
                      statusColors[order.status] || 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {statusLabels[order.status] || order.status}
                  </span>
                  <p className="text-lg font-bold text-primary-600 mt-2">
                    ¥{order.price}
                  </p>
                  {isProvider && order.status === 'IN_PROGRESS' && (
                    <button
                      onClick={() => handleComplete(order.id)}
                      className="mt-3 px-4 py-1.5 bg-green-500 hover:bg-green-600 text-white text-sm rounded-lg transition"
                    >
                      完成服务
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b">
              <h3 className="text-lg font-bold text-gray-800">预约服务</h3>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">选择宠物</label>
                <select
                  value={formData.petId}
                  onChange={(e) => setFormData({ ...formData, petId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  required
                >
                  <option value="">请选择宠物</option>
                  {pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.breed})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">服务类型</label>
                <select
                  value={formData.serviceType}
                  onChange={(e) => setFormData({ ...formData, serviceType: e.target.value as ServiceType })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  required
                >
                  <option value="BATH">洗澡美容</option>
                  <option value="GROOMING">专业美容</option>
                  <option value="BOARDING">寄养服务</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">预约时间</label>
                <input
                  type="datetime-local"
                  value={formData.scheduledDate}
                  onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  required
                />
              </div>
              {formData.serviceType === 'BOARDING' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">结束时间</label>
                  <input
                    type="datetime-local"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">服务地址</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  placeholder="请输入详细地址"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">备注信息</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none h-24 resize-none"
                  placeholder="宠物特殊需求、注意事项等..."
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg transition"
                >
                  提交预约
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ServicesPage;
