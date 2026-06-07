import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { petApi } from '../api';
import type { Pet, Vaccination, Checkup } from '../types';
import { format, differenceInMonths, differenceInDays } from 'date-fns';

const PetDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const [pet, setPet] = useState<Pet | null>(null);
  const [healthPlan, setHealthPlan] = useState<{
    vaccines: Vaccination[];
    checkups: Checkup[];
  }>({ vaccines: [], checkups: [] });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'info' | 'vaccine' | 'checkup' | 'records'>('info');

  useEffect(() => {
    if (id) {
      loadData();
    }
  }, [id]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [petRes, planRes] = await Promise.all([
        petApi.get(parseInt(id!)),
        petApi.getHealthPlan(parseInt(id!)),
      ]);
      setPet(petRes.data);
      setHealthPlan(planRes.data);
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteVaccine = async (vacId: number) => {
    try {
      await petApi.completeVaccination(parseInt(id!), vacId);
      loadData();
    } catch (err) {
      alert('操作失败');
    }
  };

  if (loading || !pet) {
    return <div className="flex items-center justify-center h-64">加载中...</div>;
  }

  const ageMonths = differenceInMonths(new Date(), new Date(pet.birthDate));
  const upcomingVaccines = healthPlan.vaccines.filter(
    (v) => v.status !== 'COMPLETED' && differenceInDays(new Date(v.scheduledDate), new Date()) <= 30
  );

  return (
    <div className="space-y-6">
      <Link to="/pets" className="text-primary-600 hover:underline text-sm inline-flex items-center">
        ← 返回宠物列表
      </Link>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="h-40 bg-gradient-to-r from-primary-400 to-primary-600 flex items-center justify-center text-8xl">
          {pet.species === '狗' ? '🐕' : '🐱'}
        </div>
        <div className="p-6">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-2xl font-bold text-gray-800">{pet.name}</h2>
              <p className="text-gray-500 mt-1">
                {pet.breed} · {pet.gender === 'MALE' ? '公' : '母'} ·{' '}
                {ageMonths < 12 ? `${ageMonths}个月` : `${Math.floor(ageMonths / 12)}岁${ageMonths % 12}个月`}
              </p>
            </div>
            <div className="text-right">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">健康评分</span>
                <span className="text-2xl font-bold text-primary-600">{pet.healthScore}</span>
              </div>
              <span
                className={`inline-block mt-1 px-3 py-1 rounded-full text-sm ${
                  pet.healthStatus === 'HEALTHY'
                    ? 'bg-green-100 text-green-700'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                {pet.healthStatus === 'HEALTHY' ? '✓ 健康' : '⚠ 异常'}
              </span>
            </div>
          </div>

          {upcomingVaccines.length > 0 && (
            <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <p className="text-yellow-800 font-medium">
                ⚠️ 即将到期的疫苗 ({upcomingVaccines.length}项)
              </p>
              <p className="text-yellow-700 text-sm mt-1">
                {upcomingVaccines
                  .slice(0, 2)
                  .map((v) => `${v.vaccineName} (${format(new Date(v.scheduledDate), 'MM-dd')})`)
                  .join('、')}
              </p>
            </div>
          )}
        </div>

        <div className="border-t">
          <div className="flex">
            {[
              { key: 'info', label: '基本信息' },
              { key: 'vaccine', label: '疫苗计划' },
              { key: 'checkup', label: '体检计划' },
              { key: 'records', label: '病历记录' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as any)}
                className={`flex-1 py-3 text-center font-medium transition ${
                  activeTab === tab.key
                    ? 'text-primary-600 border-b-2 border-primary-600'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6">
          {activeTab === 'info' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: '物种', value: pet.species },
                { label: '品种', value: pet.breed },
                { label: '性别', value: pet.gender === 'MALE' ? '公' : '母' },
                { label: '出生日期', value: format(new Date(pet.birthDate), 'yyyy-MM-dd') },
                { label: '体重', value: pet.weight ? `${pet.weight} kg` : '-' },
                { label: '芯片号', value: pet.microchipId || '-' },
                { label: '血型', value: pet.bloodType || '-' },
                { label: '基因ID', value: pet.geneId || '-' },
              ].map((item) => (
                <div key={item.label} className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-500">{item.label}</p>
                  <p className="font-medium text-gray-800 mt-1">{item.value}</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'vaccine' && (
            <div className="space-y-3">
              {healthPlan.vaccines.length === 0 ? (
                <p className="text-center text-gray-400 py-8">暂无疫苗计划</p>
              ) : (
                healthPlan.vaccines.map((v) => {
                  const isUpcoming =
                    v.status !== 'COMPLETED' &&
                    differenceInDays(new Date(v.scheduledDate), new Date()) <= 15;
                  return (
                    <div
                      key={v.id}
                      className={`flex items-center justify-between p-4 rounded-lg border ${
                        isUpcoming ? 'border-yellow-300 bg-yellow-50' : 'border-gray-100'
                      }`}
                    >
                      <div>
                        <p className="font-medium text-gray-800">{v.vaccineName}</p>
                        <p className="text-sm text-gray-500">
                          计划日期：{format(new Date(v.scheduledDate), 'yyyy-MM-dd')}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`px-3 py-1 rounded-full text-sm ${
                            v.status === 'COMPLETED'
                              ? 'bg-green-100 text-green-700'
                              : isUpcoming
                              ? 'bg-yellow-100 text-yellow-700'
                              : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          {v.status === 'COMPLETED'
                            ? '已完成'
                            : isUpcoming
                            ? '即将到期'
                            : '待接种'}
                        </span>
                        {v.status !== 'COMPLETED' && (
                          <button
                            onClick={() => handleCompleteVaccine(v.id)}
                            className="text-sm text-primary-600 hover:underline"
                          >
                            标记完成
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === 'checkup' && (
            <div className="space-y-3">
              {healthPlan.checkups.length === 0 ? (
                <p className="text-center text-gray-400 py-8">暂无体检计划</p>
              ) : (
                healthPlan.checkups.map((c) => {
                  const isUpcoming =
                    c.status !== 'COMPLETED' &&
                    differenceInDays(new Date(c.scheduledDate), new Date()) <= 15;
                  return (
                    <div
                      key={c.id}
                      className={`flex items-center justify-between p-4 rounded-lg border ${
                        isUpcoming ? 'border-yellow-300 bg-yellow-50' : 'border-gray-100'
                      }`}
                    >
                      <div>
                        <p className="font-medium text-gray-800">{c.checkupType}</p>
                        <p className="text-sm text-gray-500">
                          计划日期：{format(new Date(c.scheduledDate), 'yyyy-MM-dd')}
                        </p>
                        {c.result && <p className="text-sm text-gray-600 mt-1">结果：{c.result}</p>}
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-sm ${
                          c.status === 'COMPLETED'
                            ? 'bg-green-100 text-green-700'
                            : isUpcoming
                            ? 'bg-yellow-100 text-yellow-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {c.status === 'COMPLETED'
                          ? '已完成'
                          : isUpcoming
                          ? '即将到期'
                          : '待体检'}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === 'records' && (
            <div className="space-y-3">
              {pet.medicalRecords?.length === 0 ? (
                <p className="text-center text-gray-400 py-8">暂无病历记录</p>
              ) : (
                pet.medicalRecords?.map((r: any) => (
                  <div key={r.id} className="p-4 rounded-lg border border-gray-100">
                    <div className="flex justify-between">
                      <p className="font-medium text-gray-800">{r.diagnosis}</p>
                      <span className="text-sm text-gray-500">
                        {format(new Date(r.createdAt), 'yyyy-MM-dd')}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mt-2">症状：{r.symptoms}</p>
                    <p className="text-sm text-gray-600">治疗方案：{r.treatment}</p>
                    {r.isDifficult && (
                      <span className="inline-block mt-2 px-2 py-1 bg-red-100 text-red-600 text-xs rounded">
                        疑难杂症
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PetDetailPage;
