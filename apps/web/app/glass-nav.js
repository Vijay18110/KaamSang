'use client';
import { useRouter } from 'next/navigation';
import { Activity, Building2, ClipboardList, Compass, UserRound } from 'lucide-react';

const NAV_ITEMS = [
  { key: 'explore', label: 'Explore', href: '/', Icon: Compass, tip: 'Browse nearby kaam & skilled workers' },
  { key: 'activity', label: 'Activity', href: '/dashboard/activity', Icon: Activity, tip: 'Bookings, applications & messages' },
  { key: 'posts', label: 'My Posts', href: '/dashboard/posts', Icon: ClipboardList, tip: 'Manage your skills & kaam posts' },
  { key: 'business', label: 'Business', href: '/dashboard/business', Icon: Building2, tip: 'Organizations & team hiring' },
  { key: 'profile', label: 'Profile', href: '/dashboard/profile', Icon: UserRound, tip: 'Account, phone & availability' },
];

export default function GlassNav({ active = 'explore', unreadCount = 0, onNavigate }) {
  const router = useRouter();
  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.key === active)
  );

  function handleClick(item) {
    if (onNavigate) {
      const handled = onNavigate(item);
      if (handled === false) return;
    }
    router.push(item.href);
  }

  return (
    <div className="glass-dock-wrap">
      <nav
        className="glass-dock"
        aria-label="App navigation"
        style={{ '--active-index': activeIndex, '--item-count': NAV_ITEMS.length }}
      >
        <div className="glass-dock-slider" aria-hidden="true">
          <span className="glass-dock-beam" />
          <span className="glass-dock-glow" />
        </div>

        {NAV_ITEMS.map((item) => {
          const isActive = item.key === active;
          const Icon = item.Icon;
          return (
            <button
              key={item.key}
              type="button"
              className={`glass-dock-item ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              data-tip={item.tip}
              onClick={() => handleClick(item)}
            >
              <span className="glass-dock-icon">
                <Icon size={19} aria-hidden="true" />
                {item.key === 'activity' && unreadCount > 0 && (
                  <span className="glass-dock-badge" aria-label={`${unreadCount} unread notifications`}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </span>
              <span className="glass-dock-label">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
