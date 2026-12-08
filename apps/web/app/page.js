'use client';
import { apiFetch, saveSession, clearSession, friendlyError } from './auth-client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Moderation from './moderation';
import Select from './select';
import DateTimeField from './date-time-field';
import LocationMap, { QUICK_CITIES } from './location-map';
import ModalDialog, { closeDialogWithAnimation } from './ui-dialog';
import {
  Activity,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  Check,
  ChevronDown,
  ClipboardList,
  Clock,
  Compass,
  Eye,
  EyeOff,
  HardHat,
  Heart,
  HeartHandshake,
  Laptop,
  LayoutGrid,
  List,
  LocateFixed,
  MapPin,
  Menu,
  MessageSquare,
  Phone,
  Plus,
  Search,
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
  const router = useRouter();
  const uid = useId();
  const areaDialogRef = useRef(null);
  const mobileDrawerRef = useRef(null);
  const mobileScrollerRef = useRef(null);
  const mobileSheetRef = useRef(null);
  const loadMoreRef = useRef(null);
  const fetchingPageRef = useRef(0);
  const lastFeedKeyRef = useRef('');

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
  const [form, setForm] = useState({});
  const [token, setToken] = useState('');
  const [toast, setToast] = useState(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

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
  const [viewMode, setViewMode] = useState('grid');
  const [savedIds, setSavedIds] = useState(new Set());

  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState('');
  const [headerHidden, setHeaderHidden] = useState(false);

  function pushToast(text, tone = 'success') {
    setToast({ id: Date.now(), text, tone });
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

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

  // Sync auth token
  useEffect(() => {
    const sync = () => setToken(localStorage.getItem('ks-token') || '');
    sync();
    window.addEventListener('ks-session', sync);
    window.addEventListener('storage', sync);
    return () => {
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
        setIsAdmin(Boolean(user?.is_admin));
        setUnreadCount((notifRes?.data || []).filter((n) => !n.read).length);
        setOrganizations(orgRes?.data || []);
        setSavedIds(new Set((savedRes?.data || []).map((s) => s.id)));
      })
      .catch(() => {
        if (active) setIsAdmin(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  // Fetch marketplace results (seamless append for page > 1)
  const feedKey = useMemo(
    () => JSON.stringify({ tab, submitted, filters, personFilters, availableNow, area }),
    [tab, submitted, filters, personFilters, availableNow, area]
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

    const params = new URLSearchParams(
      Number.isFinite(area.lat) && Number.isFinite(area.lng)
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

    apiFetch(`${base}/${tab === 'people' ? 'listings' : 'work-posts'}?${params}`)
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
        if (entry.intersectionRatio < threshold && drawer.open) {
          drawer.close();
          setMenuOpen(false);
        }
      },
      { root: drawer, threshold: [threshold, 1] }
    );
    observer.observe(sheet);

    const onCancel = (e) => {
      if (e.cancelable) {
        e.preventDefault();
        scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
      }
    };
    drawer.addEventListener('cancel', onCancel);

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
      if (scrollListener) scroller.removeEventListener('scroll', scrollListener);
    };
  }, []);

  async function openMobileDrawer() {
    const drawer = mobileDrawerRef.current;
    const scroller = mobileScrollerRef.current;
    if (!drawer || !scroller) return;
    setMenuOpen(true);
    if (!drawer.open) drawer.showModal();
    if (!CSS.supports('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    scroller.scrollTo({ left: 0, behavior: 'auto' });
  }

  function closeMobileDrawer() {
    const scroller = mobileScrollerRef.current;
    if (scroller) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
    } else {
      mobileDrawerRef.current?.close();
      setMenuOpen(false);
    }
  }

  const sortedItems = useMemo(() => {
    if (sortBy === 'default') return items;
    const copy = [...items];
    copy.sort((a, b) => {
      const valA = Number(a.rate ?? a.budget ?? 0);
      const valB = Number(b.rate ?? b.budget ?? 0);
      return sortBy === 'price_asc' ? valA - valB : valB - valA;
    });
    return copy;
  }, [items, sortBy]);

  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (submitted.trim()) chips.push({ key: 'q', label: `Search: "${submitted.trim()}"` });
    if (tab === 'work') {
      if (filters.category) chips.push({ key: 'category', label: `Category: ${filters.category}` });
      if (filters.workType) chips.push({ key: 'workType', label: `Type: ${filters.workType}` });
      if (filters.minBudget) chips.push({ key: 'minBudget', label: `Min ₹${filters.minBudget}` });
      if (filters.maxBudget) chips.push({ key: 'maxBudget', label: `Max ₹${filters.maxBudget}` });
    } else {
      if (availableNow) chips.push({ key: 'availableNow', label: 'Available now' });
      if (personFilters.category) chips.push({ key: 'category', label: `Category: ${personFilters.category}` });
      if (personFilters.rateType) chips.push({ key: 'rateType', label: `Rate: Per ${personFilters.rateType}` });
      if (personFilters.minRate) chips.push({ key: 'minRate', label: `Min ₹${personFilters.minRate}` });
      if (personFilters.maxRate) chips.push({ key: 'maxRate', label: `Max ₹${personFilters.maxRate}` });
    }
    return chips;
  }, [submitted, tab, filters, personFilters, availableNow]);

  function clearChip(key) {
    setPage(1);
    if (key === 'q') {
      setQuery('');
      setSubmitted('');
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
    pushToast('Detecting your location…', 'info');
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

  const open = (kind) => {
    setForm(
      ['listing', 'post'].includes(kind) && Number.isFinite(area?.lat) && Number.isFinite(area?.lng)
        ? { useMapPin: true, city: area.city || '', locality: area.locality || '' }
        : {}
    );
    setFormError('');
    setShowPassword(false);
    setModal(kind);
  };

  const requireAuth = (kind) => {
    if (token) open(kind);
    else {
      setPendingAction(kind);
      open('auth/login');
    }
  };

  async function submit(e) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    let path = modal;
    let body = { ...form };
    if (modal === 'listing') {
      path = 'listings';
      body.rate = Number(body.rate);
      body.serviceAreas = (body.serviceAreas || '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    }
    if (['listing', 'post'].includes(modal)) {
      if (body.useMapPin && Number.isFinite(area?.lat) && Number.isFinite(area?.lng)) {
        body.location = { lat: area.lat, lng: area.lng };
      }
      delete body.useMapPin;
    }
    if (modal === 'post') {
      path = 'work-posts';
      body.budget = Number(body.budget);
      body.headcount = Number(body.headcount || 1);
      if (!body.organizationId) delete body.organizationId;
    }
    if (modal === 'report') {
      path = 'reports';
      body = {
        targetType: tab === 'people' ? 'listing' : 'work_post',
        targetId: selected.id,
        reason: body.reason,
      };
    }
    if (modal === 'contact') {
      path = 'contact-requests';
      body = { listingId: selected.id, message: body.message };
    }
    if (modal === 'apply') {
      path = `work-posts/${selected.id}/applications`;
      body = { message: body.message };
    }
    if (modal === 'booking') {
      path = 'bookings';
      body = {
        listingId: selected.id,
        startAt: new Date(body.startAt).toISOString(),
        endAt: new Date(body.endAt).toISOString(),
        description: body.description,
        location: body.location,
        allowNegotiation: body.allowNegotiation !== false,
      };
    }
    if (modal === 'booking-work') {
      path = `work-posts/${selected.id}/booking-requests`;
      body = {
        startAt: new Date(body.startAt).toISOString(),
        endAt: new Date(body.endAt).toISOString(),
        description: body.description,
        location: body.location,
        allowNegotiation: body.allowNegotiation !== false,
      };
    }

    try {
      const r = await apiFetch(`${base}/${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || 'Something went wrong');

      if (modal === 'auth/login') {
        saveSession(data);
        setToken(data.accessToken);
        setForm(
          ['listing', 'post'].includes(pendingAction) && Number.isFinite(area?.lat) && Number.isFinite(area?.lng)
            ? { useMapPin: true, city: area.city || '', locality: area.locality || '' }
            : {}
        );
        const nextAction = pendingAction;
        setPendingAction('');
        setModal(nextAction || '');
        pushToast('Welcome back! You are signed in.');
      } else if (modal === 'auth/register') {
        setModal('auth/login');
        pushToast('Account created! Please sign in.');
      } else {
        setModal('');
        setDetailItem(null);
        const msg = ['booking', 'booking-work'].includes(modal)
          ? `Booking request sent. ${
              data.smsStatus === 'queued'
                ? 'An SMS was queued for the recipient.'
                : 'Track updates in My activity.'
            }`
          : ['contact', 'apply', 'report'].includes(modal)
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
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setSubmitting(false);
    }
  }

  const field = (name, label, placeholder, type = 'text', required = true, autoComplete) => {
    const inputId = `${uid}-${modal}-${name}`;
    if (type === 'password') {
      return (
        <label htmlFor={inputId}>
          <span>{label}</span>
          <div className="password-field">
            <input
              id={inputId}
              placeholder={placeholder}
              type={showPassword ? 'text' : 'password'}
              required={required}
              autoComplete={autoComplete}
              value={form[name] || ''}
              onChange={(e) => setForm({ ...form, [name]: e.target.value })}
            />
            <button
              type="button"
              className="password-toggle"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              data-tip={showPassword ? 'Hide password' : 'Show password'}
              data-tip-pos="left"
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          </div>
          {modal === 'auth/register' && (
            <small className="field-hint">Use 8–128 characters to keep your account secure.</small>
          )}
        </label>
      );
    }
    return (
      <label htmlFor={inputId}>
        <span>{label}</span>
        <input
          id={inputId}
          placeholder={placeholder}
          type={type}
          required={required}
          autoComplete={autoComplete}
          value={form[name] || ''}
          onChange={(e) => setForm({ ...form, [name]: e.target.value })}
        />
      </label>
    );
  };

  const areaLabel = area
    ? Number.isFinite(area.lat)
      ? [area.locality, area.city].filter(Boolean).join(', ') || 'Selected map pin'
      : `${area.locality}, ${area.city}`
    : 'Choose your area';

  const modalTitle =
    modal === 'auth/login'
      ? 'Welcome back'
      : modal === 'auth/register'
      ? 'Join KaamSang'
      : modal === 'listing'
      ? 'Share your skill'
      : modal === 'post'
      ? 'Post a requirement'
      : modal === 'contact'
      ? 'Request contact'
      : ['booking', 'booking-work'].includes(modal)
      ? 'Request a booking'
      : modal === 'report'
      ? 'Report this listing'
      : 'Apply for work';

  return (
    <>
      <a href="#discover" className="skip-link visually-hidden">
        Skip to search and jobs
      </a>

      <header className={`header top-bar ${headerHidden ? 'is-hidden' : ''}`}>
        <div className="header-inner">
          <div className="header-left">
            <a className="brand" href="#top">
              <span className="brandmark" aria-hidden="true">✳</span>
              <span>
                kaam<span>sang</span>
                <small>कामसंग</small>
              </span>
            </a>

            <button
              type="button"
              className="location-pill"
              onClick={() => setAreaOpen(true)}
              data-tip="Change city, map pin & search radius"
              data-tip-pos="bottom"
              aria-label={`Change search area, currently ${areaLabel}`}
            >
              <MapPin size={15} aria-hidden="true" />
              <span>{areaLabel}</span>
              {area && <em className="location-radius-tag">{area.radiusKm || 10} km</em>}
              <ChevronDown size={14} aria-hidden="true" />
            </button>
          </div>

          <nav className="header-actions" aria-label="Primary">
            {isAdmin && (
              <button
                type="button"
                className="text-btn"
                data-tip="Review safety reports"
                data-tip-pos="bottom"
                onClick={() => setModeration(true)}
              >
                <ShieldAlert size={15} aria-hidden="true" />
                Reports
              </button>
            )}
            {token && (
              <>
                <button
                  type="button"
                  className="text-btn"
                  data-tip="Bookings, applications & notifications"
                  data-tip-pos="bottom"
                  onClick={() => router.push('/dashboard/activity')}
                >
                  <Activity size={15} aria-hidden="true" />
                  Activity
                  {unreadCount > 0 && (
                    <span className="nav-badge" aria-label={`${unreadCount} unread notifications`}>
                      {unreadCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className="text-btn"
                  data-tip="Edit or pause your listings & jobs"
                  data-tip-pos="bottom"
                  onClick={() => router.push('/dashboard/posts')}
                >
                  <ClipboardList size={15} aria-hidden="true" />
                  My posts
                </button>
                <button
                  type="button"
                  className="text-btn"
                  data-tip="Organizations & team hiring"
                  data-tip-pos="bottom"
                  onClick={() => router.push('/dashboard/business')}
                >
                  <Building2 size={15} aria-hidden="true" />
                  Business
                </button>
                <button
                  type="button"
                  className="text-btn"
                  data-tip="Personal profile, phone & schedule"
                  data-tip-pos="bottom"
                  onClick={() => router.push('/dashboard/profile')}
                >
                  <UserRound size={15} aria-hidden="true" />
                  Profile
                </button>
              </>
            )}
            <button
              type="button"
              className="text-btn"
              data-tip={token ? 'Sign out of your account' : 'Sign in to post, apply or book'}
              data-tip-pos="bottom"
              onClick={() => (token ? logout() : open('auth/login'))}
            >
              {token ? 'Sign out' : 'Log in'}
            </button>
            <button
              type="button"
              className="button dark small"
              data-tip={token ? 'Publish a new skill listing' : 'Create a free KaamSang account'}
              data-tip-pos="bottom-left"
              onClick={() => open(token ? 'listing' : 'auth/register')}
            >
              {token ? 'Add skill' : 'Get started'}
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          </nav>

          <button
            type="button"
            className="menu-toggle"
            aria-label="Open navigation menu"
            data-tip="Open menu"
            data-tip-pos="left"
            aria-expanded={menuOpen}
            aria-controls="mobile-drawer"
            onClick={openMobileDrawer}
          >
            <Menu size={21} aria-hidden="true" />
            {unreadCount > 0 && <span className="menu-dot" aria-hidden="true" />}
          </button>
        </div>
      </header>

      {/* Native top-layer swipeable mobile navigation drawer */}
      <dialog ref={mobileDrawerRef} id="mobile-drawer" className="Drawer" aria-label="Navigation drawer">
        <div ref={mobileScrollerRef} className="Drawer-scroller">
          <nav ref={mobileSheetRef} className="Drawer-sheet" aria-label="Mobile navigation">
            <div className="Drawer-head">
              <span className="brand">
                <span className="brandmark" aria-hidden="true">✳</span>
                <span>
                  kaam<span>sang</span>
                </span>
              </span>
              <button
                type="button"
                className="Drawer-close"
                aria-label="Close navigation menu"
                autoFocus
                onClick={closeMobileDrawer}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="Drawer-links">
              <button
                type="button"
                onClick={() => {
                  closeMobileDrawer();
                  setAreaOpen(true);
                }}
              >
                <span>
                  <MapPin size={17} aria-hidden="true" /> Area: {areaLabel}
                </span>
                <ChevronDown size={15} aria-hidden="true" />
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    closeMobileDrawer();
                    setModeration(true);
                  }}
                >
                  <span>
                    <ShieldAlert size={17} aria-hidden="true" /> Moderation reports
                  </span>
                </button>
              )}

              {token && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileDrawer();
                      router.push('/dashboard/activity');
                    }}
                  >
                    <span>
                      <Activity size={17} aria-hidden="true" /> My activity
                    </span>
                    {unreadCount > 0 && <span className="nav-badge">{unreadCount}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileDrawer();
                      router.push('/dashboard/posts');
                    }}
                  >
                    <span>
                      <ClipboardList size={17} aria-hidden="true" /> My posts
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileDrawer();
                      router.push('/dashboard/business');
                    }}
                  >
                    <span>
                      <Building2 size={17} aria-hidden="true" /> Business
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileDrawer();
                      router.push('/dashboard/profile');
                    }}
                  >
                    <span>
                      <UserRound size={17} aria-hidden="true" /> Profile
                    </span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  closeMobileDrawer();
                  if (token) logout();
                  else open('auth/login');
                }}
              >
                <span>{token ? 'Sign out' : 'Log in'}</span>
              </button>
            </div>

            <div className="Drawer-footer">
              <button
                type="button"
                className="button dark"
                onClick={() => {
                  closeMobileDrawer();
                  open(token ? 'listing' : 'auth/register');
                }}
              >
                {token ? 'Add your skill' : 'Get started'}
                <ArrowUpRight size={16} aria-hidden="true" />
              </button>
            </div>
          </nav>
        </div>
      </dialog>

      <main id="top">
        <section className="market-intro">
          <div className="intro-copy">
            <div className="intro-kicker">
              <span className="pulse" aria-hidden="true" />
              KAAM BHI, KAAMGAR BHI
            </div>
            <h1>
              Find trusted work, <em>right near you.</em>
            </h1>
            <p>Ghar, shehar ya gaon — connect directly with local skilled workers or verified opportunities.</p>
          </div>

          <div className="quick-actions">
            <button type="button" className="quick-action primary" onClick={() => requireAuth('post')}>
              <span className="quick-icon" aria-hidden="true">
                <Plus size={19} />
              </span>
              <span>
                <strong>Post a job</strong>
                <small>Hire nearby talent fast</small>
              </span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </button>
            <button type="button" className="quick-action" onClick={() => requireAuth('listing')}>
              <span className="quick-icon" aria-hidden="true">
                <Sparkles size={18} />
              </span>
              <span>
                <strong>Add your skill</strong>
                <small>Get booked in your area</small>
              </span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </button>
          </div>
        </section>

        <section className="discovery" id="discover">
          <div className="searchbox">
            <div className="searchbox-top">
              <div className="tabs" role="tablist" aria-label="Marketplace view">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'work'}
                  className={tab === 'work' ? 'active' : ''}
                  onClick={() => {
                    setTab('work');
                    setSubmitted(query);
                    setPage(1);
                  }}
                >
                  <BriefcaseBusiness size={17} aria-hidden="true" />
                  Find jobs
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'people'}
                  className={tab === 'people' ? 'active' : ''}
                  onClick={() => {
                    setTab('people');
                    setSubmitted(query);
                    setPage(1);
                  }}
                >
                  <Users size={17} aria-hidden="true" />
                  Find people
                </button>
              </div>

              {area && Number.isFinite(area.lat) && (
                <div className="quick-radius-bar" aria-label="Search radius">
                  <span>Radius:</span>
                  {[5, 10, 25, 50, 100].map((km) => (
                    <button
                      key={km}
                      type="button"
                      data-tip={`Search within ${km} km`}
                      className={(area.radiusKm || 10) === km ? 'is-active' : ''}
                      onClick={() => changeRadiusQuick(km)}
                    >
                      {km} km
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
                    ? 'Search plumber, electrician, tutor, driver...'
                    : 'Search jobs, skills, companies or areas...'
                }
                maxLength={100}
                aria-label={tab === 'people' ? 'Search people' : 'Search jobs'}
              />
              {query && (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="Clear search text"
                  data-tip="Clear search"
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
                Search
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>

            <div className="search-subrow">
              <button
                type="button"
                className="filters-toggle"
                aria-expanded={filtersExpanded}
                aria-controls="advanced-filters"
                onClick={() => setFiltersExpanded((v) => !v)}
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span>More filters</span>
                <ChevronDown size={14} aria-hidden="true" className={filtersExpanded ? 'rotated' : ''} />
              </button>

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
                    <strong>Available now</strong>
                  </label>
                  <span>Live schedule · IST</span>
                </div>
              )}
            </div>

            <div id="advanced-filters" className={`filters-expandable ${filtersExpanded ? 'is-open' : ''}`}>
              <div>
                {tab === 'people' ? (
                  <div className="filter-row">
                    <span className="filter-help">Set filters and press Search. Rate range requires a rate type.</span>
                    <label>
                      Category
                      <input
                        placeholder="Any category"
                        maxLength={100}
                        value={personDraft.category}
                        onChange={(e) => setPersonDraft({ ...personDraft, category: e.target.value })}
                      />
                    </label>
                    <label>
                      Rate type
                      <Select
                        label="Rate type"
                        value={personDraft.rateType}
                        onChange={(value) => setPersonDraft({ ...personDraft, rateType: value })}
                        options={[
                          { value: '', label: 'Any type' },
                          ...['hour', 'day', 'project', 'month'].map((x) => ({
                            value: x,
                            label: x === 'project' ? 'Per project' : `Per ${x}`,
                          })),
                        ]}
                      />
                    </label>
                    <label>
                      Min rate ₹
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Any"
                        value={personDraft.minRate}
                        onChange={(e) => setPersonDraft({ ...personDraft, minRate: e.target.value })}
                      />
                    </label>
                    <label>
                      Max rate ₹
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Any"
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
                      Clear
                    </button>
                  </div>
                ) : (
                  <div className="filter-row">
                    <span className="filter-help">Refine job listings and press Search.</span>
                    <label>
                      Category
                      <input
                        placeholder="Any category"
                        value={draftFilters.category}
                        maxLength={100}
                        onChange={(e) => setDraftFilters({ ...draftFilters, category: e.target.value })}
                      />
                    </label>
                    <label>
                      Work type
                      <Select
                        label="Work type"
                        value={draftFilters.workType}
                        onChange={(value) => setDraftFilters({ ...draftFilters, workType: value })}
                        options={[
                          { value: '', label: 'Any type' },
                          ...['hourly', 'daily', 'project', 'part-time', 'full-time'].map((x) => ({
                            value: x,
                            label: x[0].toUpperCase() + x.slice(1),
                          })),
                        ]}
                      />
                    </label>
                    <label>
                      Min budget ₹
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Any"
                        value={draftFilters.minBudget}
                        onChange={(e) => setDraftFilters({ ...draftFilters, minBudget: e.target.value })}
                      />
                    </label>
                    <label>
                      Max budget ₹
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Any"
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
                      Clear
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="categories" role="region" aria-label="Quick category explore" tabIndex={0}>
            <span className="categories-label">EXPLORE</span>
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
                  <span>{name}</span>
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
                  <h2>Choose your area to discover nearby work</h2>
                  <p>Use GPS, pick a city below, or open the interactive map to adjust your radius.</p>
                </div>
              </div>

              <div className="area-onboarding-actions">
                <button type="button" className="button dark small" onClick={quickLocate}>
                  <LocateFixed size={15} aria-hidden="true" />
                  Use my current location
                </button>
                <button type="button" className="button outline small" onClick={() => setAreaOpen(true)}>
                  <MapPin size={15} aria-hidden="true" />
                  Open interactive map
                </button>
              </div>

              <div className="area-onboarding-cities" role="group" aria-label="Popular cities">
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
              <div className="eyebrow muted">EXPLORE KAAMSANG</div>
              <h2>
                {tab === 'people' ? 'People ready to help' : 'Jobs near you'}
                <span className="dot">.</span>
              </h2>
            </div>

            <div className="results-controls">
              <span className="result-label">
                {loading
                  ? 'SEARCHING'
                  : pagination
                  ? hasMore
                    ? `${sortedItems.length} OF ${pagination.total} RESULTS`
                    : `${pagination.total} RESULTS`
                  : `${sortedItems.length} RESULTS`}
              </span>

              <div className="sort-control">
                <Select
                  label="Sort results"
                  value={sortBy}
                  onChange={setSortBy}
                  options={[
                    { value: 'default', label: 'Sort: Default' },
                    { value: 'price_asc', label: 'Price: Low to High' },
                    { value: 'price_desc', label: 'Price: High to Low' },
                  ]}
                />
              </div>

              <div className="view-toggle" role="group" aria-label="Layout density">
                <button
                  type="button"
                  className={viewMode === 'grid' ? 'is-active' : ''}
                  aria-label="Grid view"
                  data-tip="Grid view"
                  aria-pressed={viewMode === 'grid'}
                  onClick={() => setViewMode('grid')}
                >
                  <LayoutGrid size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={viewMode === 'list' ? 'is-active' : ''}
                  aria-label="Compact list view"
                  data-tip="Compact list view"
                  data-tip-pos="left"
                  aria-pressed={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                >
                  <List size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {activeFilterChips.length > 0 && (
            <div className="active-chips" role="region" aria-label="Active filters">
              {activeFilterChips.map((chip) => (
                <button key={chip.key} type="button" className="filter-chip" onClick={() => clearChip(chip.key)}>
                  <span>{chip.label}</span>
                  <X size={13} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}

          {!area ? null : error ? (
            <div className="empty">
              <strong>Could not reach the KaamSang API</strong>
              <span>Start the API server or check your connection, then try again.</span>
            </div>
          ) : loading ? (
            <div className={`cards ${viewMode === 'list' ? 'cards-list' : ''}`} aria-busy="true" aria-label="Loading results">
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
              <strong>No matches found in this area.</strong>
              <span>
                No {tab === 'people' ? 'skill listings' : 'work posts'} matched within {area.radiusKm || 10} km.{' '}
                {tab === 'people' && availableNow
                  ? 'Try turning off "Available now" or widening your radius.'
                  : 'Try expanding the radius to 25–50 km or post your own requirement.'}
              </span>
              <div className="empty-actions">
                {(area.radiusKm || 10) < 50 && (
                  <button type="button" className="button outline small" onClick={() => changeRadiusQuick(50)}>
                    Expand to 50 km
                  </button>
                )}
                <button type="button" className="button dark small" onClick={() => requireAuth(tab === 'people' ? 'listing' : 'post')}>
                  {tab === 'people' ? 'Add your skill' : 'Post work'}
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div className={`cards ${viewMode === 'list' ? 'cards-list' : ''}`}>
              {sortedItems.map((item, index) => {
                const isSaved = savedIds.has(item.id);
                return (
                  <article
                    className={`card marketplace-card ${index >= 6 ? 'deferred-card' : ''} ${
                      tab === 'people' && item.availability_status === 'outside_schedule' ? 'worker-outside' : ''
                    }`}
                    key={item.id}
                  >
                    <div className="card-head">
                      <div className="card-identity">
                        <div className="avatar" aria-hidden="true">
                          {(item.provider_name || item.hirer_name || '?').charAt(0).toUpperCase()}
                        </div>
                        <div className="identity-name">
                          <strong>{item.provider_name || item.hirer_name}</strong>
                          <span>{tab === 'work' ? 'Hiring' : 'Skill provider'}</span>
                          {tab === 'people' && (
                            <span className={`worker-status ${item.availability_status || 'schedule_not_set'}`}>
                              <i aria-hidden="true" />
                              {item.availability_status === 'available_now'
                                ? 'Available now'
                                : item.availability_status === 'outside_schedule'
                                ? 'Outside hours'
                                : 'Schedule open'}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="card-tags">
                        {item.is_demo && <span className="demo-tag">Sample</span>}
                        <span className="tag">{item.category}</span>
                      </div>
                    </div>

                    <h3>
                      <button type="button" className="card-title-btn" onClick={() => openDetails(item)}>
                        {item.title}
                      </button>
                    </h3>
                    <p>{item.description}</p>

                    <div className="job-badges">
                      <span>
                        <MapPin size={13} aria-hidden="true" />
                        {item.locality ? `${item.locality}, ` : ''}
                        {item.city}
                      </span>
                      <span>
                        <Clock size={13} aria-hidden="true" />
                        {item.rate_type || item.work_type}
                      </span>
                      {tab === 'work' && Number(item.headcount) > 1 && (
                        <span>
                          <Users size={13} aria-hidden="true" />
                          {item.headcount} needed
                        </span>
                      )}
                    </div>

                    <div className="card-bottom">
                      <div>
                        <small>{tab === 'work' ? 'BUDGET' : 'STARTING AT'}</small>
                        <strong>₹{item.rate ?? item.budget}</strong>
                        <small> / {item.rate_type || item.work_type}</small>
                      </div>
                      {item.contact_phone && /^\+[1-9]\d{7,14}$/.test(item.contact_phone) && (
                        <a
                          className="card-call-pill"
                          data-tip="Call directly with your phone app"
                          href={`tel:${item.contact_phone}`}
                        >
                          <Phone size={13} aria-hidden="true" />
                          Call
                        </a>
                      )}
                    </div>

                    <div className="card-actions">
                      {tab === 'people' ? (
                        <>
                          <button
                            type="button"
                            className="card-primary"
                            data-tip="Send a booking request with date & terms"
                            onClick={() => {
                              setSelected(item);
                              requireAuth('booking');
                            }}
                          >
                            Request booking
                            <ArrowRight size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            data-tip="View full description & reviews"
                            onClick={() => openDetails(item)}
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            className={`icon-action ${isSaved ? 'is-saved' : ''}`}
                            aria-label={isSaved ? 'Remove from saved skills' : 'Save skill'}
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
                            data-tip="Apply to this job opportunity"
                            onClick={() => {
                              setSelected(item);
                              requireAuth('apply');
                            }}
                          >
                            Apply now
                            <ArrowRight size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            data-tip="View full job details & reviews"
                            onClick={() => openDetails(item)}
                          >
                            Details
                          </button>
                        </>
                      )}

                      <details className="card-more">
                        <summary aria-label="More options" data-tip="More actions" data-tip-pos="left">
                          •••
                        </summary>
                        <div>
                          {tab === 'people' && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelected(item);
                                requireAuth('contact');
                              }}
                            >
                              Request contact
                            </button>
                          )}
                          {tab === 'work' && item.work_type !== 'full-time' && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelected(item);
                                requireAuth('booking-work');
                              }}
                            >
                              Request booking
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSelected(item);
                              requireAuth('report');
                            }}
                          >
                            Report
                          </button>
                          <button type="button" onClick={() => blockUser(item)}>
                            Block account
                          </button>
                        </div>
                      </details>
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
              <span>Loading more near you…</span>
            </div>
          )}

          {!loading && !error && !hasMore && sortedItems.length > 0 && pagination && pagination.total > 24 && (
            <div className="feed-end">
              <span>Showing all {pagination.total} results in this area</span>
              <button
                type="button"
                className="text-link-btn"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              >
                <ArrowUp size={14} aria-hidden="true" /> Back to top
              </button>
            </div>
          )}
        </section>

        <section className="how" id="how">
          <div>
            <div className="eyebrow">A LITTLE MORE HUMAN</div>
            <h2>
              Work works better
              <br />
              <em>together.</em>
            </h2>
            <p>Big project or small daily task, KaamSang helps workers and local hirers connect directly without friction.</p>
          </div>
          <div className="steps">
            <div>
              <span>01</span>
              <p>
                <b>Choose your neighbourhood</b>
                <small>Pick your pin and search radius in one tap.</small>
              </p>
            </div>
            <div>
              <span>02</span>
              <p>
                <b>Discover skills &amp; jobs</b>
                <small>Filter by category, schedule availability, and transparent rates.</small>
              </p>
            </div>
            <div>
              <span>03</span>
              <p>
                <b>Book, negotiate &amp; track</b>
                <small>Confirm terms, chat in-app, and leave verified reviews.</small>
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <a className="brand" href="#top">
          <span className="brandmark" aria-hidden="true">✳</span>
          <span>
            kaam<span>sang</span>
          </span>
        </a>
        <p>Kaam Bhi, Kaamgar Bhi.</p>
        <span>Made for every skill &amp; every opportunity.</span>
      </footer>

      {/* Mobile bottom quick navigation bar */}
      <nav className="mobile-bottom-nav" aria-label="Quick navigation">
        <a href="#discover" className="is-active">
          <Search size={18} aria-hidden="true" />
          <span>Explore</span>
        </a>
        <button type="button" onClick={() => setAreaOpen(true)}>
          <MapPin size={18} aria-hidden="true" />
          <span>Area</span>
        </button>
        <button type="button" onClick={() => requireAuth(tab === 'people' ? 'listing' : 'post')}>
          <Plus size={18} aria-hidden="true" />
          <span>{tab === 'people' ? 'Add skill' : 'Post job'}</span>
        </button>
        <button type="button" onClick={() => (token ? router.push('/dashboard/activity') : open('auth/login'))}>
          <Bell size={18} aria-hidden="true" />
          <span>{token ? 'Activity' : 'Log in'}</span>
          {unreadCount > 0 && <em className="bottom-badge">{unreadCount}</em>}
        </button>
      </nav>

      {/* Floating Back-to-Top button on long scroll */}
      {showTopBtn && (
        <button
          type="button"
          className="back-to-top"
          aria-label="Scroll back to top"
          data-tip="Back to top"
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
            data-tip="Dismiss"
            data-tip-pos="left"
            onClick={() => setToast(null)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Smooth Slide-over Location Map Drawer (Native top-layer <dialog>) */}
      <dialog
        ref={areaDialogRef}
        closedby="any"
        className="area-drawer-dialog"
        aria-labelledby="area-title"
        aria-describedby="area-description"
      >
        <aside className="area-drawer area-dialog">
          <div className="area-drawer-header">
            <div className="area-drawer-icon" aria-hidden="true">
              <MapPin size={20} />
            </div>
            <div>
              <span>YOUR LOCATION</span>
              <strong>Find kaam nearby</strong>
            </div>
            <button
              type="button"
              className="area-drawer-close"
              aria-label="Close location panel"
              data-tip="Close (Esc)"
              data-tip-pos="left"
              onClick={() => closeDialogWithAnimation(areaDialogRef.current)}
            >
              <X size={19} aria-hidden="true" />
            </button>
          </div>

          <div className="area-drawer-content">
            <div className="area-drawer-kicker">
              <span aria-hidden="true" /> YOUR NEIGHBOURHOOD
            </div>
            <h1 id="area-title">
              Choose your area<span>.</span>
            </h1>
            <p id="area-description">Tap or drag the map pin, search a place, or choose a city to preview your radius.</p>

            {areaOpen && (
              <LocationMap
                value={areaDraft}
                radiusKm={areaDraft.radiusKm || 10}
                onChange={(point) => setAreaDraft((current) => ({ ...current, ...point }))}
                onLocate={(point) => {
                  setAreaDraft((current) => ({ ...current, ...point }));
                }}
              />
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (Number.isFinite(areaDraft.lat) && Number.isFinite(areaDraft.lng)) {
                  applyArea(areaDraft, true);
                  pushToast(`Area updated to ${[areaDraft.locality, areaDraft.city].filter(Boolean).join(', ') || 'map pin'} (${areaDraft.radiusKm || 10} km).`);
                }
              }}
            >
              <label>
                Search radius
                <Select
                  label="Search radius"
                  value={String(areaDraft.radiusKm || 10)}
                  onChange={(value) => setAreaDraft((current) => ({ ...current, radiusKm: Number(value) }))}
                  options={[5, 10, 25, 50, 100].map((n) => ({ value: String(n), label: `Within ${n} km` }))}
                />
              </label>

              <button
                type="submit"
                disabled={!Number.isFinite(areaDraft.lat) || !Number.isFinite(areaDraft.lng)}
                className="button dark"
              >
                Show work near this pin
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>
          </div>
        </aside>
      </dialog>

      {/* Listing / Work Post Detail Modal */}
      <ModalDialog
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        eyebrow={detailItem ? detailItem.category : ''}
        title={detailItem ? detailItem.title : ''}
        className="detail-dialog"
        idPrefix="detail"
      >
        {detailItem && (
          <div className="detail-body">
            <div className="detail-person">
              <div className="avatar" aria-hidden="true">
                {(detailItem.provider_name || detailItem.hirer_name || '?').charAt(0).toUpperCase()}
              </div>
              <div>
                <strong>{detailItem.provider_name || detailItem.hirer_name}</strong>
                <span>
                  {detailItem.locality ? `${detailItem.locality}, ` : ''}
                  {detailItem.city}
                </span>
              </div>
              <div className="detail-price">
                <strong>₹{detailItem.rate ?? detailItem.budget}</strong>
                <small>/ {detailItem.rate_type || detailItem.work_type}</small>
              </div>
            </div>

            <p className="detail-desc">{detailItem.description}</p>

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

            <div className="detail-actions">
              {tab === 'people' ? (
                <>
                  <button
                    type="button"
                    className="button dark small"
                    onClick={() => {
                      setSelected(detailItem);
                      setDetailItem(null);
                      requireAuth('booking');
                    }}
                  >
                    Request booking
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="button outline small"
                    onClick={() => {
                      setSelected(detailItem);
                      setDetailItem(null);
                      requireAuth('contact');
                    }}
                  >
                    <MessageSquare size={15} aria-hidden="true" />
                    Request contact
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="button dark small"
                    onClick={() => {
                      setSelected(detailItem);
                      setDetailItem(null);
                      requireAuth('apply');
                    }}
                  >
                    Apply now
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                  {detailItem.work_type !== 'full-time' && (
                    <button
                      type="button"
                      className="button outline small"
                      onClick={() => {
                        setSelected(detailItem);
                        setDetailItem(null);
                        requireAuth('booking-work');
                      }}
                    >
                      Request booking
                    </button>
                  )}
                </>
              )}
              {detailItem.contact_phone && /^\+[1-9]\d{7,14}$/.test(detailItem.contact_phone) && (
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
                <p className="activity-empty">Loading reviews…</p>
              ) : detailReviews.items.length === 0 ? (
                <p className="activity-empty">No completed-booking reviews yet.</p>
              ) : (
                detailReviews.items.map((rev) => (
                  <div className="review-card" key={rev.id}>
                    <strong>{rev.rating} / 5 ★</strong>
                    <p>{rev.review_text || 'Completed booking review'}</p>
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
          setPendingAction('');
          setFormError('');
          setShowPassword(false);
        }}
        eyebrow="LET’S GET STARTED"
        title={modalTitle}
        className={['booking', 'booking-work'].includes(modal) ? 'booking-dialog' : ''}
        idPrefix="action-modal"
      >
        <form className={['booking', 'booking-work'].includes(modal) ? 'booking-form' : undefined} onSubmit={submit}>
          {modal === 'auth/register' && field('name', 'Full name', 'Your full name', 'text', true, 'name')}
          {modal.startsWith('auth/') && (
            <>
              {field('email', 'Email address', 'you@example.com', 'email', true, 'email')}
              {field(
                'password',
                'Password',
                'At least 8 characters',
                'password',
                true,
                modal === 'auth/login' ? 'current-password' : 'new-password'
              )}
            </>
          )}

          {modal === 'report' && field('reason', 'Reason for reporting', 'Tell us what looks wrong')}
          {['contact', 'apply'].includes(modal) &&
            field('message', 'Your message', 'Introduce yourself and share relevant details')}

          {['booking', 'booking-work'].includes(modal) && (
            <>
              <label>
                <span>Work description</span>
                <textarea
                  required
                  maxLength={2000}
                  placeholder="What work needs to be done?"
                  value={form.description || ''}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </label>
              <label>
                <span>Work location</span>
                <input
                  required
                  maxLength={200}
                  placeholder="City, area or Remote"
                  value={form.location || ''}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                />
              </label>
              <DateTimeField
                label="Start"
                required
                value={form.startAt || ''}
                onChange={(value) => setForm({ ...form, startAt: value })}
              />
              <DateTimeField
                label="End"
                required
                value={form.endAt || ''}
                onChange={(value) => setForm({ ...form, endAt: value })}
              />
              <label className="booking-toggle">
                <input
                  type="checkbox"
                  checked={form.allowNegotiation !== false}
                  onChange={(e) => setForm({ ...form, allowNegotiation: e.target.checked })}
                />
                <span>Allow the other person to negotiate terms &amp; amount</span>
              </label>
            </>
          )}

          {['listing', 'post'].includes(modal) && (
            <>
              {field('title', modal === 'listing' ? 'Skill title' : 'Work title', modal === 'listing' ? 'e.g. Home Electrician' : 'e.g. Need plumber for kitchen sink')}
              {field('category', 'Category', 'e.g. Electrical, Plumbing, Dairy')}
              {field('city', 'City or district', 'e.g. Lucknow')}
              {field('locality', 'Locality or village', 'e.g. Gomti Nagar')}
              {Number.isFinite(area?.lat) && Number.isFinite(area?.lng) && (
                <label className="booking-toggle">
                  <input
                    type="checkbox"
                    checked={form.useMapPin === true}
                    onChange={(e) => setForm({ ...form, useMapPin: e.target.checked })}
                  />
                  <span>Use my selected map pin ({areaLabel}) so nearby search finds this</span>
                </label>
              )}
              {modal === 'listing' && (
                <label className="area-form-label">
                  <span>Other areas you serve (optional)</span>
                  <input
                    placeholder="e.g. Gomti Nagar, Aliganj"
                    value={form.serviceAreas || ''}
                    onChange={(e) => setForm({ ...form, serviceAreas: e.target.value })}
                  />
                </label>
              )}
              {field('description', 'Description', 'Describe experience, tools, or requirements')}
              {field(modal === 'listing' ? 'rate' : 'budget', modal === 'listing' ? 'Rate in ₹' : 'Budget in ₹', 'e.g. 500', 'number')}
              <Select
                showLabel
                label={modal === 'listing' ? 'Rate type' : 'Work type'}
                required
                value={form[modal === 'listing' ? 'rateType' : 'workType'] || ''}
                onChange={(value) => setForm({ ...form, [modal === 'listing' ? 'rateType' : 'workType']: value })}
                options={[
                  { value: '', label: `Choose ${modal === 'listing' ? 'rate' : 'work'} type`, disabled: true },
                  ...(modal === 'listing'
                    ? ['hour', 'day', 'project', 'month']
                    : ['hourly', 'daily', 'project', 'part-time', 'full-time']
                  ).map((x) => ({
                    value: x,
                    label: modal === 'listing' ? `Per ${x}` : x[0].toUpperCase() + x.slice(1),
                  })),
                ]}
              />
              {modal === 'post' && (
                <>
                  {field('headcount', 'People needed (default 1)', '1', 'number', false)}
                  <label>
                    <span>Posting as</span>
                    <Select
                      label="Posting as"
                      value={form.organizationId || ''}
                      onChange={(value) => setForm({ ...form, organizationId: value })}
                      options={[
                        { value: '', label: 'Individual' },
                        ...organizations
                          .filter((org) => org.role !== 'viewer')
                          .map((org) => ({ value: org.id, label: org.name })),
                      ]}
                    />
                  </label>
                </>
              )}
            </>
          )}

          {formError && (
            <p className="notice error" role="alert">
              {formError}
            </p>
          )}

          <button className="button dark" type="submit" disabled={submitting}>
            {submitting
              ? 'Please wait…'
              : modal.startsWith('auth/')
              ? 'Continue'
              : ['contact', 'apply', 'booking', 'booking-work', 'report'].includes(modal)
              ? 'Send request'
              : 'Publish'}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </form>

        {modal.startsWith('auth/') && (
          <button
            type="button"
            className="switch"
            onClick={() => {
              setModal(modal === 'auth/login' ? 'auth/register' : 'auth/login');
              setFormError('');
              setShowPassword(false);
            }}
          >
            {modal === 'auth/login' ? 'New here? Create an account' : 'Already have an account? Log in'}
          </button>
        )}
      </ModalDialog>
    </>
  );
}
