import { useEffect, useState } from 'react';
import { petApi, breedingApi } from '../api';
import type { Pet, MatingRequest } from '../types';
import { format } from 'date-fns';

const BreedingPage = () => {
  const [pets, setPets] = useState<Pet[]>([]);
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null);
  const [matches, setMatches] = useState<any[]>([]);
  const [requests, setRequests] = useState<MatingRequest[]>([]);
  const [activeTab, setActiveTab] = useState<'match' | 'requests'>('match');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [petsRes, requestsRes] = await Promise.all([
        petApi.list(),
        breedingApi.getRequests(),
      ]);
      setPets(petsRes.data);
      setRequests(requestsRes.data);
      if (petsRes.data.length > 0) {
        setSelectedPet(petsRes.data[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedPet) {
      loadMatches();
    }
  }, [selectedPet]);

  const loadMatches = async () => {
    if (!selectedPet) return;
    try {
      const res = await breedingApi.getMatches(selectedPet.id);
      setMatches(res.data);
    } catch (e) {
      setMatches([]);
    }
  };

  const handleSendRequest = async (match: any) => {
    if (!selectedPet) return;
    try {
      await breedingApi.createRequest({
        petId: selectedPet.id,
        matchPetId: match.pet.id,
        notes: `希望能与${match.pet.name}配种`,
      });
      alert('配种请求已发送！');
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '发送失败');
    }
  };

  const handleConfirm = async (id: number) => {
    try {
      await breedingApi.confirmRequest(id);
      alert('已确认配种请求');
      loadData();
    } catch (err) {
      alert('操作失败');
    }
  };

  const handleReject = async (id: number) => {
    try {
      await breedingApi.rejectRequest(id);
      alert('已拒绝配种请求');
      loadData();
    } catch (err) {
      alert('操作失败');
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64">加载中...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-800">繁育配种</h2>
        <p className="text-gray-500 text-sm mt-1">为您的爱宠找到最佳伴侣</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-4">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('match')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'match'
                ? 'bg-primary-500 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            智能匹配
          </button>
          <button
            onClick={() => setActiveTab('requests')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'requests'
                ? 'bg-primary-500 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            配种请求 ({requests.length})
          </button>
        </div>
      </div>

      {activeTab === 'match' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-xl shadow-sm p-5">
            <h3 className="font-semibold text-gray-800 mb-4">选择宠物</h3>
            <div className="space-y-2">
              {pets.map((pet) => (
                <button
                  key={pet.id}
                  onClick={() => setSelectedPet(pet)}
                  className={`w-full p-3 rounded-lg border text-left transition ${
                    selectedPet?.id === pet.id
                      ? 'border-primary-500 bg-primary-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{pet.species === '狗' ? '🐕' : '🐱'}</span>
                    <div>
                      <p className="font-medium text-gray-800">{pet.name}</p>
                      <p className="text-xs text-gray-500">{pet.breed}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="bg-white rounded-xl shadow-sm p-5">
              <h3 className="font-semibold text-gray-800 mb-4">
                {selectedPet ? `${selectedPet.name} 的匹配结果` : '请选择宠物'}
              </h3>
              {!selectedPet ? (
                <p className="text-center text-gray-400 py-12">请从左侧选择您的宠物</p>
              ) : matches.length === 0 ? (
                <p className="text-center text-gray-400 py-12">暂无匹配结果</p>
              ) : (
                <div className="space-y-4">
                  {matches.map((match, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-lg border border-gray-200 hover:border-primary-300 transition"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center text-3xl">
                            {match.pet.species === '狗' ? '🐕' : '🐱'}
                          </div>
                          <div>
                            <p className="font-bold text-gray-800 text-lg">{match.pet.name}</p>
                            <p className="text-gray-500">{match.pet.breed}</p>
                            <p className="text-sm text-gray-400 mt-1">
                              主人：{match.pet.owner?.name}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-bold text-primary-600">
                            {match.score.toFixed(0)}%
                          </div>
                          <p className="text-xs text-gray-500">匹配度</p>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between">
                        <div className="text-sm text-gray-500">
                          建议配种时间：
                          {match.suggestedDates?.slice(0, 3).map((d: string, i: number) => (
                            <span key={i} className="inline-block ml-2 px-2 py-1 bg-gray-100 rounded">
                              {format(new Date(d), 'MM-dd')}
                            </span>
                          ))}
                        </div>
                        <button
                          onClick={() => handleSendRequest(match)}
                          className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg text-sm font-medium transition"
                        >
                          发送配种请求
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'requests' && (
        <div className="bg-white rounded-xl shadow-sm p-5">
          {requests.length === 0 ? (
            <p className="text-center text-gray-400 py-12">暂无配种请求</p>
          ) : (
            <div className="space-y-4">
              {requests.map((req) => (
                <div key={req.id} className="p-4 rounded-lg border border-gray-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-6">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{req.malePet?.species === '狗' ? '🐕' : '🐱'}</span>
                        <div>
                          <p className="font-medium">{req.malePet?.name}</p>
                          <p className="text-xs text-gray-500">{req.requester?.name}</p>
                        </div>
                      </div>
                      <span className="text-2xl text-gray-300">💕</span>
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{req.femalePet?.species === '狗' ? '🐕' : '🐱'}</span>
                        <div>
                          <p className="font-medium">{req.femalePet?.name}</p>
                          <p className="text-xs text-gray-500">{req.receiver?.name}</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-primary-600 font-bold">{req.matchScore.toFixed(0)}%</span>
                      <span
                        className={`px-3 py-1 rounded-full text-sm ${
                          req.status === 'CONFIRMED'
                            ? 'bg-green-100 text-green-700'
                            : req.status === 'PENDING'
                            ? 'bg-yellow-100 text-yellow-700'
                            : req.status === 'CANCELLED'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {req.status === 'PENDING'
                          ? '待确认'
                          : req.status === 'CONFIRMED'
                          ? '已确认'
                          : req.status === 'CANCELLED'
                          ? '已拒绝'
                          : req.status}
                      </span>
                      {req.status === 'PENDING' && req.receiverId === useStore.getState().user?.id && (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleConfirm(req.id)}
                            className="px-3 py-1 bg-green-500 text-white rounded text-sm"
                          >
                            确认
                          </button>
                          <button
                            onClick={() => handleReject(req.id)}
                            className="px-3 py-1 bg-red-500 text-white rounded text-sm"
                          >
                            拒绝
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import { useStore } from '../store';
export default BreedingPage;
