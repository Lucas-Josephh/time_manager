'use client';

import { useEffect, useState } from 'react';
import Button from '@/components/button/Button';
import { useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { tabs } from '@/config/navigation';
import { Bell, ChevronDown, LogOut, Menu, Settings, User } from 'lucide-react';
import { Dropdown, MenuProps } from 'antd';
import { authClient } from '@/lib/auth-client';
import { userApi } from '@/lib/api';
import './LayoutHeader.scss';
import UserSummary from '../userSummary/UserSummary';

export default function DashboardHeader() {
  const pathname = usePathname();
  const common = useTranslations('Common');
  const navigation = useTranslations('Navigation');
  const userId = authClient.useSession().data?.user.id;
  const [user, setUser] = useState({ firstName: '', lastName: '', job: '' });

  const tabItems = Object.values(tabs);
  const menuItems: MenuProps['items'] = [
    {
      label: navigation('profile'),
      key: '0',
      icon: <User />,
    },
    {
      label: navigation('settings'),
      key: '1',
      icon: <Settings />,
    },
    {
      type: 'divider',
    },
    {
      label: common('signOut'),
      key: '2',
      icon: <LogOut />,
      danger: true,
    },
  ];

  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = (href: string) =>
    pathname === href || (href != '/' && pathname.startsWith(`${href}/`));

  const currentTab = tabItems.find((tab) => isActive(tab.href));

  useEffect(() => {
    if (!userId) return;

    userApi.getUser(userId).then((result) =>
      setUser({
        firstName: result.firstname,
        lastName: result.lastname,
        job: result.job ?? '—',
      }),
    );
  }, [userId]);

  return (
    <header className="dashboard-header">
      <div className="dashboard-header-main">
        <Button
          className="dashboard-menu-toggle"
          variant="secondary"
          icon={Menu}
          onClick={() => setMenuOpen(true)}
          aria-label={navigation('open')}
          aria-expanded={menuOpen}
        ></Button>
        <div className="dashboard-header-nav">
          <p>
            {common('appName')}
            {currentTab && <span> / {navigation(currentTab.labelKey)}</span>}
          </p>
          {currentTab && <h4> {navigation(currentTab.labelKey)}</h4>}
        </div>
      </div>
      <Dropdown menu={{ items: menuItems }} trigger={['click']}>
        <div className="dashboard-header-actions">
          <Button variant="secondary" icon={Bell}></Button>
          <Button variant="secondary" className="user-actions">
            <UserSummary
              userName={`${user.firstName} ${user.lastName}`.trim()}
              userRole={user.job}
            />
            {/* <Avatar>
              {user.firstName[0]}
              {user.lastName[0]}
            </Avatar>
            <div className="dashboard-header-actions-info">
              <p>
                {user.firstName} {user.firstName}
              </p>
              <p className="dashboard-header-actions-info__role">{user.job}</p>
            </div> */}

            <ChevronDown />
          </Button>
        </div>
      </Dropdown>
    </header>
  );
}
