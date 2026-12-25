'use client';
import { relativeTime } from './localize.mjs';
import { useLanguage } from './language';
import { checkout } from './checkout';
import { applicationClosed } from './deadline';
import { apiFetch, saveSession, clearSession, friendlyError, readJsonResponse } from './auth-client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Moderation from './moderation';
import Select from './select';
import AppShell from './app-shell';
import LocationMap, { QUICK_CITIES } from './location-map';
import ModalDialog, { closeDialogWithAnimation } from './ui-dialog';
import ActionModalForm from './action-modal-form';
import AuthShowcase from './auth-showcase';
import CardMenu from './card-menu';
import {
  Activity,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Award,
  Ban,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  CalendarPlus,
  Check,
  ChevronDown,
  ClipboardList,
  Clock,
  Compass,
  Copy,
  Flag,
  HardHat,
  Heart,
  HeartHandshake,
  Laptop,
  Layers,
  LayoutGrid,
  List,
  LocateFixed,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Palette,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Star,
  Store,
  Truck,
  UserRound,
  Users,
  X,
  Zap,
  Milk,
} from 'lucide-react';

const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

function formatRelativeTime(iso, language = 'en') {
  if (language !== 'en') return relativeTime(iso, language);
  if (!iso) return '';
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms) || ms < 0) return '';
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return mins <= 1 ? 'Just now' : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

const PHOTO_TONES = [
  ['#5b52e5', '#16876a'],
  ['#0f766e', '#2563eb'],
  ['#4f46e5', '#9333ea'],
  ['#0284c7', '#0d9488'],
  ['#1e3a8a', '#4338ca'],
  ['#047857', '#0369a1'],
];

function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'KS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getToneForName(name) {
  let hash = 0;
  const s = String(name || '');
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return PHOTO_TONES[hash % PHOTO_TONES.length];
}

function ProfilePhoto({ src, name, status }) {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [src]);

  const showImg = Boolean(src) && !broken;
  const [toneA, toneB] = getToneForName(name);

  return (
    <>
      {showImg ? (
        <img src={src} alt={name} onError={() => setBroken(true)} />
      ) : (
        <span
          className="card-photo-placeholder"
          style={{ '--ph-a': toneA, '--ph-b': toneB }}
          aria-hidden="true"
        >
          <span className="card-photo-initials">{getInitials(name)}</span>
        </span>
      )}
      <span className={`card-portrait-status ${status || 'schedule_not_set'}`} aria-hidden="true" />
    </>
  );
}

const CATEGORIES = [
  { name: 'Agriculture', Icon: Sprout },
  { name: 'Dairy', Icon: Milk },
  { name: 'Construction', Icon: HardHat },
  { name: 'Electrical', Icon: Zap },
  { name: 'Cleaning', Icon: Sparkles },
  { name: 'Care', Icon: HeartHandshake },
  { name: 'Delivery', Icon: Truck },
  { name: 'Teaching', Icon: BookOpen },
  { name: 'Digital', Icon: Laptop },
  { name: 'Retail', Icon: Store },
];

export default function Home() {
  const { tr, language, localize } = useLanguage();
  const router = useRouter();
  const uid = useId();
  const areaDialogRef = useRef(null);
  const mobileDrawerRef = useRef(null);
  const mobileScrollerRef = useRef(null);
  const mobileSheetRef = useRef(null);
  const drawerSettledRef = useRef(false);
  const loadMoreRef = useRef(null);
  const fetchingPageRef = useRef(0);
  const lastFeedKeyRef = useRef('');
  const pendingPaymentRef = useRef(null);

  const [area, setArea] = useState(null);
  const [areaOpen, setAreaOpen] = useState(false);
  const [areaDraft, setAreaDraft] = useState({ city: '', locality: '', radiusKm: 10 });
  const [areaInitialized, setAreaInitialized] = useState(false);

  const [tab, setTab] = useState('work');
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [modal, setModal] = useState('');
  const [token, setToken] = useState('');
  const [me, setMe] = useState(null);
  const [toast, setToast] = useState(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookingReceipt, setBookingReceipt] = useState(null);

  const [selected, setSelected] = useState(null);
  const [detailItem, setDetailItem] = useState(null);
  const [detailReviews, setDetailReviews] = useState({ loading: false, items: [] });

  const [isAdmin, setIsAdmin] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [moderation, setModeration] = useState(false);
  const [organizations, setOrganizations] = useState([]);

  const [draftFilters, setDraftFilters] = useState({
    category: '',
    city: '',
    workType: '',
    minBudget: '',
    maxBudget: '',
  });
  const [filters, setFilters] = useState({
    category: '',
    city: '',
    workType: '',
    minBudget: '',
    maxBudget: '',
  });
  const [personDraft, setPersonDraft] = useState({
    category: '',
    city: '',
    rateType: '',
    minRate: '',
    maxRate: '',
  });
  const [personFilters, setPersonFilters] = useState({
    category: '',
    city: '',
    rateType: '',
    minRate: '',
    maxRate: '',
  });
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [availableNow, setAvailableNow] = useState(false);
  const [sortBy, setSortBy] = useState('default');
  const [savedIds, setSavedIds] = useState(new Set());
  const [savedKaamIds, setSavedKaamIds] = useState(new Set());
  const [savedOnly, setSavedOnly] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState('');
  const [pendingRoute, setPendingRoute] = useState('');
  const [headerHidden, setHeaderHidden] = useState(false);

  function pushToast(text, tone = 'success') {
    setToast({ id: Date.now(), text, tone });
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // Dismiss focus-pinned [data-tip] tooltips when tapping or clicking outside
  useEffect(() => {
    const onPointerDown = (e) => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && active.hasAttribute('data-tip') && !active.contains(e.target)) {
        active.blur();
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, []);

  // Track scroll position for Back-to-Top button & fallback sticky header hide
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const supportsScrollState = CSS.supports('container-type', 'scroll-state');
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = Math.max(0, Math.min(window.scrollY, document.documentElement.scrollHeight - window.innerHeight));
      setShowTopBtn(y > 900);
      if (!supportsScrollState && y !== lastY) {
        setHeaderHidden(y > lastY && y > 76);
        lastY = y;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Load saved area non-blockingly on mount
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ks-area') || 'null');
      if ((Number.isFinite(saved?.lat) && Number.isFinite(saved?.lng)) || (saved?.city && saved?.locality)) {
        setArea(saved);
        setAreaDraft({ radiusKm: 10, ...saved });
      }
    } catch {
      // ignore storage errors
    } finally {
      setAreaInitialized(true);
    }
  }, []);

  // Sync auth token & locally bookmarked kaam + URL quick action
  useEffect(() => {
    const sync = () => setToken(localStorage.getItem('ks-token') || '');
    sync();
    try {
      const savedKaam = JSON.parse(localStorage.getItem('ks-saved-kaam') || '[]');
      if (Array.isArray(savedKaam)) setSavedKaamIds(new Set(savedKaam));
    } catch {
      // ignore storage errors
    }
    try {
      const params = new URLSearchParams(window.location.search);
      const nextTab = params.get('tab');
      if (nextTab === 'people' || nextTab === 'work') {
        setTab(nextTab);
      }
      const nextQ = params.get('q');
      if (nextQ) {
        setQuery(nextQ);
        setSubmitted(nextQ);
      }
      const act = params.get('action');
      if (act === 'login' || act === 'register') {
        setModal(`auth/${act}`);
        window.history.replaceState({}, '', '/');
      } else if (act === 'post' || act === 'listing') {
        const currentToken = localStorage.getItem('ks-token') || '';
        if (currentToken) {
          setModal(act);
        } else {
          setPendingAction(act);
          setModal('auth/login');
        }
        window.history.replaceState({}, '', '/');
      }
    } catch {
      // ignore URL errors
    }
    const onTabSwitch = (ev) => {
      if (ev?.detail === 'people' || ev?.detail === 'work') {
        setTab(ev.detail);
        setPage(1);
      }
    };
    window.addEventListener('ks-explore-tab', onTabSwitch);
    window.addEventListener('ks-session', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('ks-explore-tab', onTabSwitch);
      window.removeEventListener('ks-session', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  // Debounce live keyword search
  useEffect(() => {
    const timer = setTimeout(() => {
      setSubmitted(query);
      setPage(1);
    }, 320);
    return () => clearTimeout(timer);
  }, [query]);

  // Load user info, unread notifications, saved skills, and organizations when signed in
  useEffect(() => {
    let active = true;
    if (!token) {
      setMe(null);
      setIsAdmin(false);
      setUnreadCount(0);
      setOrganizations([]);
      setSavedIds(new Set());
      return;
    }
    Promise.all([
      apiFetch(`${base}/me`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => (r.ok ? r.json() : null)),
      apiFetch(`${base}/notifications`, { headers: { Authorization: `Bearer ${token}` } }).then((r) =>
        r.ok ? r.json() : { data: [] }
      ),
      apiFetch(`${base}/organizations`, { headers: { Authorization: `Bearer ${token}` } }).then((r) =>
        r.ok ? r.json() : { data: [] }
      ),
      apiFetch(`${base}/saved`, { headers: { Authorization: `Bearer ${token}` } }).then((r) =>
        r.ok ? r.json() : { data: [] }
      ),
    ])
      .then(([user, notifRes, orgRes, savedRes]) => {
        if (!active) return;
        setMe(user || null);
        setIsAdmin(Boolean(user?.is_admin));
        setUnreadCount((notifRes?.data || []).filter((n) => !n.read).length);
        setOrganizations(orgRes?.data || []);
        setSavedIds(new Set((savedRes?.data || []).map((s) => s.id)));
      })
      .catch(() => {
        if (active) {
          setMe(null);
          setIsAdmin(false);
        }
      });
    return () => {
      active = false;
    };
  }, [token]);

  // Fetch marketplace results (seamless append for page > 1)
  const [feedRevision, refreshFeed] = useState(0);
  const feedKey = useMemo(
    () => JSON.stringify({ tab, submitted, filters, personFilters, availableNow, area, token, feedRevision }),
    [tab, submitted, filters, personFilters, availableNow, area, token, feedRevision]
  );

  useEffect(() => {
    if (!areaInitialized) return;
    if (!area) {
      setItems([]);
      setPagination(null);
      setLoading(false);
      setLoadingMore(false);
      return;
    }

    const isFreshFeed = page === 1 || lastFeedKeyRef.current !== feedKey;
    if (isFreshFeed) {
      lastFeedKeyRef.current = feedKey;
      if (page !== 1) {
        setPage(1);
        return;
      }
    }

    let active = true;
    fetchingPageRef.current = page;
    if (isFreshFeed) {
      setLoading(true);
      setLoadingMore(false);
    } else {
      setLoadingMore(true);
    }
    setError(false);

    const trimmedQ = submitted.trim();
    const isCodeSearch = /^KS[A-Z0-9]{4,12}$/i.test(trimmedQ);
    const params = new URLSearchParams(
      isCodeSearch
        ? { q: trimmedQ.toUpperCase() }
        : Number.isFinite(area.lat) && Number.isFinite(area.lng)
        ? { q: submitted, lat: String(area.lat), lng: String(area.lng), radiusKm: String(area.radiusKm || 10) }
        : { q: submitted, city: area.city, locality: area.locality }
    );
    params.set('page', String(page));
    params.set('limit', '24');
    if (tab === 'people' && availableNow) params.set('availableNow', 'true');
    const activeFilters = tab === 'work' ? filters : personFilters;
    for (const [key, value] of Object.entries(activeFilters)) {
      if (value !== '' && key !== 'city') params.set(key, value);
    }

    apiFetch(`${base}/${tab === 'people' ? 'listings' : 'work-posts'}?${params}`, token ? { headers: { Authorization: `Bearer ${token}` } } : {})
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => {
        if (!active) return;
        const incoming = d.data || [];
        if (isFreshFeed) {
          setItems(incoming);
        } else {
          setItems((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            const next = [...prev];
            for (const row of incoming) {
              if (!seen.has(row.id)) {
                seen.add(row.id);
                next.push(row);
              }
            }
            return next;
          });
        }
        setPagination(d.pagination || null);
      })
      .catch(() => {
        if (active && isFreshFeed) setError(true);
      })
      .finally(() => {
        if (active) {
          fetchingPageRef.current = 0;
          setLoading(false);
          setLoadingMore(false);
        }
      });

    return () => {
      active = false;
    };
  }, [areaInitialized, feedKey, page]);

  // Proactive background prefetch on scroll (loads next batch ~900px before user hits bottom)
  const hasMore = Boolean(pagination && page < pagination.totalPages);
  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || loading || loadingMore || error || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          const nextPage = page + 1;
          if (fetchingPageRef.current !== nextPage) {
            fetchingPageRef.current = nextPage;
            setPage(nextPage);
          }
        }
      },
      { rootMargin: '900px 0px', threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loading, loadingMore, error, hasMore, page, items.length]);

  // Area drawer native <dialog> management
  useEffect(() => {
    const dialog = areaDialogRef.current;
    if (!dialog) return;
    if (areaOpen) {
      dialog.removeAttribute('data-closing');
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      closeDialogWithAnimation(dialog);
    }
  }, [areaOpen]);

  useEffect(() => {
    const dialog = areaDialogRef.current;
    if (!dialog) return;
    const onCancel = (e) => {
      if (e.cancelable) {
        e.preventDefault();
        closeDialogWithAnimation(dialog);
      }
    };
    const onClose = () => {
      dialog.returnValue = '';
      setAreaOpen(false);
    };
    let pressedOutside = false;
    const isOutside = (e) => {
      const sheet = dialog.querySelector('.area-drawer');
      if (!sheet) return false;
      const r = sheet.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e) => {
      if (!('closedBy' in HTMLDialogElement.prototype)) pressedOutside = isOutside(e);
    };
    const onPointerUp = (e) => {
      if (!('closedBy' in HTMLDialogElement.prototype) && pressedOutside && isOutside(e)) {
        pressedOutside = false;
        closeDialogWithAnimation(dialog);
      }
    };
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('close', onClose);
    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('close', onClose);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  // Mobile swipeable navigation drawer (<dialog> + scroll-snap + IntersectionObserver)
  useEffect(() => {
    const drawer = mobileDrawerRef.current;
    const scroller = mobileScrollerRef.current;
    const sheet = mobileSheetRef.current;
    if (!drawer || !scroller || !sheet) return;

    const threshold = 1 / Math.max(window.innerWidth, 320);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        if (entry.intersectionRatio >= 0.75) {
          drawerSettledRef.current = true;
          return;
        }
        if (drawerSettledRef.current && entry.intersectionRatio < threshold && drawer.open) {
          drawerSettledRef.current = false;
          drawer.close();
          setMenuOpen(false);
        }
      },
      { root: drawer, threshold: [threshold, 0.75, 1] }
    );
    observer.observe(sheet);

    const onCancel = (e) => {
      if (e.cancelable) {
        e.preventDefault();
        closeMobileDrawer();
      }
    };
    const onClose = () => {
      drawerSettledRef.current = false;
      setMenuOpen(false);
    };
    const onBackdropClick = (e) => {
      if (drawer.open && !sheet.contains(e.target)) {
        closeMobileDrawer();
      }
    };
    drawer.addEventListener('cancel', onCancel);
    drawer.addEventListener('close', onClose);
    drawer.addEventListener('click', onBackdropClick);

    let scrollListener = null;
    if (!CSS.supports('animation-timeline: scroll()')) {
      scrollListener = () => {
        const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / Math.max(sheet.offsetWidth, 1)));
        drawer.style.setProperty('--drawer-backdrop', String(ratio));
      };
      scroller.addEventListener('scroll', scrollListener, { passive: true });
    }

    return () => {
      observer.disconnect();
      drawer.removeEventListener('cancel', onCancel);
      drawer.removeEventListener('close', onClose);
      drawer.removeEventListener('click', onBackdropClick);
      if (scrollListener) scroller.removeEventListener('scroll', scrollListener);
    };
  }, []);

  async function openMobileDrawer() {
    const drawer = mobileDrawerRef.current;
    const scroller = mobileScrollerRef.current;
    if (!drawer || !scroller) return;
    drawerSettledRef.current = false;
    setMenuOpen(true);
    if (!drawer.open) drawer.showModal();
    if (!CSS.supports('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    scroller.scrollTo({ left: 0, behavior: 'auto' });
    setTimeout(() => {
      if (drawer.open) drawerSettledRef.current = true;
    }, 360);
  }

  function closeMobileDrawer() {
    const drawer = mobileDrawerRef.current;
    const scroller = mobileScrollerRef.current;
    if (!drawer?.open) {
      setMenuOpen(false);
      return;
    }
    drawerSettledRef.current = true;
    if (scroller && scroller.scrollLeft < (mobileSheetRef.current?.offsetWidth || 200)) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
      setTimeout(() => {
        if (drawer.open) {
          drawer.close();
          setMenuOpen(false);
        }
      }, 280);
    } else {
      drawer.close();
      setMenuOpen(false);
    }
  }

  const sortedItems = useMemo(() => {
    let baseList = items;
    if (savedOnly) {
      baseList = items.filter((x) => (tab === 'people' ? savedIds.has(x.id) : savedKaamIds.has(x.id)));
    }
    if (sortBy === 'default') return baseList;
    const copy = [...baseList];
    if (sortBy === 'newest') {
      copy.sort((a, b) => Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0));
      return copy;
    }
    copy.sort((a, b) => {
      const valA = Number(a.rate ?? a.budget ?? 0);
      const valB = Number(b.rate ?? b.budget ?? 0);
      return sortBy === 'price_asc' ? valA - valB : valB - valA;
    });
    return copy;
  }, [items, sortBy, savedOnly, tab, savedIds, savedKaamIds]);

  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (submitted.trim()) chips.push({ key: 'q', label: `Search: "${submitted.trim()}"` });
    if (savedOnly) chips.push({ key: 'savedOnly', label: tab === 'people' ? tr("Saved skills") : tr("Saved kaam") });
    if (tab === 'work') {
      if (filters.category) chips.push({ key: 'category', label: `Category: ${filters.category}` });
      if (filters.workType) chips.push({ key: 'workType', label: `Type: ${filters.workType}` });
      if (filters.minBudget) chips.push({ key: 'minBudget', label: `Min ₹${filters.minBudget}` });
      if (filters.maxBudget) chips.push({ key: 'maxBudget', label: `Max ₹${filters.maxBudget}` });
    } else {
      if (availableNow) chips.push({ key: 'availableNow', label: tr("Available now") });
      if (personFilters.category) chips.push({ key: 'category', label: `Category: ${personFilters.category}` });
      if (personFilters.rateType) chips.push({ key: 'rateType', label: `Rate: Per ${personFilters.rateType}` });
      if (personFilters.minRate) chips.push({ key: 'minRate', label: `Min ₹${personFilters.minRate}` });
      if (personFilters.maxRate) chips.push({ key: 'maxRate', label: `Max ₹${personFilters.maxRate}` });
    }
    return chips;
  }, [submitted, savedOnly, tab, filters, personFilters, availableNow, tr]);

  const advancedFilterCount = useMemo(() => {
    const f = tab === 'work' ? filters : personFilters;
    return Object.entries(f).filter(([k, v]) => k !== 'city' && String(v || '').trim() !== '').length;
  }, [tab, filters, personFilters]);

  function clearChip(key) {
    setPage(1);
    if (key === 'q') {
      setQuery('');
      setSubmitted('');
      return;
    }
    if (key === 'savedOnly') {
      setSavedOnly(false);
      return;
    }
    if (key === 'availableNow') {
      setAvailableNow(false);
      return;
    }
    if (tab === 'work') {
      setDraftFilters((p) => ({ ...p, [key]: '' }));
      setFilters((p) => ({ ...p, [key]: '' }));
    } else {
      setPersonDraft((p) => ({ ...p, [key]: '' }));
      setPersonFilters((p) => ({ ...p, [key]: '' }));
    }
  }

  function resetAllFilters() {
    setPage(1);
    setQuery('');
    setSubmitted('');
    setSavedOnly(false);
    setAvailableNow(false);
    setSortBy('default');
    const emptyWork = { category: '', city: '', workType: '', minBudget: '', maxBudget: '' };
    const emptyPerson = { category: '', city: '', rateType: '', minRate: '', maxRate: '' };
    setDraftFilters(emptyWork);
    setFilters(emptyWork);
    setPersonDraft(emptyPerson);
    setPersonFilters(emptyPerson);
  }

  function applyArea(point, closeDrawer = true) {
    const next = {
      lat: point.lat,
      lng: point.lng,
      city: point.city || '',
      locality: point.locality || '',
      radiusKm: Number(point.radiusKm || areaDraft.radiusKm || 10),
    };
    localStorage.setItem('ks-area', JSON.stringify(next));
    setAreaDraft(next);
    setArea(next);
    setPage(1);
    if (closeDrawer) setAreaOpen(false);
  }

  function quickLocate() {
    if (!navigator.geolocation) {
      setAreaOpen(true);
      return;
    }
    pushToast(tr("Detecting your location…"), 'info');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        let city = '';
        let locality = '';
        try {
          const params = new URLSearchParams({
            latitude: String(lat),
            longitude: String(lng),
            localityLanguage: 'en',
          });
          const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`);
          if (res.ok) {
            const d = await res.json();
            city = d.city || d.locality || '';
            locality = d.locality && d.locality !== d.city ? d.locality : '';
          }
        } catch {}
        applyArea({ lat, lng, city, locality, radiusKm: area?.radiusKm || 10 }, false);
        pushToast(`Showing results near ${[locality, city].filter(Boolean).join(', ') || 'your pin'}.`);
      },
      () => {
        setAreaOpen(true);
        pushToast('Permission denied — choose a city or tap on the map.', 'info');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function changeRadiusQuick(nextRadius) {
    if (!area) return;
    const updated = { ...area, radiusKm: Number(nextRadius) };
    localStorage.setItem('ks-area', JSON.stringify(updated));
    setArea(updated);
    setAreaDraft(updated);
    setPage(1);
  }

  async function logout() {
    try {
      const r = await apiFetch(`${base}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok && r.status !== 401) throw Error();
      clearSession();
      setToken('');
      pushToast('Signed out cleanly.');
    } catch {
      pushToast('Could not sign out. Please try again.', 'error');
    }
  }

  async function openDetails(item) {
    setDetailItem(item);
    setDetailReviews({ loading: true, items: [] });
    try {
      const r = await apiFetch(`${base}/users/${item.user_id}/reviews`);
      if (r.ok) {
        const data = await r.json();
        setDetailReviews({ loading: false, items: data.data || [] });
      } else {
        setDetailReviews({ loading: false, items: [] });
      }
    } catch {
      setDetailReviews({ loading: false, items: [] });
    }
  }

  async function blockUser(item) {
    if (!token) {
      open('auth/login');
      return;
    }
    try {
      const r = await apiFetch(`${base}/blocks/${item.user_id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || 'Could not block this account');
      setDetailItem(null);
      setItems(rows => rows.filter(row => row.user_id !== item.user_id));
      refreshFeed(n => n + 1);
      pushToast('Account blocked. Manage blocks in Profile.');
    } catch (e) {
      pushToast(friendlyError(e), 'error');
    }
  }

  async function toggleSaveListing(item) {
    if (!token) {
      open('auth/login');
      return;
    }
    const alreadySaved = savedIds.has(item.id);
    try {
      const r = await apiFetch(`${base}/saved/${item.id}`, {
        method: alreadySaved ? 'DELETE' : 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw Error('Could not update saved skill');
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (alreadySaved) next.delete(item.id);
        else next.add(item.id);
        return next;
      });
      pushToast(alreadySaved ? 'Removed from saved skills.' : 'Skill saved to your profile.');
    } catch (e) {
      pushToast(friendlyError(e), 'error');
    }
  }

  function toggleSaveKaam(item) {
    const alreadySaved = savedKaamIds.has(item.id);
    setSavedKaamIds((prev) => {
      const next = new Set(prev);
      if (alreadySaved) next.delete(item.id);
      else next.add(item.id);
      try {
        localStorage.setItem('ks-saved-kaam', JSON.stringify([...next]));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    pushToast(alreadySaved ? 'Removed from saved kaam.' : 'Kaam saved for quick access.');
  }

  async function copyMemberCode(code) {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      pushToast(`Copied member code ${code}.`);
    } catch {
      pushToast(`Member code: ${code}`, 'info');
    }
  }

  async function shareItem(item) {
    if (!item) return;
    const price = item.rate ?? item.budget;
    const unit = item.rate_type || item.work_type || '';
    const loc = [item.locality, item.city].filter(Boolean).join(', ');
    const targetPath = tab === 'people'
      ? `/skill/${encodeURIComponent(item.id)}`
      : `/kaam/${encodeURIComponent(item.id)}`;
    const shareUrl = `${window.location.origin}${targetPath}`;
    const shareText = `${item.title} — ₹${price}/${unit}${loc ? ` in ${loc}` : ''} on KaamSang`;
    try {
      if (navigator.share) {
        await navigator.share({ title: item.title, text: shareText, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(`${shareText} (${shareUrl})`);
      pushToast('Kaam details & public link copied to clipboard — ready to share!');
    } catch (err) {
      if (err?.name !== 'AbortError') {
        pushToast('Could not copy share link.', 'error');
      }
    }
  }

  const isItemUnavailable = (item) =>
    item?.availability_status === 'unavailable' || item?.availability_status === 'outside_schedule';

  const open = (kind) => {
    setFormError('');
    setBookingReceipt(null);
    pendingPaymentRef.current = null;
    setModal(kind);
  };

  const requireAuth = (kind, targetItem = null) => {
    if (['booking', 'booking-work', 'apply', 'contact'].includes(kind) && isItemUnavailable(targetItem)) {
      pushToast('This customer or kaam is currently unavailable.', 'error');
      return;
    }
    if (token) open(kind);
    else {
      setPendingAction(kind);
      open('auth/login');
    }
  };

  async function submitModalPayload(payload) {
    setFormError('');
    setSubmitting(true);

    let path = modal;
    let body = { ...payload };
    if (modal === 'listing') path = 'listings';
    if (modal === 'post') path = 'work-posts';
    if (modal === 'report') {
      path = 'reports';
      body = {
        targetType: selected.reportType || (tab === 'people' ? 'listing' : 'work_post'),
        targetId: selected.id,
        reason: payload.reason,
      };
    }
    if (modal === 'contact') {
      path = 'contact-requests';
      body = { listingId: selected.id, message: payload.message };
    }
    if (modal === 'apply') {
      path = `work-posts/${selected.id}/applications`;
      body = { message: payload.message, screeningAnswer: payload.screeningAnswer };
    }
    if (modal === 'booking') {
      path = 'bookings';
      body = { listingId: selected.id, ...payload };
    }
    if (modal === 'booking-work') {
      path = `work-posts/${selected.id}/booking-requests`;
      body = { ...payload };
    }

    try {
      let paymentReceipt = null;
      if (modal === 'booking' || modal === 'booking-work') {
        const result = await checkout(base, token, modal, selected.id, payload, pendingPaymentRef);
        paymentReceipt = result.receipt;
        body = result.body;
      }

      const r = await apiFetch(`${base}/${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      const data = await readJsonResponse(r, 'Something went wrong');
      if (!r.ok) {
        if (r.status === 402) pendingPaymentRef.current = null;
        throw Error(data.error || 'Something went wrong');
      }
      pendingPaymentRef.current = null;

      if (modal === 'auth/login') {
        saveSession(data);
        setToken(data.accessToken);
        const nextAction = pendingAction;
        const nextRoute = pendingRoute;
        setPendingAction('');
        setPendingRoute('');
        setModal(nextAction || '');
        pushToast('Welcome back! You are signed in.');
        if (!nextAction && nextRoute) {
          router.push(nextRoute);
        }
      } else if (modal === 'auth/register') {
        setModal('auth/login');
        pushToast(`Account created! Your Member Code is ${data.user_code || ''}. Please sign in.`);
      } else {
        if (['booking', 'booking-work'].includes(modal) && payload.saveToProfile && token) {
          apiFetch(`${base}/me`, { headers: { Authorization: `Bearer ${token}` } })
            .then((res) => (res.ok ? res.json() : null))
            .then((u) => {
              if (u) setMe(u);
            })
            .catch(() => {});
        }
        setDetailItem(null);
        if (['booking', 'booking-work'].includes(modal)) {
          const paidNow = paymentReceipt?.amount_paid_now ?? data.amount_paid ?? 0;
          const balanceLater = data.balance_due ?? paymentReceipt?.balance_due ?? 0;
          const receiptNo = paymentReceipt?.receipt_no || data.receipt_no || '';
          setBookingReceipt({
            receiptNo,
            paidNow,
            balanceLater,
            paymentMode: paymentReceipt?.payment_mode || payload.paymentMode || 'platform_fee_only',
            title: selected?.title || 'Booking request',
            location: payload.city || payload.location || '',
          });
          pushToast(
            `Booking sent! Receipt ${receiptNo} · ₹${paidNow} paid.${
              balanceLater > 0 ? ` Balance due later: ₹${balanceLater}.` : ' Full advance settled!'
            }`
          );
        } else {
          setModal('');
          const msg = ['contact', 'apply', 'report'].includes(modal)
            ? modal === 'report'
              ? 'Report submitted. Thank you for keeping KaamSang safe.'
              : 'Request sent! Track it in My activity.'
            : 'Published successfully!';
          pushToast(msg);
          if (['listing', 'post'].includes(modal)) {
            setTab(modal === 'listing' ? 'people' : 'work');
            setSubmitted('');
          }
        }
      }
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setSubmitting(false);
    }
  }

  const areaLabel = area
    ? Number.isFinite(area.lat)
      ? [area.locality, area.city].map(localize).filter(Boolean).join(', ') || tr("Selected map pin")
      : `${localize(area.locality)}, ${localize(area.city)}`
    : tr("Choose your area");

  const modalTitle =
    modal === 'auth/login'
      ? tr("Welcome back")
      : modal === 'auth/register'
      ? tr("Join KaamSang")
      : modal === 'listing'
      ? tr("Share your skill")
      : modal === 'post'
      ? tr("Post a kaam")
      : modal === 'contact'
      ? tr("Request contact")
      : ['booking', 'booking-work'].includes(modal)
      ? tr("Request a booking")
      : modal === 'report'
      ? tr("Report this listing")
      : tr("Apply for kaam");

  const userInitial = (me?.name || me?.email || 'K').trim().charAt(0).toUpperCase();
  const userShortName = (me?.name || '').trim().split(/\s+/)[0] || me?.user_code || tr("Profile");

  return (
    <>
      <AppShell
        activeNav={tab === 'people' ? 'workers' : 'explore'}
        title={tab === 'people' ? tr("Find Workers") : tr("Explore Kaam")}
        unreadCount={unreadCount}
        user={me}
        headerSearch={{
          value: query,
          onChange: (val) => setQuery(val),
          placeholder: tab === 'people' ? tr("Search skill or KS code…") : tr("Search kaam or KS code…"),
          ariaLabel: tab === 'people' ? tr("Search people and skills") : tr("Search kaam"),
          onSubmit: (e) => {
            e.preventDefault();
            setPage(1);
            setSubmitted(query);
            document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          },
        }}
        headerExtra={
          <div className="ks-pulse-header-pills">
            <button
              type="button"
              className="location-pill"
              onClick={() => setAreaOpen(true)}
              data-tip={tr("Change city, map pin & search radius")}
              data-tip-pos="bottom"
              aria-label={`Change search area, currently ${areaLabel}`}
            >
              <MapPin size={15} aria-hidden="true" />
              <span>{areaLabel}</span>
              {area && <em className="location-radius-tag">{area.radiusKm || 10} {tr("km")}</em>}
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            {isAdmin && (
              <button
                type="button"
                className="text-btn"
                data-tip="Review safety reports"
                data-tip-pos="bottom"
                onClick={() => setModeration(true)}
              >
                <ShieldAlert size={15} aria-hidden="true" />
                {tr("Reports")}
              </button>
            )}
          </div>
        }
        onRequestAuth={(kind) => open(kind)}
        onSignOut={logout}
      >
        <div id="top" className="ks-pulse-explore-wrap">
          <section className="ks-pulse-hero-grid" aria-label="Workspace welcome">
            <div className="ks-pulse-welcome">
              <div className="ks-pulse-hero-copy">
                <span className="ks-pulse-hero-label">
                  <span aria-hidden="true" />
                  {tr("KAAM BHI, KAAMGAR BHI · WORK & TALENT")}
                </span>
                <h1>
                  {tr("Find trusted kaam.")}
                  <br />
                  <em>{tr("Connect faster.")}</em>
                </h1>
                <p>
                  {tr("Ghar, shehar ya gaon — discover verified local kaam, browse skilled workers with live weekly slots, and book directly without middlemen.")}
                </p>
                <div className="ks-pulse-hero-btns">
                  <button type="button" className="ks-pulse-hero-action" onClick={() => requireAuth('post')}>
                    <Plus size={16} aria-hidden="true" />
                    <span>{tr("Post a kaam")}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="ks-pulse-hero-ghost"
                    onClick={() => requireAuth('listing')}
                  >
                    <Sparkles size={15} aria-hidden="true" />
                    <span>{tr("Add your skill")}</span>
                  </button>
                </div>
              </div>

              <div className="ks-pulse-art" aria-hidden="true">
                <div className="ks-pulse-orbit" />
                <div className="ks-pulse-art-tile">
                  <Layers size={48} strokeWidth={1.2} />
                </div>
                <span className="ks-pulse-art-chip">
                  <BriefcaseBusiness size={20} />
                </span>
                <span className="ks-pulse-art-chip">
                  <Users size={20} />
                </span>
                <span className="ks-pulse-art-dot" />
              </div>
            </div>

            <aside className="ks-pulse-focus">
              <div className="ks-pulse-focus-top">
                <span className="ks-pulse-icon-wrap" aria-hidden="true">
                  <MapPin size={19} />
                </span>
                <span>{tr("NEIGHBOURHOOD PULSE")}</span>
              </div>
              <h2>{area ? areaLabel : tr("Select your area")}</h2>
              <p>
                {area
                  ? language === 'mr' ? `${area.radiusKm || 10} किमी परिसरातील ${tab === 'people' ? 'उपलब्ध कामगार' : 'कामे'} दिसत आहेत.` : language === 'hi'
                    ? `${area.radiusKm || 10} किमी के अंदर ${tab === 'people' ? 'उपलब्ध कामगार' : 'काम की पोस्ट'} दिख रही हैं।`
                    : `Showing verified ${tab === 'people' ? tr("skilled workers") : tr("kaam posts")} within ${area.radiusKm || 10} km.`
                  : tr("Set your city or map pin to unlock nearby kaam & workers.")}
              </p>
              <div className="ks-pulse-focus-rows">
                <div>
                  <span className="ks-pulse-dot" />
                  {tr("Active results")}
                  <strong>{pagination?.total ?? sortedItems.length}</strong>
                </div>
                <div>
                  <span className="ks-pulse-dot accent" />
                  {tr("View mode")}
                  <strong>{tab === 'people' ? tr("Find people") : tr("Find kaam")}</strong>
                </div>
              </div>
              <button
                type="button"
                className="ks-pulse-focus-link"
                onClick={() => setAreaOpen(true)}
              >
                <span>{area ? tr("Adjust pin or search radius") : tr("Choose your city on map")}</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </aside>
          </section>

        <section className="discovery" id="discover">
          <div className="searchbox">
            <div className="searchbox-top">
              <div className="tabs" role="tablist" aria-label={tr("Marketplace view")}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'work'}
                  className={tab === 'work' ? 'active' : ''}
                  onClick={() => {
                    setTab('work');
                    setSavedOnly(false);
                    setSubmitted(query);
                    setPage(1);
                  }}
                >
                  <BriefcaseBusiness size={17} aria-hidden="true" />
                  {tr("Find kaam")}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'people'}
                  className={tab === 'people' ? 'active' : ''}
                  onClick={() => {
                    setTab('people');
                    setSavedOnly(false);
                    setSubmitted(query);
                    setPage(1);
                  }}
                >
                  <Users size={17} aria-hidden="true" />
                  {tr("Find people")}
                </button>
              </div>

              {area && Number.isFinite(area.lat) && (
                <div className="quick-radius-bar" aria-label={tr("Search radius")}>
                  <span>{tr("Radius:")}</span>
                  {[5, 10, 25, 50, 100].map((km) => (
                    <button
                      key={km}
                      type="button"
                      data-tip={`Search within ${km} km`}
                      className={(area.radiusKm || 10) === km ? 'is-active' : ''}
                      onClick={() => changeRadiusQuick(km)}
                    >
                      {km} {tr("km")}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <form
              className="searchrow"
              onSubmit={(e) => {
                e.preventDefault();
                const active = tab === 'work' ? draftFilters : personDraft;
                const min = tab === 'work' ? active.minBudget : active.minRate;
                const max = tab === 'work' ? active.maxBudget : active.maxRate;
                const valid = (value) => value === '' || /^\d+(?:\.\d{1,2})?$/.test(value);
                if (!valid(min) || !valid(max) || (min !== '' && max !== '' && Number(min) > Number(max))) {
                  pushToast('Enter a valid minimum and maximum amount.', 'error');
                  return;
                }
                if (tab === 'people' && (min !== '' || max !== '') && !active.rateType) {
                  pushToast('Choose a rate type to filter by amount.', 'error');
                  return;
                }
                setPage(1);
                setSubmitted(query);
                if (tab === 'work') setFilters({ ...draftFilters });
                else setPersonFilters({ ...personDraft });
              }}
            >
              <Search size={20} aria-hidden="true" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  tab === 'people'
                    ? tr("Search skill, name or KS code…")
                    : tr("Search kaam, name or KS code…")
                }
                maxLength={100}
                aria-label={tab === 'people' ? tr("Search people") : tr("Search kaam")}
              />
              {query && (
                <button
                  type="button"
                  className="search-clear"
                  aria-label={tr("Clear search text")}
                  data-tip={tr("Clear search")}
                  onClick={() => {
                    setQuery('');
                    setSubmitted('');
                    setPage(1);
                  }}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
              <button type="submit" className="button dark">
                {tr("Search")}
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>

            {/* 1-tap quick filters for speed & easiness */}
            <div className="quick-type-strip" role="group" aria-label={tab === 'work' ? 'Quick kaam type filters' : 'Quick rate type filters'}>
              {(tab === 'work'
                ? [
                    { value: '', label: tr("All types") },
                    { value: 'daily', label: tr("Daily") },
                    { value: 'hourly', label: tr("Hourly") },
                    { value: 'project', label: tr("Project") },
                    { value: 'part-time', label: tr("Part-time") },
                    { value: 'full-time', label: tr("Full-time") },
                  ]
                : [
                    { value: '', label: tr("All rates") },
                    { value: 'day', label: tr("Per day") },
                    { value: 'hour', label: tr("Per hour") },
                    { value: 'project', label: tr("Per project") },
                    { value: 'month', label: tr("Per month") },
                  ]
              ).map((opt) => {
                const currentVal = tab === 'work' ? filters.workType : personFilters.rateType;
                const isActive = currentVal === opt.value;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    className={`quick-pill ${isActive ? 'is-active' : ''}`}
                    onClick={() => {
                      setPage(1);
                      if (tab === 'work') {
                        setDraftFilters((p) => ({ ...p, workType: opt.value }));
                        setFilters((p) => ({ ...p, workType: opt.value }));
                      } else {
                        setPersonDraft((p) => ({ ...p, rateType: opt.value }));
                        setPersonFilters((p) => ({ ...p, rateType: opt.value }));
                      }
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="search-subrow">
              <div className="search-subrow-left">
                <button
                  type="button"
                  className="filters-toggle"
                  aria-expanded={filtersExpanded}
                  aria-controls="advanced-filters"
                  onClick={() => setFiltersExpanded((v) => !v)}
                >
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  <span>{tr("More filters")}</span>
                  {advancedFilterCount > 0 && <em className="filter-count-dot">{advancedFilterCount}</em>}
                  <ChevronDown size={14} aria-hidden="true" className={filtersExpanded ? 'rotated' : ''} />
                </button>

                {((tab === 'work' && savedKaamIds.size > 0) || (tab === 'people' && savedIds.size > 0)) && (
                  <button
                    type="button"
                    className={`quick-pill saved-pill ${savedOnly ? 'is-active' : ''}`}
                    aria-pressed={savedOnly}
                    onClick={() => setSavedOnly((v) => !v)}
                  >
                    <Heart size={13} fill={savedOnly ? 'currentColor' : 'none'} aria-hidden="true" />
                    {tr("Saved (")}{tab === 'people' ? savedIds.size : savedKaamIds.size})
                  </button>
                )}

                {(activeFilterChips.length > 0 || sortBy !== 'default') && (
                  <button type="button" className="reset-filters-btn" onClick={resetAllFilters}>
                    <RotateCcw size={13} aria-hidden="true" />
                    {tr("Reset all")}
                  </button>
                )}
              </div>

              {tab === 'people' && (
                <div className="availability-filter">
                  <label>
                    <input
                      type="checkbox"
                      checked={availableNow}
                      onChange={(e) => {
                        setAvailableNow(e.target.checked);
                        setPage(1);
                      }}
                    />
                    <span className="availability-filter-switch" />
                    <strong>{tr("Available now")}</strong>
                  </label>
                  <span>{tr("Live schedule · IST")}</span>
                </div>
              )}
            </div>

            <div id="advanced-filters" className={`filters-expandable ${filtersExpanded ? 'is-open' : ''}`}>
              <div>
                {tab === 'people' ? (
                  <div className="filter-row">
                    <span className="filter-help">Set filters and press Search. Rate range requires a rate type.</span>
                    <label>
                      {tr("Category")}
                      <input
                        placeholder={tr("Any category")}
                        maxLength={100}
                        value={personDraft.category}
                        onChange={(e) => setPersonDraft({ ...personDraft, category: e.target.value })}
                      />
                    </label>
                    <label>
                      {tr("Rate type")}
                      <Select
                        label={tr("Rate type")}
                        value={personDraft.rateType}
                        onChange={(value) => setPersonDraft({ ...personDraft, rateType: value })}
                        options={[
                          { value: '', label: tr("Any type") },
                          ...['hour', 'day', 'project', 'month'].map((x) => ({
                            value: x,
                            label: tr(`Per ${x}`),
                          })),
                        ]}
                      />
                    </label>
                    <label>
                      {tr("Min rate ₹")}
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder={tr("Any")}
                        value={personDraft.minRate}
                        onChange={(e) => setPersonDraft({ ...personDraft, minRate: e.target.value })}
                      />
                    </label>
                    <label>
                      {tr("Max rate ₹")}
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder={tr("Any")}
                        value={personDraft.maxRate}
                        onChange={(e) => setPersonDraft({ ...personDraft, maxRate: e.target.value })}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const empty = { category: '', city: '', rateType: '', minRate: '', maxRate: '' };
                        setPersonDraft(empty);
                        setPersonFilters(empty);
                        setPage(1);
                      }}
                    >
                      {tr("Clear")}
                    </button>
                  </div>
                ) : (
                  <div className="filter-row">
                    <span className="filter-help">{tr("Refine kaam listings and press Search.")}</span>
                    <label>
                      {tr("Category")}
                      <input
                        placeholder={tr("Any category")}
                        value={draftFilters.category}
                        maxLength={100}
                        onChange={(e) => setDraftFilters({ ...draftFilters, category: e.target.value })}
                      />
                    </label>
                    <label>
                      {tr("Kaam type")}
                      <Select
                        label={tr("Kaam type")}
                        value={draftFilters.workType}
                        onChange={(value) => setDraftFilters({ ...draftFilters, workType: value })}
                        options={[
                          { value: '', label: tr("Any type") },
                          ...['hourly', 'daily', 'project', 'part-time', 'full-time'].map((x) => ({
                            value: x,
                            label: tr(x[0].toUpperCase() + x.slice(1)),
                          })),
                        ]}
                      />
                    </label>
                    <label>
                      {tr("Min budget ₹")}
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder={tr("Any")}
                        value={draftFilters.minBudget}
                        onChange={(e) => setDraftFilters({ ...draftFilters, minBudget: e.target.value })}
                      />
                    </label>
                    <label>
                      {tr("Max budget ₹")}
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder={tr("Any")}
                        value={draftFilters.maxBudget}
                        onChange={(e) => setDraftFilters({ ...draftFilters, maxBudget: e.target.value })}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const empty = { category: '', city: '', workType: '', minBudget: '', maxBudget: '' };
                        setDraftFilters(empty);
                        setFilters(empty);
                        setPage(1);
                      }}
                    >
                      {tr("Clear")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="categories" role="region" aria-label="Quick category explore" tabIndex={0}>
            <span className="categories-label">{tr("EXPLORE")}</span>
            <button
              type="button"
              className={!submitted.trim() ? 'is-active' : ''}
              onClick={() => {
                setPage(1);
                setQuery('');
                setSubmitted('');
              }}
            >
              <span>{tr("All")}</span>
            </button>
            {CATEGORIES.map(({ name, Icon }) => {
              const activeCat = submitted.toLowerCase() === name.toLowerCase();
              return (
                <button
                  key={name}
                  type="button"
                  className={activeCat ? 'is-active' : ''}
                  onClick={() => {
                    setPage(1);
                    setQuery(activeCat ? '' : name);
                    setSubmitted(activeCat ? '' : name);
                  }}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{tr(name)}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="results">
          {/* Non-blocking area prompt when user has not selected a location yet */}
          {areaInitialized && !area && (
            <div className="area-onboarding">
              <div className="area-onboarding-head">
                <div className="area-onboarding-icon" aria-hidden="true">
                  <Compass size={22} />
                </div>
                <div>
                  <h2>{tr("Choose your area to discover nearby work")}</h2>
                  <p>{tr("Use GPS, pick a city below, or open the interactive map to adjust your radius.")}</p>
                </div>
              </div>

              <div className="area-onboarding-actions">
                <button type="button" className="button dark small" onClick={quickLocate}>
                  <LocateFixed size={15} aria-hidden="true" />
                  {tr("Use my current location")}
                </button>
                <button type="button" className="button outline small" onClick={() => setAreaOpen(true)}>
                  <MapPin size={15} aria-hidden="true" />
                  {tr("Open interactive map")}
                </button>
              </div>

              <div className="area-onboarding-cities" role="group" aria-label={tr("Popular cities")}>
                {QUICK_CITIES.slice(0, 7).map((c) => (
                  <button
                    key={c.city}
                    type="button"
                    onClick={() => {
                      applyArea({ ...c, radiusKm: 25 }, false);
                      pushToast(`Showing work near ${c.city} (25 km radius).`);
                    }}
                  >
                    {c.city}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="section-top">
            <div>
              <div className="eyebrow muted">{tr("EXPLORE KAAMSANG")}</div>
              <h2>
                {tab === 'people' ? tr("People ready to help") : tr("Kaam near you")}
                <span className="dot">.</span>
              </h2>
            </div>

            <div className="results-controls">
              <span className="result-label">
                {loading
                  ? tr("SEARCHING")
                  : language === 'mr' ? `${pagination && hasMore && !savedOnly ? pagination.total + ' पैकी ' : ''}${pagination && !hasMore && !savedOnly ? pagination.total : sortedItems.length} निकाल` : language === 'hi'
                  ? pagination && hasMore && !savedOnly
                    ? `${pagination.total} में से ${sortedItems.length} नतीजे`
                    : `${!savedOnly && pagination ? pagination.total : sortedItems.length} नतीजे`
                  : pagination
                  ? hasMore && !savedOnly
                    ? `${sortedItems.length} OF ${pagination.total} RESULTS`
                    : `${savedOnly ? sortedItems.length : pagination.total} RESULTS`
                  : `${sortedItems.length} RESULTS`}
              </span>

              <div className="sort-control">
                <Select
                  label={tr("Sort results")}
                  value={sortBy}
                  onChange={setSortBy}
                  options={[
                    { value: 'default', label: tr("Sort: Default") },
                    { value: 'newest', label: tr("Newest first") },
                    { value: 'price_asc', label: tr("Price: Low to High") },
                    { value: 'price_desc', label: tr("Price: High to Low") },
                  ]}
                />
              </div>
            </div>
          </div>

          {activeFilterChips.length > 0 && (
            <div className="active-chips" role="region" aria-label={tr("Active filters")}>
              {activeFilterChips.map((chip) => (
                <button key={chip.key} type="button" className="filter-chip" onClick={() => clearChip(chip.key)}>
                  <span>{chip.label}</span>
                  <X size={13} aria-hidden="true" />
                </button>
              ))}
              {activeFilterChips.length > 1 && (
                <button type="button" className="filter-chip reset" onClick={resetAllFilters}>
                  <RotateCcw size={12} aria-hidden="true" />
                  <span>{tr("Reset all")}</span>
                </button>
              )}
            </div>
          )}

          {!area ? null : error ? (
            <div className="empty">
              <strong>{tr("Could not reach the KaamSang API")}</strong>
              <span>Start the API server or check your connection, then try again.</span>
            </div>
          ) : loading ? (
            <div className="cards cards-list" aria-busy="true" aria-label={tr("Loading results")}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div className="card skeleton-card" key={n}>
                  <div className="skeleton-row">
                    <span className="skeleton-avatar" />
                    <div className="skeleton-lines">
                      <span className="skeleton-line short" />
                      <span className="skeleton-line tiny" />
                    </div>
                  </div>
                  <span className="skeleton-line title" />
                  <span className="skeleton-line" />
                  <span className="skeleton-line mid" />
                  <div className="skeleton-foot">
                    <span className="skeleton-pill" />
                    <span className="skeleton-btn" />
                  </div>
                </div>
              ))}
            </div>
          ) : sortedItems.length === 0 ? (
            <div className="empty">
              <Sparkles size={24} aria-hidden="true" />
              <strong>{savedOnly ? tr("No saved items in current results.") : tr("No matches found in this area.")}</strong>
              <span>
                {savedOnly
                  ? 'Turn off the Saved filter or save more items as you browse.'
                  : language === 'mr' ? `${area.radiusKm || 10} किमी परिसरात निकाल नाहीत. ` : language === 'hi' ? `${area.radiusKm || 10} किमी के अंदर कोई नतीजा नहीं मिला। ` : `No ${tab === 'people' ? tr("skill listings") : tr("kaam posts")} matched within ${area.radiusKm || 10} km. `}
                {!savedOnly &&
                  (tab === 'people' && availableNow
                    ? tr("Try turning off \"Available now\" or widening your radius.")
                    : tr("Try expanding the radius to 25–50 km or post your own kaam."))}
              </span>
              <div className="empty-actions">
                {savedOnly && (
                  <button type="button" className="button outline small" onClick={() => setSavedOnly(false)}>
                    {tr("Show all results")}
                  </button>
                )}
                {!savedOnly && (area.radiusKm || 10) < 50 && (
                  <button type="button" className="button outline small" onClick={() => changeRadiusQuick(50)}>
                    {tr("Expand to 50 km")}
                  </button>
                )}
                <button type="button" className="button dark small" onClick={() => requireAuth(tab === 'people' ? 'listing' : 'post')}>
                  {tab === 'people' ? tr("Add your skill") : tr("Post a kaam")}
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div className="cards cards-list">
              {sortedItems.map((item, index) => {
                const isSaved = tab === 'people' ? savedIds.has(item.id) : savedKaamIds.has(item.id);
                const isUnavailable = isItemUnavailable(item);
                const locStr = `${item.locality || ''} ${item.city || ''}`;
                const showPin = item.pincode && !locStr.includes(item.pincode);
                const locLabel = [item.locality, item.city, showPin ? item.pincode : '']
                  .map(localize).filter(Boolean)
                  .join(', ');
                const amount = Number(item.rate ?? item.budget ?? 0);
                const formattedAmount = Number.isFinite(amount)
                  ? amount.toLocaleString('en-IN')
                  : String(item.rate ?? item.budget ?? '');
                const postedAgo = formatRelativeTime(item.created_at, language);
                const profileHref = !item.is_demo && (item.provider_code || item.hirer_code || item.user_id)
                  ? `/u/${encodeURIComponent(item.provider_code || item.hirer_code || item.user_id)}`
                  : '';
                const itemHref = item.id
                  ? tab === 'people'
                    ? `/skill/${encodeURIComponent(item.id)}`
                    : `/kaam/${encodeURIComponent(item.id)}`
                  : '';
                const displayName = item.provider_name || item.hirer_name || '?';
                const avatarSrc = item.provider_avatar || item.hirer_avatar || '';
                const portraitVisual = (
                  <ProfilePhoto
                    src={avatarSrc}
                    name={displayName}
                    status={item.availability_status}
                  />
                );
                return (
                  <article
                    className={`card marketplace-card ${
                      tab === 'work' ? 'is-kaam-card' : 'is-worker-card'
                    } ${index >= 6 ? 'deferred-card' : ''} ${
                      isUnavailable ? 'worker-outside' : ''
                    }`}
                    style={{ '--card-i': index % 8 }}
                    key={item.id}
                  >
                    <div className="card-head">
                      <div className="card-identity">
                        <div className="card-media-col">
                          {profileHref ? (
                            <Link
                              href={profileHref}
                              prefetch={false}
                              className={`card-profile-visual ${
                                item.availability_status === 'available_now' ? 'is-online' : ''
                              }`}
                              aria-label={`View ${displayName} profile`}
                            >
                              {portraitVisual}
                            </Link>
                          ) : (
                            <div
                              className={`card-profile-visual ${
                                item.availability_status === 'available_now' ? 'is-online' : ''
                              }`}
                              aria-hidden="true"
                            >
                              {portraitVisual}
                            </div>
                          )}
                        </div>
                        <div className="identity-name">
                          <div className="identity-title-row">
                            {profileHref ? (
                              <strong>
                                <Link href={profileHref} prefetch={false} className="identity-profile-link">
                                  {displayName}
                                </Link>
                              </strong>
                            ) : (
                              <strong>{displayName}</strong>
                            )}
                            {(item.provider_code || item.hirer_code) && (
                              <span className="ks-card-code">{item.provider_code || item.hirer_code}</span>
                            )}
                          </div>
                          <div className="identity-sub-row">
                            <span className={`ks-role-chip ${tab === 'work' ? 'is-kaam' : 'is-worker'}`}>
                              {tab === 'work' ? (
                                <BriefcaseBusiness size={11} aria-hidden="true" />
                              ) : (
                                <Sparkles size={11} aria-hidden="true" />
                              )}
                              {tab === 'work' ? tr("Hiring Kaam") : tr("Skilled Pro")}
                            </span>
                            <span className={`worker-status ${item.availability_status || 'schedule_not_set'}`}>
                              <i aria-hidden="true" />
                              {item.availability_status === 'available_now'
                                ? tr("Available now")
                                : item.availability_status === 'unavailable'
                                ? tr("Unavailable")
                                : item.availability_status === 'outside_schedule'
                                ? tr("Outside hours")
                                : tr("Schedule open")}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="card-tags">
                        {postedAgo && <span className="time-tag">{postedAgo}</span>}
                        {item.is_demo && <span className="demo-tag">{tr("Sample")}</span>}
                        <span className="tag">{tr(item.category)}</span>
                      </div>
                    </div>

                    <div className="card-main-copy">
                      <h3>
                        {itemHref ? (
                          <Link href={itemHref} prefetch={false} className="card-title-btn">
                            {localize(item.title)}
                          </Link>
                        ) : (
                          <button type="button" className="card-title-btn" onClick={() => openDetails(item)}>
                            {localize(item.title)}
                          </button>
                        )}
                      </h3>
                      <p>{localize(item.description)}</p>

                      <div className="job-badges">
                        <span>
                          <MapPin size={13} aria-hidden="true" />
                          {locLabel}
                          {item.apply_by && <span> {tr("· Apply by")} {item.apply_by} IST</span>}
                        </span>
                        <span>
                          <Clock size={13} aria-hidden="true" />
                          {tr(item.rate_type || item.work_type)}
                        </span>
                        {tab === 'people' && Number.isFinite(item.provider_experience_years) && (
                          <span className="is-accent-chip">
                            <Award size={13} aria-hidden="true" />
                            {item.provider_experience_years} {tr("yrs exp")}
                          </span>
                        )}
                        {tab === 'work' && Number(item.headcount) > 1 && (
                          <span className="is-accent-chip">
                            <Users size={13} aria-hidden="true" />
                            {item.headcount} {tr("needed")}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="card-side-col">
                      <div className="card-bottom">
                        <div className="card-price-stack">
                          <small>{tab === 'work' ? tr("KAAM BUDGET") : tr("STARTING RATE")}</small>
                          <div className="card-price-val">
                            <strong>₹{formattedAmount}</strong>
                            <span>/ {tr(item.rate_type || item.work_type)}</span>
                          </div>
                        </div>
                        {!isUnavailable && item.contact_phone && /^\+[1-9]\d{7,14}$/.test(item.contact_phone) ? (
                          <a
                            className="card-call-pill"
                            data-tip="Call directly with your phone app"
                            href={`tel:${item.contact_phone}`}
                          >
                            <Phone size={13} aria-hidden="true" />
                            {tr("Call")}
                          </a>
                        ) : profileHref ? (
                          <Link
                            href={profileHref}
                            prefetch={false}
                            className="card-profile-pill"
                            data-tip="View public profile & weekly slots"
                          >
                            {tr("Profile")}
                            <ArrowUpRight size={13} aria-hidden="true" />
                          </Link>
                        ) : null}
                      </div>

                      <div className="card-actions">
                        {tab === 'people' ? (
                          <>
                            <button
                              type="button"
                              className="card-primary"
                              disabled={isUnavailable}
                              data-tip={
                                isUnavailable
                                  ? 'Currently unavailable — booking disabled'
                                  : 'Send a booking request with date & terms'
                              }
                              onClick={() => {
                                setSelected(item);
                                requireAuth('booking', item);
                              }}
                            >
                              {isUnavailable ? tr("Unavailable") : tr("Request booking")}
                              {!isUnavailable && <ArrowRight size={14} aria-hidden="true" />}
                            </button>
                            <button
                              type="button"
                              data-tip="View full description & reviews"
                              onClick={() => openDetails(item)}
                            >
                              {tr("Details")}
                            </button>
                            <button
                              type="button"
                              className={`icon-action ${isSaved ? 'is-saved' : ''}`}
                              aria-label={isSaved ? 'Remove from saved skills' : tr("Save skill")}
                              data-tip={isSaved ? 'Remove from saved skills' : 'Save skill for later'}
                              data-tip-pos="left"
                              aria-pressed={isSaved}
                              onClick={() => toggleSaveListing(item)}
                            >
                              <Heart size={15} fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="card-primary"
                              disabled={isUnavailable || applicationClosed(item)}
                              data-tip={
                                applicationClosed(item) ? 'Application deadline has passed' : isUnavailable
                                  ? 'Customer is currently unavailable — applying disabled'
                                  : 'Apply to this kaam opportunity'
                              }
                              onClick={() => {
                                setSelected(item);
                                requireAuth('apply', item);
                              }}
                            >
                              {applicationClosed(item) ? tr("Applications closed") : isUnavailable ? tr("Unavailable") : tr("Apply now")}
                              {!applicationClosed(item) && !isUnavailable && <ArrowRight size={14} aria-hidden="true" />}
                            </button>
                            <button
                              type="button"
                              data-tip="View full kaam details & reviews"
                              onClick={() => openDetails(item)}
                            >
                              {tr("Details")}
                            </button>
                            <button
                              type="button"
                              className={`icon-action ${isSaved ? 'is-saved' : ''}`}
                              aria-label={isSaved ? 'Remove from saved kaam' : tr("Save kaam")}
                              data-tip={isSaved ? 'Remove from saved kaam' : 'Save kaam for later'}
                              data-tip-pos="left"
                              aria-pressed={isSaved}
                              onClick={() => toggleSaveKaam(item)}
                            >
                              <Heart size={15} fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
                            </button>
                          </>
                        )}

                        <CardMenu
                          label={tr("More actions")}
                          items={[
                            ...(itemHref
                              ? [
                                  {
                                    label: tab === 'people' ? tr("Open skill page") : tr("Open kaam page"),
                                    Icon: ArrowUpRight,
                                    onClick: () => router.push(itemHref),
                                  },
                                ]
                              : []),
                            ...(profileHref
                              ? [
                                  {
                                    label: tr("View public profile"),
                                    Icon: UserRound,
                                    onClick: () => router.push(profileHref),
                                  },
                                ]
                              : []),
                            {
                              label: tr("Share"),
                              Icon: Share2,
                              onClick: () => shareItem(item),
                            },
                            ...(item.provider_code || item.hirer_code
                              ? [
                                  {
                                    label: `Copy ID (${item.provider_code || item.hirer_code})`,
                                    Icon: Copy,
                                    onClick: () => copyMemberCode(item.provider_code || item.hirer_code),
                                  },
                                ]
                              : []),
                            ...(tab === 'people'
                              ? [
                                  {
                                    label: tr("Request contact"),
                                    Icon: MessageSquare,
                                    disabled: isUnavailable,
                                    disabledReason: tr("Unavailable right now"),
                                    onClick: () => {
                                      setSelected(item);
                                      requireAuth('contact', item);
                                    },
                                  },
                                ]
                              : []),
                            ...(tab === 'work' && item.work_type !== 'full-time'
                              ? [
                                  {
                                    label: tr("Request booking"),
                                    Icon: CalendarPlus,
                                    disabled: isUnavailable,
                                    disabledReason: 'Customer is currently unavailable',
                                    onClick: () => {
                                      setSelected(item);
                                      requireAuth('booking-work', item);
                                    },
                                  },
                                ]
                              : []),
                            {
                              label: tr("Report"),
                              Icon: Flag,
                              tone: 'danger',
                              onClick: () => {
                                setSelected(item);
                                requireAuth('report');
                              },
                            },
                            {
                              label: tr("Block account"),
                              Icon: Ban,
                              tone: 'danger',
                              onClick: () => blockUser(item),
                            },
                          ]}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div ref={loadMoreRef} className="feed-sentinel" aria-hidden="true" />

          {!loading && !error && loadingMore && (
            <div className="feed-loading-more" role="status" aria-live="polite">
              <span className="feed-spinner" aria-hidden="true" />
              <span>{tr("Loading more near you…")}</span>
            </div>
          )}

          {!loading && !error && !hasMore && sortedItems.length > 0 && pagination && pagination.total > 24 && (
            <div className="feed-end">
              <span>{tr("Showing all")} {pagination.total} {tr("results in this area")}</span>
              <button
                type="button"
                className="text-link-btn"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              >
                <ArrowUp size={14} aria-hidden="true" /> {tr("Back to top")}
              </button>
            </div>
          )}
        </section>

        <section className="how" id="how">
          <div>
            <div className="eyebrow">{tr("A LITTLE MORE HUMAN")}</div>
            <h2>
              {tr("Work works better")}
              <br />
              <em>{tr("together.")}</em>
            </h2>
            <p>{tr("Big project or small daily task, KaamSang helps workers and local hirers connect directly without friction.")}</p>
          </div>
          <div className="steps">
            <div>
              <span>01</span>
              <p>
                <b>{tr("Choose your neighbourhood")}</b>
                <small>{tr("Pick your pin and search radius in one tap.")}</small>
              </p>
            </div>
            <div>
              <span>02</span>
              <p>
                <b>{tr("Discover skills & kaam")}</b>
                <small>{tr("Filter by category, schedule availability, and transparent rates.")}</small>
              </p>
            </div>
            <div>
              <span>03</span>
              <p>
                <b>{tr("Book, negotiate & track")}</b>
                <small>{tr("Confirm terms, chat in-app, and leave verified reviews.")}</small>
              </p>
            </div>
          </div>
        </section>
      </div>
      </AppShell>

      {/* Floating Back-to-Top button on long scroll */}
      {showTopBtn && (
        <button
          type="button"
          className="back-to-top"
          aria-label="Scroll back to top"
          data-tip={tr("Back to top")}
          data-tip-pos="left"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <ArrowUp size={18} aria-hidden="true" />
        </button>
      )}

      {/* Non-blocking Toast */}
      {toast && (
        <div className={`ks-toast ${toast.tone}`} role="status" aria-live="polite">
          <span>{toast.text}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            data-tip={tr("Dismiss")}
            data-tip-pos="left"
            onClick={() => setToast(null)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Full-Screen Interactive Location Studio (Native top-layer <dialog>) */}
      <dialog
        ref={areaDialogRef}
        closedby="any"
        className="area-drawer-dialog is-fullscreen"
        aria-labelledby="area-title"
        aria-describedby="area-description"
      >
        <section className="area-drawer area-dialog">
          {areaOpen && (
            <LocationMap
              fullScreen
              value={areaDraft}
              radiusKm={areaDraft.radiusKm || 10}
              onChange={(point) => setAreaDraft((current) => ({ ...current, ...point }))}
              onLocate={(point) => setAreaDraft((current) => ({ ...current, ...point }))}
              onRadiusChange={(km) => setAreaDraft((current) => ({ ...current, radiusKm: Number(km) }))}
              onClose={() => closeDialogWithAnimation(areaDialogRef.current)}
              onConfirm={() => {
                if (Number.isFinite(areaDraft.lat) && Number.isFinite(areaDraft.lng)) {
                  applyArea(areaDraft, true);
                  pushToast(
                    `Area updated to ${[areaDraft.locality, areaDraft.city].filter(Boolean).join(', ') || 'map pin'} (${
                      areaDraft.radiusKm || 10
                    } km).`
                  );
                }
              }}
            />
          )}
        </section>
      </dialog>

      {/* Listing / Work Post Detail Modal */}
      <ModalDialog
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        eyebrow={detailItem ? tr(detailItem.category) : ''}
        title={detailItem ? localize(detailItem.title) : ''}
        className="detail-dialog"
        idPrefix="detail"
      >
        {detailItem && (
          <div className="detail-body">
            <div className="detail-person">
              <div className="avatar" aria-hidden="true">
                {detailItem.provider_avatar || detailItem.hirer_avatar ? (
                  <img src={detailItem.provider_avatar || detailItem.hirer_avatar} alt="" />
                ) : (
                  (detailItem.provider_name || detailItem.hirer_name || '?').charAt(0).toUpperCase()
                )}
              </div>
              <div>
                <strong className="detail-person-name">
                  <span>{detailItem.provider_name || detailItem.hirer_name}</span>
                  {(detailItem.provider_code || detailItem.hirer_code) && (
                    <button
                      type="button"
                      className="detail-code-pill"
                      onClick={() => copyMemberCode(detailItem.provider_code || detailItem.hirer_code)}
                      title="Click to copy Member ID"
                    >
                      {detailItem.provider_code || detailItem.hirer_code}
                      <Copy size={11} aria-hidden="true" />
                    </button>
                  )}
                </strong>
                <span>
                  {(() => {
                    const addr = detailItem.address || detailItem.locality || '';
                    const locText = `${addr} ${detailItem.city || ''} ${detailItem.state || ''}`;
                    const includePin = detailItem.pincode && !locText.includes(detailItem.pincode);
                    return [addr, detailItem.city, detailItem.state, includePin ? detailItem.pincode : '', detailItem.country]
                      .map(localize).filter(Boolean)
                      .join(', ');
                  })()}
                </span>
              </div>
              <div className="detail-price">
                <strong>₹{Number(detailItem.rate ?? detailItem.budget ?? 0).toLocaleString('en-IN')}</strong>
                <small>/ {tr(detailItem.rate_type || detailItem.work_type)}</small>
              </div>
            </div>

            <div className="detail-meta-strip">
              <span className="detail-meta-chip">
                <Clock size={13} aria-hidden="true" />
                {tr(detailItem.rate_type || detailItem.work_type)}
              </span>
              {Number(detailItem.headcount) > 1 && (
                <span className="detail-meta-chip">
                  <Users size={13} aria-hidden="true" />
                  {detailItem.headcount} people needed
                </span>
              )}
              {detailItem.created_at && (
                <span className="detail-meta-chip">{tr("Posted")} {formatRelativeTime(detailItem.created_at, language)}</span>
              )}
              <button type="button" className="detail-share-chip" onClick={() => shareItem(detailItem)}>
                <Share2 size={13} aria-hidden="true" />
                {tr("Share")}
              </button>
              {detailItem.id && (
                <Link
                  href={tab === 'people' ? `/skill/${encodeURIComponent(detailItem.id)}` : `/kaam/${encodeURIComponent(detailItem.id)}`}
                  className="detail-share-chip"
                >
                  <ArrowUpRight size={13} aria-hidden="true" />
                  {tr("Full Page")}
                </Link>
              )}
              {!detailItem.is_demo && (detailItem.provider_code || detailItem.hirer_code || detailItem.user_id) && (
                <Link
                  href={`/u/${encodeURIComponent(detailItem.provider_code || detailItem.hirer_code || detailItem.user_id)}`}
                  className="detail-share-chip"
                >
                  <UserRound size={13} aria-hidden="true" />
                  {tr("Public Profile")}
                </Link>
              )}
            </div>

            {detailItem.photo_id && <img alt={localize(detailItem.title)} src={base+'/listings/'+detailItem.id+'/photo?v='+detailItem.photo_id}
              style={{maxWidth:'100%',maxHeight:360,objectFit:'contain'}} />}
            <p className="detail-desc">{localize(detailItem.description)}</p>

            {(Number.isFinite(detailItem.provider_experience_years) ||
              detailItem.experience_note ||
              detailItem.provider_experiences?.length > 0) && (
              <div className="detail-areas">
                <strong>
                  {tr("Work experience")}
                  {Number.isFinite(detailItem.provider_experience_years)
                    ? ` · ${detailItem.provider_experience_years} years`
                    : ''}
                </strong>
                {detailItem.experience_note && <p className="field-hint">{detailItem.experience_note}</p>}
                {Array.isArray(detailItem.provider_experiences) && detailItem.provider_experiences.length > 0 && (
                  <div className="detail-area-chips">
                    {detailItem.provider_experiences.slice(0, 4).map((exp) => (
                      <span key={exp.id}>
                        {exp.title} ({exp.years} yrs)
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {detailItem.tags?.length > 0 && <p>Tags · {detailItem.tags.join(', ')}</p>}
                {detailItem.service_radius_km && <p>Travel distance · {detailItem.service_radius_km} km</p>}
                {Array.isArray(detailItem.service_areas) && detailItem.service_areas.length > 0 && (
              <div className="detail-areas">
                <strong>Also serves:</strong>
                <div className="detail-area-chips">
                  {detailItem.service_areas.map((a) => (
                    <span key={a}>{a}</span>
                  ))}
                </div>
              </div>
            )}

            {isItemUnavailable(detailItem) && (
              <p className="detail-unavailable-note" role="status">
                Currently unavailable — applying, booking, and direct contact actions are disabled.
              </p>
            )}

            <div className="detail-actions">
              {tab === 'people' ? (
                <>
                  <button
                    type="button"
                    className="button dark small"
                    disabled={isItemUnavailable(detailItem)}
                    onClick={() => {
                      setSelected(detailItem);
                      setDetailItem(null);
                      requireAuth('booking', detailItem);
                    }}
                  >
                    {isItemUnavailable(detailItem) ? tr("Unavailable") : tr("Request booking")}
                    {!isItemUnavailable(detailItem) && <ArrowRight size={15} aria-hidden="true" />}
                  </button>
                  <button
                    type="button"
                    className="button outline small"
                    disabled={isItemUnavailable(detailItem)}
                    onClick={() => {
                      setSelected(detailItem);
                      setDetailItem(null);
                      requireAuth('contact', detailItem);
                    }}
                  >
                    <MessageSquare size={15} aria-hidden="true" />
                    {tr("Request contact")}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="button dark small"
                    disabled={isItemUnavailable(detailItem) || applicationClosed(detailItem)}
                    onClick={() => {
                      setSelected(detailItem);
                      setDetailItem(null);
                      requireAuth('apply', detailItem);
                    }}
                  >
                    {applicationClosed(detailItem) ? tr("Applications closed") : isItemUnavailable(detailItem) ? tr("Unavailable") : tr("Apply now")}
                    {!applicationClosed(detailItem) && !isItemUnavailable(detailItem) && <ArrowRight size={15} aria-hidden="true" />}
                  </button>
                  {detailItem.work_type !== 'full-time' && (
                    <button
                      type="button"
                      className="button outline small"
                      disabled={isItemUnavailable(detailItem)}
                      onClick={() => {
                        setSelected(detailItem);
                        setDetailItem(null);
                        requireAuth('booking-work', detailItem);
                      }}
                    >
                      {tr("Request booking")}
                    </button>
                  )}
                </>
              )}
              {!isItemUnavailable(detailItem) &&
                detailItem.contact_phone &&
                /^\+[1-9]\d{7,14}$/.test(detailItem.contact_phone) && (
                  <a className="card-call" href={`tel:${detailItem.contact_phone}`}>
                    <Phone size={15} aria-hidden="true" />
                    {detailItem.contact_phone}
                  </a>
                )}
            </div>

            <div className="detail-reviews">
              <h2>
                <Star size={16} aria-hidden="true" />
                Reviews for {detailItem.provider_name || detailItem.hirer_name}
              </h2>
              {detailReviews.loading ? (
                <p className="activity-empty">{tr("Loading reviews…")}</p>
              ) : detailReviews.items.length === 0 ? (
                <p className="activity-empty">No completed-booking reviews yet.</p>
              ) : (
                detailReviews.items.map((rev) => (
                  <div className="review-card" key={rev.id}>
                    <strong>{rev.rating} / 5 ★</strong>
                    <p>{rev.review_text || 'Completed booking review'}</p>
                    <button type="button" className="button outline small" onClick={()=>{
                      setSelected({id:rev.id,reportType:'review'});
                      setDetailItem(null);
                      requireAuth('report');
                    }}>{tr("Report review")}</button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </ModalDialog>

      {moderation && <Moderation token={token} onClose={() => setModeration(false)} />}

      {/* Main Action Modal (Auth, Post, Listing, Booking, Contact, Apply, Report) */}
      <ModalDialog
        open={Boolean(modal)}
        onClose={() => {
          setModal('');
          setBookingReceipt(null);
          pendingPaymentRef.current = null;
          setPendingAction('');
          setPendingRoute('');
          setFormError('');
        }}
        eyebrow={bookingReceipt ? tr("PAYMENT CONFIRMED") : 'LET’S GET STARTED'}
        title={bookingReceipt ? tr("Booking & payment confirmed") : modalTitle}
        className={
          modal.startsWith('auth/')
            ? 'auth-dialog'
            : ['booking', 'booking-work'].includes(modal)
            ? 'booking-dialog'
            : ['listing', 'post'].includes(modal)
            ? 'wide-form-dialog'
            : ''
        }
        idPrefix="action-modal"
      >
        {bookingReceipt ? (
          <div className="booking-receipt-done">
            <div className="booking-receipt-icon" aria-hidden="true">
              <Check size={24} />
            </div>
            <h3>{bookingReceipt.title}</h3>
            <p className="booking-receipt-sub">
              {bookingReceipt.location ? `${bookingReceipt.location} · ` : ''}{tr("Receipt")}{' '}
              <strong>{bookingReceipt.receiptNo || tr("Confirmed")}</strong>
            </p>
            <div className="payment-summary-strip">
              <div>
                <span>{tr("Paid Now")}</span>
                <strong>₹{Number(bookingReceipt.paidNow || 0).toLocaleString('en-IN')}</strong>
              </div>
              <div>
                <span>{tr("Balance Due After Work")}</span>
                <span>
                  {bookingReceipt.balanceLater > 0
                    ? `₹${Number(bookingReceipt.balanceLater).toLocaleString('en-IN')}`
                    : '₹0 (Settled in Advance)'}
                </span>
              </div>
            </div>
            <div className="booking-pay-actions">
              <Link
                href="/dashboard/activity"
                className="button outline"
                onClick={() => {
                  setModal('');
                  setBookingReceipt(null);
                }}
              >
                <Activity size={15} aria-hidden="true" /> {tr("Track in Activity")}
              </Link>
              <button
                type="button"
                className="button dark"
                onClick={() => {
                  setModal('');
                  setBookingReceipt(null);
                }}
              >
                {tr("Done")}
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : modal && modal.startsWith('auth/') ? (
          <AuthShowcase
            compact
            initialMode={modal === 'auth/register' ? 'register' : 'login'}
            onModeChange={(nextMode) => setModal(nextMode === 'register' ? 'auth/register' : 'auth/login')}
            onSuccess={(data) => {
              setToken(data.accessToken);
              const nextAction = pendingAction;
              const nextRoute = pendingRoute;
              setPendingAction('');
              setPendingRoute('');
              setModal(nextAction || '');
              pushToast('Welcome back! You are signed in.');
              if (!nextAction && nextRoute) {
                router.push(nextRoute);
              }
            }}
          />
        ) : modal ? (
          <ActionModalForm
            key={modal}
            modal={modal}
            selectedItem={selected}
            area={area}
            areaLabel={areaLabel}
            me={me}
            token={token}
            organizations={organizations}
            submitting={submitting}
            formError={formError}
            onSubmitPayload={submitModalPayload}
          />
        ) : null}
      </ModalDialog>
    </>
  );
}
