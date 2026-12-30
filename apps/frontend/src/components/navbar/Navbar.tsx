import {
  CalendarCog,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  Clock,
  LayoutDashboard,
  LucideIcon,
  Settings,
  UserRound,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { IconType } from 'react-icons';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { tabs } from '@/config/navigation';
import { Avatar } from 'antd';
import { authClient, canManageSchedules } from '@/lib/auth-client';
import { useRouter } from 'next/navigation';
import useAppNotification from '@/hooks/useAppNotification';
import Image from 'next/image';
import Button from '../button/Button';
import { userApi } from '@/lib/api';
import './Navbar.scss';

interface NavItem {
  logo: LucideIcon | IconType;
  name: string;
  link: string;
}

export default function Navbar() {
  const common = useTranslations('Common');
  const login = useTranslations('LoginPage');
  const navigation = useTranslations('Navigation');
  const router = useRouter();
  const userId = authClient.useSession().data?.user.id;
  const [user, setUser] = useState({ firstName: '', lastName: '', job: '' });

  const { data: session } = authClient.useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [select, setSelect] = useState(navigation('dashboard'));

  const navItems: NavItem[] = [
    {
      logo: LayoutDashboard,
      name: navigation('dashboard'),
      link: tabs.dashboard.href,
    },
    { logo: Clock, name: navigation('timeClock'), link: tabs.timeClock.href },
    {
      logo: ClipboardList,
      name: navigation('timesheet'),
      link: tabs.timesheet.href,
    },
    {
      logo: CalendarDays,
      name: navigation('schedule'),
      link: tabs.schedule.href,
    },
    // Admins and managers only, like the API that creates and assigns schedules.
    ...(canManageSchedules(session?.user)
      ? [
          {
            logo: CalendarCog,
            name: navigation('scheduleManagement'),
            link: tabs.scheduleManagement.href,
          },
        ]
      : []),
    { logo: Users, name: navigation('teams'), link: tabs.teams.href },
    {
      logo: UserRound,
      name: navigation('employees'),
      link: tabs.employees.href,
    },
    {
      logo: ChartColumn,
      name: navigation('reports'),
      link: tabs.reports.href,
    },
  ];

  const { notify } = useAppNotification();

  const handleLogout = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);

    try {
      const { error } = await authClient.signOut();

      if (error) {
        notify('error', {
          title: login('errors.signOutFailed'),
          description: error.message ?? login('errors.signOutFailed'),
        });
        return;
      }

      router.replace('/login');
      router.refresh();
    } catch {
      notify('error', {
        title: login('errors.signOutFailed'),
        description: login('errors.serverUnavailable'),
      });
    } finally {
      setIsSigningOut(false);
    }
  };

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
    <div className="extranet-navbar">
      <div>
        <Link className="extranet-navbar-header" href={tabs.dashboard.href}>
          <Image
            src="/tempoo_icon.png"
            alt={common('logoAlt')}
            width={48}
            height={48}
          />
          <div>
            <h3>{common('appName')}</h3>
            <p className="text-uppercase">{navigation('tagline')}</p>
          </div>
        </Link>
        <div className="extranet-navbar-container">
          <div className="extranet-navbar-container__upper text-uppercase">
            {navigation('workspace')}
          </div>
          <ul>
            {navItems.map((value, index) => {
              return (
                <li key={index}>
                  <Link
                    href={value.link}
                    className={`extranet-navbar-container-link ${value.name === select ? 'extranet-navbar-container__selected' : ''}`}
                    onClick={() => setSelect(value.name)}
                  >
                    <div className="extranet-navbar-container-link-element">
                      <value.logo
                        className={`${
                          value.name === select
                            ? 'extranet-navbar-container-link-element-text__selected'
                            : ''
                        }`}
                        size={17}
                      />
                      <div
                        className={`extranet-navbar-container-link-element-text ${
                          value.name === select
                            ? 'extranet-navbar-container-link-element-text__selected'
                            : ''
                        }`}
                      >
                        {value.name}
                      </div>
                    </div>
                    {value.name === select && (
                      <div className="extranet-navbar-container__point"></div>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="extranet-navbar-footer">
        <div className="extranet-navbar-footer-settings">
          <Link
            className={`extranet-navbar-footer-settings-btn ${
              tabs.settings.labelKey === select
                ? 'extranet-navbar-footer-settings-btn__selected'
                : ''
            }`}
            onClick={() => setSelect(tabs.settings.labelKey)}
            href={tabs.settings.href}
          >
            <Settings
              className="extranet-navbar-footer-settings__logo"
              size={17}
            />
            <span className="extranet-navbar-footer-settings-btn__text">
              {navigation('settings')}
            </span>
            {tabs.settings.labelKey === select && (
              <div className="extranet-navbar-container__point extranet-navbar-footer-settings-btn__point"></div>
            )}
          </Link>
        </div>
        <div>
          <div className="extranet-navbar-footer-logout">
            <Avatar shape="circle" className="extranet-navbar-footer__avatar">
              {user.firstName[0]}
              {user.lastName[0]}
            </Avatar>
            <div className="extranet-navbar-footer-logout-container">
              <div>
                <p className="extranet-navbar-footer-logout-container__name">
                  {user.firstName} {user.lastName}
                </p>
                <p className="extranet-navbar-footer-logout-container__role">
                  {user.job}
                </p>
              </div>
              <Button
                variant="logout"
                onClick={handleLogout}
                disabled={isSigningOut}
                aria-label={common('signOut')}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
