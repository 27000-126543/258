import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { consultationApi, petApi } from '../api';
import type { Consultation, Pet } from '../types';
import { useStore } from '../store';
import { format } from 'date-fns';

const ConsultationsPage = () => {
  const { user } = useStore();
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ petId: '', symptoms: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [consRes, petsRes] = await Promise.all([
        consultationApi.list(),
        petApi.list(),
      ]);
      setConsultations(consRes.data);
      setPets(petsRes.data);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await consultationApi.create({
        petId: parseInt(formData.petId),
        symptoms: formData.symptoms,
      });
      setShowModal(false);
      setFormData({ petId: '', symptoms: '' });
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '创建失败');
    }
  };

  const statusColors: Record<string, string> = {
    PENDING: 'bg-yellow-100 text-yellow-700',
    IN_PROGRESS: 'bg-blue-100 text-blue-700',
    COMPLETED: 'bg-green-100 text-green-700',
    REFERRED: 'bg-red-100 text-red-700',
  };

  const statusLabels: Record<string, string> = {
    PENDING: '等待接诊',
    IN_PROGRESS: '问诊中',
    COMPLETED: '已完成',
    REFERRED: '建议转诊',
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64">加载中...</div>;
  }

  const isVet = user?.role === 'VET';

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-gray-800">在线问诊</h2>
          <p className="text-gray-500 text-sm mt-1">
            {isVet ? '管理您的问诊病例' : '专业兽医在线为您服务'}
          </p>
        </div>
        {!isVet && (
          <button
            onClick={() => setShowModal(true)}
            className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
          >
            + 发起问诊
          </button>
        )}
      </div>

      {consultations.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm p-12 text-center">
          <div className="text-6xl mb-4">💊</div>
          <h3 className="text-xl font-semibold text-gray-700 mb-2">暂无问诊记录</h3>
          <p className="text-gray-500 mb-6">
            {isVet ? '等待用户发起问诊' : '有任何健康问题都可以咨询专业兽医'}
          </p>
          {!isVet && (
            <button
              onClick={() => setShowModal(true)}
              className="px-6 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
            >
              立即问诊
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {consultations.map((c) => (
            <Link
              key={c.id}
              to={`/consultations/${c.id}`}
              className="block bg-white rounded-xl shadow-sm p-5 hover:shadow-md transition"
            >
              <div className="flex justify-between items-start">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center text-2xl">
                    {isVet ? '👤' : '👨‍⚕️'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-800">
                        {isVet ? c.owner?.name : c.vet?.name || '待分配兽医'}
                      </h3>
                      {c.isDifficultCase && (
                        <span className="px-2 py-0.5 bg-red-100 text-red-600 text-xs rounded">
                          疑难杂症
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-500 mt-1">
                      宠物：{c.pet?.name} · {c.pet?.breed}
                    </p>
                    <p className="text-gray-600 mt-2 line-clamp-2">{c.symptoms}</p>
                    {c.diagnosis && (
                      <p className="text-sm text-primary-600 mt-2">
                        诊断：{c.diagnosis}
                      </p>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-sm ${
                      statusColors[c.status] || 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {statusLabels[c.status] || c.status}
                  </span>
                  <p className="text-xs text-gray-400 mt-2">
                    {format(new Date(c.createdAt), 'MM-dd HH:mm')}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg">
            <div className="p-6 border-b">
              <h3 className="text-lg font-bold text-gray-800">发起在线问诊</h3>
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
                <label className="block text-sm font-medium text-gray-700 mb-1">症状描述</label>
                <textarea
                  value={formData.symptoms}
                  onChange={(e) => setFormData({ ...formData, symptoms: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none h-32 resize-none"
                  placeholder="请详细描述宠物的症状，包括持续时间、表现等..."
                  required
                  minLength={10}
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
                  提交问诊
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ConsultationsPage;
