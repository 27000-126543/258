import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { useState } from 'react';

const Layout = () => {
  const { user, logout, unreadCount } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);

  const roleLabels: Record<string, string> = {
    OWNER: '宠物主人',
    BREEDER: '繁育员',
    VET: '兽医',
    ADMIN: '管理员',
  };

  const menuItems = [
    { path: '/', label: '首页', icon: '🏠', roles: ['OWNER', 'BREEDER', 'VET', 'ADMIN'] },
    { path: '/pets', label: '我的宠物', icon: '🐾', roles: ['OWNER', 'BREEDER', 'VET', 'ADMIN'] },
    { path: '/breeding', label: '繁育配种', icon: '💕', roles: ['OWNER', 'BREEDER'] },
    { path: '/consultations', label: '在线问诊', icon: '💊', roles: ['OWNER', 'VET'] },
    { path: '/services', label: '服务预约', icon: '🛁', roles: ['OWNER'] },
    { path: '/market', label: '宠物交易', icon: '🛒', roles: ['OWNER', 'BREEDER'] },
    { path: '/insurance', label: '保险报销', icon: '📋', roles: ['OWNER', 'VET'] },
    { path: '/admin', label: '管理后台', icon: '⚙️', roles: ['ADMIN'] },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <aside className="w-64 bg-white shadow-lg flex flex-col">
        <div className="p-6 border-b">
          <h1 className="text-xl font-bold text-primary-600">🐾 宠物健康平台</h1>
          <p className="text-sm text-gray-500 mt-1">Pet Health Platform</p>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {menuItems
            .filter((item) => user && item.roles.includes(user.role))
            .map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                  location.pathname === item.path
                    ? 'bg-primary-100 text-primary-700 font-medium'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <span className="text-xl">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            ))}
        </nav>

        <div className="p-4 border-t">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center text-primary-600 font-bold">
              {user?.name.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-800 truncate">{user?.name}</p>
              <p className="text-xs text-gray-500">{user && roleLabels[user.role]}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="mt-3 w-full px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            退出登录
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col">
        <header className="bg-white shadow-sm px-8 py-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-800">
            {menuItems.find((m) => m.path === location.pathname)?.label || '控制台'}
          </h2>
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2 text-gray-600 hover:bg-gray-100 rounded-full"
            >
              🔔
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            {showNotifications && (
              <div className="absolute right-0 top-12 w-80 bg-white rounded-lg shadow-xl border z-50">
                <div className="p-4 border-b flex justify-between items-center">
                  <h3 className="font-medium">通知消息</h3>
                  <button className="text-xs text-primary-600 hover:underline">全部已读</button>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  {useStore.getState().notifications.slice(0, 5).map((n) => (
                    <div
                      key={n.id}
                      className={`p-4 border-b hover:bg-gray-50 cursor-pointer ${
                        !n.isRead ? 'bg-blue-50' : ''
                      }`}
                    >
                      <p className="font-medium text-sm text-gray-800">{n.title}</p>
                      <p className="text-xs text-gray-500 mt-1">{n.message}</p>
                    </div>
                  ))}
                  {useStore.getState().notifications.length === 0 && (
                    <p className="p-8 text-center text-gray-400 text-sm">暂无通知</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-8 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
