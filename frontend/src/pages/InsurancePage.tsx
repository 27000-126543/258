import { useEffect, useState } from 'react';
import { insuranceApi, petApi } from '../api';
import type { Reimbursement, InsurancePolicy, Pet } from '../types';
import { useStore } from '../store';
import { format } from 'date-fns';

type TabType = 'policies' | 'reimbursements' | 'pendingReview';

const InsurancePage = () => {
  const { user } = useStore();
  const [activeTab, setActiveTab] = useState<TabType>('policies');
  const [policies, setPolicies] = useState<InsurancePolicy[]>([]);
  const [reimbursements, setReimbursements] = useState<Reimbursement[]>([]);
  const [pendingReviews, setPendingReviews] = useState<Reimbursement[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    petId: '',
    policyId: '',
    invoiceAmount: '',
    invoiceUrl: '',
    medicalRecordUrl: '',
  });

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      const promises: any[] = [];
      
      if (activeTab === 'policies') {
        promises.push(insuranceApi.getPolicies());
      } else if (activeTab === 'reimbursements') {
        promises.push(insuranceApi.getReimbursements(), petApi.list(), insuranceApi.getPolicies());
      } else if (activeTab === 'pendingReview') {
        promises.push(insuranceApi.getPendingReimbursements());
      }

      const results = await Promise.all(promises);
      
      if (activeTab === 'policies') {
        setPolicies(results[0].data);
      } else if (activeTab === 'reimbursements') {
        setReimbursements(results[0].data);
        setPets(results[1].data);
        setPolicies(results[2].data);
      } else if (activeTab === 'pendingReview') {
        setPendingReviews(results[0].data);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await insuranceApi.createReimbursement({
        petId: parseInt(formData.petId),
        policyId: parseInt(formData.policyId),
        invoiceAmount: parseFloat(formData.invoiceAmount),
        invoiceUrl: formData.invoiceUrl || undefined,
        medicalRecordUrl: formData.medicalRecordUrl || undefined,
      });
      setShowClaimModal(false);
      setFormData({
        petId: '',
        policyId: '',
        invoiceAmount: '',
        invoiceUrl: '',
        medicalRecordUrl: '',
      });
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '提交失败');
    }
  };

  const handleReview = async (id: number, approved: boolean) => {
    const note = approved ? '' : prompt('请输入拒绝原因：');
    if (!approved && note === null) return;
    try {
      await insuranceApi.reviewReimbursement(id, approved, note);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  const statusColors: Record<string, string> = {
    SUBMITTED: 'bg-yellow-100 text-yellow-700',
    VET_REVIEWING: 'bg-blue-100 text-blue-700',
    APPROVED: 'bg-green-100 text-green-700',
    PAID: 'bg-purple-100 text-purple-700',
    REJECTED: 'bg-red-100 text-red-700',
  };

  const statusLabels: Record<string, string> = {
    SUBMITTED: '已提交',
    VET_REVIEWING: '兽医复核中',
    APPROVED: '已批准',
    PAID: '已打款',
    REJECTED: '已拒绝',
  };

  const isVet = user?.role === 'VET';

  if (loading) {
    return <div className="flex items-center justify-center h-64">加载中...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-gray-800">医疗保险</h2>
          <p className="text-gray-500 text-sm mt-1">
            管理您的宠物保险和医疗费用报销
          </p>
        </div>
        {!isVet && (
          <button
            onClick={() => {
              setActiveTab('reimbursements');
              setShowClaimModal(true);
            }}
            className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
          >
            + 申请报销
          </button>
        )}
      </div>

      <div className="flex gap-2 border-b">
        {[
          { key: 'policies', label: '我的保单' },
          { key: 'reimbursements', label: '报销记录' },
          ...(isVet ? [{ key: 'pendingReview', label: '待复核' }] : []),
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

      {activeTab === 'policies' && (
        policies.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <div className="text-6xl mb-4">📋</div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">暂无保险保单</h3>
            <p className="text-gray-500">联系平台管理员为您的宠物投保</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {policies.map((policy) => (
              <div
                key={policy.id}
                className="bg-white rounded-xl shadow-sm p-6 border-l-4 border-primary-500"
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-semibold text-gray-800 text-lg">{policy.planType}</h3>
                    <p className="text-sm text-gray-500">保单号：{policy.policyNumber}</p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-sm ${
                      policy.isActive
                        ? 'bg-green-100 text-green-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {policy.isActive ? '有效' : '已失效'}
                  </span>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-500">报销比例</span>
                    <span className="font-medium text-gray-800">{policy.coveragePercent}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">年度保额</span>
                    <span className="font-medium text-gray-800">¥{policy.annualLimit}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">剩余保额</span>
                    <span className="font-medium text-primary-600">¥{policy.remainingLimit}</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary-500 rounded-full transition-all"
                      style={{
                        width: `${((policy.annualLimit - policy.remainingLimit) / policy.annualLimit) * 100}%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">
                      生效：{format(new Date(policy.startDate), 'yyyy-MM-dd')}
                    </span>
                    <span className="text-gray-500">
                      到期：{format(new Date(policy.endDate), 'yyyy-MM-dd')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'reimbursements' && (
        reimbursements.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <div className="text-6xl mb-4">💰</div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">暂无报销记录</h3>
            <p className="text-gray-500 mb-6">上传医疗发票申请报销</p>
            <button
              onClick={() => setShowClaimModal(true)}
              className="px-6 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
            >
              立即申请
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {reimbursements.map((r) => (
              <div key={r.id} className="bg-white rounded-xl shadow-sm p-5">
                <div className="flex justify-between items-start">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center text-2xl">
                      🏥
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-gray-800">
                          报销申请 - {r.pet?.name}
                        </h3>
                        <span
                          className={`px-2 py-1 rounded-full text-xs ${
                            statusColors[r.status] || 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {statusLabels[r.status] || r.status}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        保单：{r.policy?.planType} ({r.policy?.policyNumber})
                      </p>
                      <div className="flex items-center gap-4 mt-2">
                        <p className="text-sm">
                          <span className="text-gray-500">发票金额：</span>
                          <span className="font-medium">¥{r.invoiceAmount}</span>
                        </p>
                        <p className="text-sm">
                          <span className="text-gray-500">赔付金额：</span>
                          <span className="font-medium text-green-600">¥{r.calculatedPayout}</span>
                        </p>
                      </div>
                      {r.vetReviewNote && (
                        <p className="text-sm text-orange-600 mt-2">
                          复核备注：{r.vetReviewNote}
                        </p>
                      )}
                      {r.payoutTxId && (
                        <p className="text-sm text-gray-500 mt-2">
                          打款流水：{r.payoutTxId}
                        </p>
                      )}
                      <div className="flex gap-3 mt-3">
                        {r.invoiceUrl && (
                          <a
                            href={r.invoiceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-primary-600 hover:underline"
                          >
                            📄 查看发票
                          </a>
                        )}
                        {r.medicalRecordUrl && (
                          <a
                            href={r.medicalRecordUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-primary-600 hover:underline"
                          >
                            📋 查看病历
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-primary-600">
                      +¥{r.calculatedPayout}
                    </p>
                    <p className="text-xs text-gray-400 mt-2">
                      {format(new Date(r.createdAt), 'MM-dd HH:mm')}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'pendingReview' && (
        pendingReviews.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <div className="text-6xl mb-4">✅</div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">暂无待复核申请</h3>
            <p className="text-gray-500">所有报销申请已处理完毕</p>
          </div>
        ) : (
          <div className="space-y-4">
            {pendingReviews.map((r) => (
              <div key={r.id} className="bg-white rounded-xl shadow-sm p-5">
                <div className="flex justify-between items-start">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center text-2xl">
                      ⏳
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-gray-800">
                          待复核 - {r.pet?.name}
                        </h3>
                        <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs">
                          待复核
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        保单：{r.policy?.planType} ({r.policy?.policyNumber})
                      </p>
                      <div className="flex items-center gap-4 mt-2">
                        <p className="text-sm">
                          <span className="text-gray-500">发票金额：</span>
                          <span className="font-medium">¥{r.invoiceAmount}</span>
                        </p>
                        <p className="text-sm">
                          <span className="text-gray-500">预计赔付：</span>
                          <span className="font-medium text-green-600">¥{r.calculatedPayout}</span>
                        </p>
                      </div>
                      <div className="flex gap-3 mt-3">
                        {r.invoiceUrl && (
                          <a
                            href={r.invoiceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-primary-600 hover:underline"
                          >
                            📄 查看发票
                          </a>
                        )}
                        {r.medicalRecordUrl && (
                          <a
                            href={r.medicalRecordUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-primary-600 hover:underline"
                          >
                            📋 查看病历
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => handleReview(r.id, true)}
                      className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white text-sm rounded-lg transition"
                    >
                      通过
                    </button>
                    <button
                      onClick={() => handleReview(r.id, false)}
                      className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-sm rounded-lg transition"
                    >
                      拒绝
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {showClaimModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b">
              <h3 className="text-lg font-bold text-gray-800">申请医疗报销</h3>
            </div>
            <form onSubmit={handleClaimSubmit} className="p-6 space-y-4">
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
                <label className="block text-sm font-medium text-gray-700 mb-1">选择保单</label>
                <select
                  value={formData.policyId}
                  onChange={(e) => setFormData({ ...formData, policyId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  required
                >
                  <option value="">请选择保单</option>
                  {policies
                    .filter((p) => p.isActive)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.planType} - 报销{p.coveragePercent}% - 剩余¥{p.remainingLimit}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">发票金额（元）</label>
                <input
                  type="number"
                  value={formData.invoiceAmount}
                  onChange={(e) => setFormData({ ...formData, invoiceAmount: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  placeholder="请输入发票总金额"
                  min="0"
                  step="0.01"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">发票链接</label>
                <input
                  type="url"
                  value={formData.invoiceUrl}
                  onChange={(e) => setFormData({ ...formData, invoiceUrl: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  placeholder="https://..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">病历链接</label>
                <input
                  type="url"
                  value={formData.medicalRecordUrl}
                  onChange={(e) => setFormData({ ...formData, medicalRecordUrl: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  placeholder="https://..."
                />
              </div>
              <div className="bg-blue-50 rounded-lg p-4">
                <p className="text-sm text-blue-700">
                  💡 系统将根据保单自动计算赔付金额，提交后由兽医复核
                </p>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowClaimModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg transition"
                >
                  提交申请
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default InsurancePage;
