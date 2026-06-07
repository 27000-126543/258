import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { consultationApi } from '../api';
import type { Consultation } from '../types';
import { useStore } from '../store';
import { format } from 'date-fns';

const ConsultationDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useStore();
  const [consultation, setConsultation] = useState<Consultation | null>(null);
  const [message, setMessage] = useState('');
  const [replyForm, setReplyForm] = useState({
    message: '',
    diagnosis: '',
    prescription: '',
    isDifficultCase: false,
    referralReason: '',
  });
  const [loading, setLoading] = useState(true);

  const isVet = user?.role === 'VET';

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await consultationApi.get(parseInt(id));
      setConsultation(res.data);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!message.trim() || !id) return;
    try {
      await consultationApi.sendMessage(parseInt(id), message);
      setMessage('');
      loadData();
    } catch (err) {
      alert('发送失败');
    }
  };

  const handleVetReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    try {
      await consultationApi.reply(parseInt(id), replyForm);
      setReplyForm({ message: '', diagnosis: '', prescription: '', isDifficultCase: false, referralReason: '' });
      loadData();
    } catch (err) {
      alert('提交失败');
    }
  };

  if (loading || !consultation) {
    return <div className="flex items-center justify-center h-64">加载中...</div>;
  }

  return (
    <div className="space-y-6">
      <Link to="/consultations" className="text-primary-600 hover:underline text-sm inline-flex items-center">
        ← 返回问诊列表
      </Link>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="p-6 border-b">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-xl font-bold text-gray-800">
                {consultation.pet?.name} 的问诊
              </h2>
              <p className="text-gray-500 mt-1">
                主人：{consultation.owner?.name} · 兽医：{consultation.vet?.name || '待分配'}
              </p>
            </div>
            <div className="flex gap-2">
              {consultation.isDifficultCase && (
                <span className="px-3 py-1 bg-red-100 text-red-600 rounded-full text-sm">
                  疑难杂症
                </span>
              )}
              <span
                className={`px-3 py-1 rounded-full text-sm ${
                  consultation.status === 'COMPLETED'
                    ? 'bg-green-100 text-green-700'
                    : 'bg-blue-100 text-blue-700'
                }`}
              >
                {consultation.status === 'COMPLETED' ? '已完成' : '进行中'}
              </span>
            </div>
          </div>
          <div className="mt-4 p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-500 mb-1">症状描述</p>
            <p className="text-gray-800">{consultation.symptoms}</p>
          </div>
          {consultation.diagnosis && (
            <div className="mt-4 p-4 bg-primary-50 rounded-lg">
              <p className="text-sm text-primary-600 mb-1">诊断结果</p>
              <p className="text-gray-800 font-medium">{consultation.diagnosis}</p>
              {consultation.prescription && (
                <p className="text-gray-600 mt-2">处方：{consultation.prescription}</p>
              )}
            </div>
          )}
        </div>

        <div className="p-6 max-h-96 overflow-y-auto space-y-4">
          <h3 className="font-medium text-gray-700">对话记录</h3>
          {(consultation as any).chatMessages?.length === 0 ? (
            <p className="text-center text-gray-400 py-8">暂无对话</p>
          ) : (
            (consultation as any).chatMessages?.map((msg: any) => (
              <div
                key={msg.id}
                className={`flex ${msg.senderId === user?.id ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-xs px-4 py-2 rounded-2xl ${
                    msg.senderId === user?.id
                      ? 'bg-primary-500 text-white rounded-br-none'
                      : 'bg-gray-100 text-gray-800 rounded-bl-none'
                  }`}
                >
                  <p>{msg.message}</p>
                  <p
                    className={`text-xs mt-1 ${
                      msg.senderId === user?.id ? 'text-primary-200' : 'text-gray-400'
                    }`}
                  >
                    {format(new Date(msg.createdAt), 'HH:mm')}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        {consultation.status !== 'COMPLETED' && (
          <div className="p-4 border-t">
            <div className="flex gap-2">
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="输入消息..."
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
              />
              <button
                onClick={handleSendMessage}
                className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg transition"
              >
                发送
              </button>
            </div>
          </div>
        )}

        {isVet && consultation.status !== 'COMPLETED' && (
          <div className="p-6 border-t bg-gray-50">
            <h3 className="font-medium text-gray-700 mb-4">兽医回复</h3>
            <form onSubmit={handleVetReply} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">回复消息</label>
                <textarea
                  value={replyForm.message}
                  onChange={(e) => setReplyForm({ ...replyForm, message: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg outline-none h-20 resize-none"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">诊断结果</label>
                  <input
                    type="text"
                    value={replyForm.diagnosis}
                    onChange={(e) => setReplyForm({ ...replyForm, diagnosis: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg outline-none"
                    placeholder="填写诊断将结束问诊"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">处方建议</label>
                  <input
                    type="text"
                    value={replyForm.prescription}
                    onChange={(e) => setReplyForm({ ...replyForm, prescription: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={replyForm.isDifficultCase}
                    onChange={(e) =>
                      setReplyForm({ ...replyForm, isDifficultCase: e.target.checked })
                    }
                    className="rounded"
                  />
                  <span className="text-sm text-gray-700">标记为疑难杂症</span>
                </label>
              </div>
              {replyForm.isDifficultCase && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">转诊原因</label>
                  <textarea
                    value={replyForm.referralReason}
                    onChange={(e) => setReplyForm({ ...replyForm, referralReason: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg outline-none h-20 resize-none"
                  />
                </div>
              )}
              <button
                type="submit"
                className="w-full py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition"
              >
                提交回复
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

export default ConsultationDetailPage;
