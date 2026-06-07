import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { petApi } from '../api';
import type { Pet, PetGender } from '../types';
import { format, differenceInMonths } from 'date-fns';
import { useStore } from '../store';

const PetsPage = () => {
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    species: '狗',
    breed: '',
    gender: 'MALE' as PetGender,
    birthDate: format(new Date(), 'yyyy-MM-dd'),
    weight: '',
    microchipId: '',
    bloodType: '',
    pedigreeCertUrl: '',
    geneId: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const { user } = useStore();

  useEffect(() => {
    loadPets();
  }, []);

  const loadPets = async () => {
    setLoading(true);
    try {
      const res = await petApi.list();
      setPets(res.data);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await petApi.create({
        ...formData,
        weight: formData.weight ? parseFloat(formData.weight) : undefined,
      });
      setShowModal(false);
      loadPets();
      setFormData({
        name: '',
        species: '狗',
        breed: '',
        gender: 'MALE',
        birthDate: format(new Date(), 'yyyy-MM-dd'),
        weight: '',
        microchipId: '',
        bloodType: '',
        pedigreeCertUrl: '',
        geneId: '',
      });
    } catch (err: any) {
      alert(err.response?.data?.error || '创建失败');
    } finally {
      setSubmitting(false);
    }
  };

  const breeds: Record<string, string[]> = {
    狗: ['金毛寻回犬', '拉布拉多', '柯基', '泰迪', '比熊', '哈士奇', '萨摩耶', '柴犬', '边牧', '德牧'],
    猫: ['英短蓝猫', '美短', '布偶猫', '波斯猫', '橘猫', '狸花猫'],
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64">加载中...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-gray-800">我的宠物</h2>
          <p className="text-gray-500 text-sm mt-1">管理您的所有宠物档案</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
        >
          + 添加宠物
        </button>
      </div>

      {pets.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm p-12 text-center">
          <div className="text-6xl mb-4">🐾</div>
          <h3 className="text-xl font-semibold text-gray-700 mb-2">还没有宠物</h3>
          <p className="text-gray-500 mb-6">添加您的第一只宠物，开始健康管理之旅</p>
          <button
            onClick={() => setShowModal(true)}
            className="px-6 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
          >
            添加宠物
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {pets.map((pet) => {
            const ageMonths = differenceInMonths(new Date(), new Date(pet.birthDate));
            return (
              <Link
                key={pet.id}
                to={`/pets/${pet.id}`}
                className="bg-white rounded-xl shadow-sm hover:shadow-md transition overflow-hidden group"
              >
                <div className="h-32 bg-gradient-to-br from-primary-100 to-primary-200 flex items-center justify-center text-6xl group-hover:scale-110 transition-transform">
                  {pet.species === '狗' ? '🐕' : '🐱'}
                </div>
                <div className="p-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-bold text-lg text-gray-800">{pet.name}</h3>
                      <p className="text-sm text-gray-500">{pet.breed}</p>
                    </div>
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        pet.healthStatus === 'HEALTHY'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {pet.healthStatus === 'HEALTHY' ? '健康' : '异常'}
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <p className="text-xs text-gray-500">年龄</p>
                      <p className="font-medium text-gray-800">
                        {ageMonths < 12 ? `${ageMonths}个月` : `${Math.floor(ageMonths / 12)}岁`}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">性别</p>
                      <p className="font-medium text-gray-800">
                        {pet.gender === 'MALE' ? '公' : '母'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">健康分</p>
                      <p className="font-medium text-primary-600">{pet.healthScore}</p>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b">
              <h3 className="text-lg font-bold text-gray-800">添加宠物档案</h3>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">名字</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">物种</label>
                  <select
                    value={formData.species}
                    onChange={(e) =>
                      setFormData({ ...formData, species: e.target.value, breed: '' })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  >
                    <option value="狗">狗</option>
                    <option value="猫">猫</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">品种</label>
                  <select
                    value={formData.breed}
                    onChange={(e) => setFormData({ ...formData, breed: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                    required
                  >
                    <option value="">请选择品种</option>
                    {breeds[formData.species]?.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">性别</label>
                  <select
                    value={formData.gender}
                    onChange={(e) =>
                      setFormData({ ...formData, gender: e.target.value as PetGender })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  >
                    <option value="MALE">公</option>
                    <option value="FEMALE">母</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">出生日期</label>
                  <input
                    type="date"
                    value={formData.birthDate}
                    onChange={(e) => setFormData({ ...formData, birthDate: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">体重 (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formData.weight}
                    onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">芯片号</label>
                  <input
                    type="text"
                    value={formData.microchipId}
                    onChange={(e) => setFormData({ ...formData, microchipId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">血型</label>
                  <input
                    type="text"
                    value={formData.bloodType}
                    onChange={(e) => setFormData({ ...formData, bloodType: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">血统证书号</label>
                  <input
                    type="text"
                    value={formData.pedigreeCertUrl}
                    onChange={(e) => setFormData({ ...formData, pedigreeCertUrl: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">基因ID</label>
                  <input
                    type="text"
                    value={formData.geneId}
                    onChange={(e) => setFormData({ ...formData, geneId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                  />
                </div>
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
                  disabled={submitting}
                  className="flex-1 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg transition disabled:opacity-50"
                >
                  {submitting ? '保存中...' : '保存'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PetsPage;
