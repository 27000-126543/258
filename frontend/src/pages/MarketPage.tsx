import { useEffect, useState } from 'react';
import { transactionApi, petApi } from '../api';
import type { Listing, Transaction, Pet } from '../types';
import { useStore } from '../store';
import { format } from 'date-fns';

type TabType = 'market' | 'myListings' | 'myTransactions';

const MarketPage = () => {
  const { user } = useStore();
  const [activeTab, setActiveTab] = useState<TabType>('market');
  const [listings, setListings] = useState<Listing[]>([]);
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);
  const [showSellModal, setShowSellModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    petId: '',
    title: '',
    description: '',
    price: '',
  });

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      const promises: any[] = [];
      
      if (activeTab === 'market') {
        promises.push(transactionApi.getListings());
      } else if (activeTab === 'myListings') {
        promises.push(transactionApi.getMyListings(), petApi.list());
      } else if (activeTab === 'myTransactions') {
        promises.push(transactionApi.getTransactions());
      }

      const results = await Promise.all(promises);
      
      if (activeTab === 'market') {
        setListings(results[0].data);
      } else if (activeTab === 'myListings') {
        setMyListings(results[0].data);
        setPets(results[1].data);
      } else if (activeTab === 'myTransactions') {
        setTransactions(results[0].data);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSellSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await transactionApi.createListing({
        petId: parseInt(formData.petId),
        title: formData.title,
        description: formData.description,
        price: parseFloat(formData.price),
      });
      setShowSellModal(false);
      setFormData({ petId: '', title: '', description: '', price: '' });
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '发布失败');
    }
  };

  const handleBuy = async (id: number) => {
    if (!confirm('确认购买此宠物？系统将自动校验双方信用分。')) return;
    try {
      const res = await transactionApi.buyListing(id);
      alert(res.data.message || '下单成功！请等待交易审批。');
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '购买失败');
    }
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

  const handleCompleteTransaction = async (id: number) => {
    if (!confirm('确认完成此交易？')) return;
    try {
      await transactionApi.completeTransaction(id);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  const statusColors: Record<string, string> = {
    ACTIVE: 'bg-green-100 text-green-700',
    SOLD: 'bg-blue-100 text-blue-700',
    REMOVED: 'bg-gray-100 text-gray-600',
    PENDING_VERIFICATION: 'bg-yellow-100 text-yellow-700',
    ADMIN_APPROVAL_REQUIRED: 'bg-orange-100 text-orange-700',
    APPROVED: 'bg-blue-100 text-blue-700',
    PAID: 'bg-purple-100 text-purple-700',
    COMPLETED: 'bg-green-100 text-green-700',
    CANCELLED: 'bg-gray-100 text-gray-600',
    REJECTED: 'bg-red-100 text-red-700',
  };

  const statusLabels: Record<string, string> = {
    ACTIVE: '在售中',
    SOLD: '已售出',
    REMOVED: '已下架',
    PENDING_VERIFICATION: '等待验证',
    ADMIN_APPROVAL_REQUIRED: '需管理员审批',
    APPROVED: '已批准',
    PAID: '已付款',
    COMPLETED: '已完成',
    CANCELLED: '已取消',
    REJECTED: '已拒绝',
  };

  const isAdmin = user?.role === 'ADMIN';

  if (loading) {
    return <div className="flex items-center justify-center h-64">加载中...</div>;
  }

  const renderListingCard = (listing: Listing, showBuyButton: boolean = false) => (
    <div key={listing.id} className="bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-md transition">
      <div className="h-48 bg-gradient-to-br from-primary-100 to-primary-200 flex items-center justify-center">
        <span className="text-6xl">🐾</span>
      </div>
      <div className="p-5">
        <div className="flex justify-between items-start mb-2">
          <h3 className="font-semibold text-gray-800 text-lg">{listing.title}</h3>
          <span
            className={`px-2 py-1 rounded-full text-xs ${
              statusColors[listing.status] || 'bg-gray-100 text-gray-600'
            }`}
          >
            {statusLabels[listing.status] || listing.status}
          </span>
        </div>
        <p className="text-gray-500 text-sm mb-3 line-clamp-2">{listing.description}</p>
        <div className="flex items-center gap-2 mb-3">
          <span className="text-sm text-gray-600">品种：{listing.pet?.breed}</span>
          <span className="text-gray-300">|</span>
          <span className="text-sm text-gray-600">健康分：{listing.pet?.healthScore}</span>
        </div>
        {listing.suggestedMinPrice && listing.suggestedMaxPrice && (
          <p className="text-xs text-gray-400 mb-2">
            建议售价：¥{listing.suggestedMinPrice} - ¥{listing.suggestedMaxPrice}
          </p>
        )}
        <div className="flex items-center justify-between">
          <p className="text-2xl font-bold text-primary-600">¥{listing.price}</p>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <div className="w-6 h-6 bg-primary-100 rounded-full flex items-center justify-center text-xs">
                {listing.seller?.name?.charAt(0)}
              </div>
              <span className="text-sm text-gray-500">信用分：{listing.seller?.creditScore}</span>
            </div>
          </div>
        </div>
        {showBuyButton && listing.status === 'ACTIVE' && (
          <button
            onClick={() => handleBuy(listing.id)}
            className="w-full mt-4 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
          >
            立即购买
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-gray-800">宠物交易市场</h2>
          <p className="text-gray-500 text-sm mt-1">
            安全可靠的宠物交易平台，智能定价，信用保障
          </p>
        </div>
        <button
          onClick={() => {
            setActiveTab('myListings');
            setShowSellModal(true);
          }}
          className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
        >
          + 发布出售
        </button>
      </div>

      <div className="flex gap-2 border-b">
        {[
          { key: 'market', label: '交易市场' },
          { key: 'myListings', label: '我的出售' },
          { key: 'myTransactions', label: '交易订单' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as TabType)}
            className={`px-4 py-2 font-medium transition border-b-2 ${
              activeTab === tab.key
                ? 'text-primary-600 border-primary-500'
                : 'text-gray-500 border-transparent hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'market' && (
        listings.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <div className="text-6xl mb-4">🏪</div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">暂无出售信息</h3>
            <p className="text-gray-500">市场暂时还没有宠物出售</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {listings.map((l) => renderListingCard(l, true))}
          </div>
        )
      )}

      {activeTab === 'myListings' && (
        myListings.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <div className="text-6xl mb-4">📦</div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">暂无出售记录</h3>
            <p className="text-gray-500 mb-6">发布您的宠物出售信息</p>
            <button
              onClick={() => setShowSellModal(true)}
              className="px-6 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
            >
              立即发布
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {myListings.map((l) => renderListingCard(l, false))}
          </div>
        )
      )}

      {activeTab === 'myTransactions' && (
        transactions.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <div className="text-6xl mb-4">📝</div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">暂无交易订单</h3>
            <p className="text-gray-500">您的交易订单会显示在这里</p>
          </div>
        ) : (
          <div className="space-y-4">
            {transactions.map((t) => (
              <div key={t.id} className="bg-white rounded-xl shadow-sm p-5">
                <div className="flex justify-between items-start">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center text-2xl">
                      🐾
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-gray-800">
                          {t.listing?.title}
                        </h3>
                        <span
                          className={`px-2 py-1 rounded-full text-xs ${
                            statusColors[t.status] || 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {statusLabels[t.status] || t.status}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        品种：{t.listing?.pet?.breed}
                      </p>
                      <p className="text-sm text-gray-500 mt-1">
                        买家：{t.buyer?.name} · 卖家：{t.seller?.name}
                      </p>
                      {t.adminReviewNote && (
                        <p className="text-sm text-orange-600 mt-2">
                          审批备注：{t.adminReviewNote}
                        </p>
                      )}
                      {t.contractUrl && (
                        <a
                          href={t.contractUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-primary-600 hover:underline mt-2 inline-block"
                        >
                          📄 查看电子合同
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold text-primary-600">¥{t.price}</p>
                    <p className="text-xs text-gray-400 mt-2">
                      {format(new Date(t.createdAt), 'MM-dd HH:mm')}
                    </p>
                    <div className="mt-3 space-y-2">
                      {isAdmin && t.status === 'ADMIN_APPROVAL_REQUIRED' && (
                        <>
                          <button
                            onClick={() => handleApproveTransaction(t.id)}
                            className="w-full px-3 py-1.5 bg-green-500 hover:bg-green-600 text-white text-sm rounded-lg transition"
                          >
                            批准交易
                          </button>
                          <button
                            onClick={() => handleRejectTransaction(t.id)}
                            className="w-full px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white text-sm rounded-lg transition"
                          >
                            拒绝交易
                          </button>
                        </>
                      )}
                      {(t.status === 'APPROVED' || t.status === 'PAID') && (
                        <button
                          onClick={() => handleCompleteTransaction(t.id)}
                          className="w-full px-3 py-1.5 bg-primary-500 hover:bg-primary-600 text-white text-sm rounded-lg transition"
                        >
                          确认完成
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {showSellModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b">
              <h3 className="text-lg font-bold text-gray-800">发布宠物出售</h3>
            </div>
            <form onSubmit={handleSellSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">选择宠物</label>
                <select
                  value={formData.petId}
                  onChange={(e) => setFormData({ ...formData, petId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  required
                >
                  <option value="">请选择要出售的宠物</option>
                  {pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.breed}，健康分：{p.healthScore})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">标题</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  placeholder="例如：纯种金毛幼犬，疫苗齐全"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">详细描述</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none h-32 resize-none"
                  placeholder="请详细描述宠物的情况，包括年龄、性格、疫苗情况等..."
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">售价（元）</label>
                <input
                  type="number"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  placeholder="系统将根据宠物信息自动生成建议售价"
                  min="0"
                  step="0.01"
                  required
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowSellModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg transition"
                >
                  发布出售
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MarketPage;
