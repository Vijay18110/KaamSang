import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Filter,
  Globe,
  HardHat,
  Heart,
  HeartHandshake,
  LayoutGrid,
  MapPin,
  Milk,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Sprout,
  Truck,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react-native';
import { apiRequest, friendlyError } from '../api/client';
import { useApp } from '../context/AppContext';
import { QUICK_CATEGORIES, RADII, RADIUS_OPTIONS } from '../theme';
import { MAX_CONTENT_WIDTH, useResponsive } from '../utils/responsive';
import BrandHeader from '../components/BrandHeader';
import MarketplaceCard, { isItemUnavailable } from '../components/MarketplaceCard';
import AreaPickerModal from '../components/AreaPickerModal';
import DetailsModal from '../components/DetailsModal';
import ActionSheetModal from '../components/ActionSheetModal';

const WORK_TYPES = ['hourly', 'daily', 'project', 'part-time', 'full-time'];
const RATE_TYPES = ['hour', 'day', 'project', 'month'];

const CATEGORY_META = {
  All: { Icon: LayoutGrid, lightBg: '#eef2ff', darkBg: '#272947', tint: '#6258e8' },
  Construction: { Icon: HardHat, lightBg: '#fff7ed', darkBg: '#3a2614', tint: '#ea580c' },
  Dairy: { Icon: Milk, lightBg: '#e0f2fe', darkBg: '#122c3c', tint: '#0284c7' },
  Care: { Icon: HeartHandshake, lightBg: '#ffe4e6', darkBg: '#3c1821', tint: '#e11d48' },
  Teaching: { Icon: BookOpen, lightBg: '#ede9fe', darkBg: '#291e42', tint: '#7c3aed' },
  Retail: { Icon: ShoppingBag, lightBg: '#d1fae5', darkBg: '#133328', tint: '#059669' },
  Plumbing: { Icon: Wrench, lightBg: '#cffafe', darkBg: '#12323a', tint: '#0891b2' },
  Electrical: { Icon: Zap, lightBg: '#fef9c3', darkBg: '#383011', tint: '#ca8a04' },
  Agriculture: { Icon: Sprout, lightBg: '#ecfccb', darkBg: '#223611', tint: '#65a30d' },
  Delivery: { Icon: Truck, lightBg: '#e0e7ff', darkBg: '#1c2442', tint: '#4f46e5' },
};

function SkeletonCard({ styles }) {
  return (
    <View style={styles.skelCard}>
      <View style={styles.skelHead}>
        <View style={styles.skelAvatar} />
        <View style={{ flex: 1, gap: 6 }}>
          <View style={[styles.skelLine, { width: '48%' }]} />
          <View style={[styles.skelLine, { width: '32%', height: 10 }]} />
        </View>
        <View style={[styles.skelLine, { width: 70, height: 22, borderRadius: 99 }]} />
      </View>
      <View style={[styles.skelLine, { width: '82%', height: 16, marginTop: 14 }]} />
      <View style={[styles.skelLine, { width: '96%', height: 12, marginTop: 8 }]} />
      <View style={[styles.skelLine, { width: '65%', height: 12, marginTop: 6 }]} />
      <View style={[styles.skelLine, { width: '100%', height: 42, marginTop: 14, borderRadius: 12 }]} />
    </View>
  );
}

export default function ExploreScreen({ navigation }) {
  const { token, area, savedIds, toggleSaveListing, updateArea, showToast, openPublicProfile, theme } = useApp();
  const { width, horizontalPad } = useResponsive();
  const isWide = width >= 740;
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const [tab, setTab] = useState('work');
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [category, setCategory] = useState('');
  const [workType, setWorkType] = useState('');
  const [rateType, setRateType] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [areaModal, setAreaModal] = useState(false);
  const [detailItem, setDetailItem] = useState(null);
  const [actionModal, setActionModal] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [pendingAction, setPendingAction] = useState('');

  const fetchingRef = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => {
      if (query !== submitted) {
        setPage(1);
        setSubmitted(query);
      }
    }, 320);
    return () => clearTimeout(t);
  }, [query, submitted]);

  const activeFilterCount = useMemo(() => {
    let c = 0;
    if (category) c += 1;
    if (tab === 'work' && workType) c += 1;
    if (tab === 'people' && rateType) c += 1;
    if (tab === 'people' && availableOnly) c += 1;
    if (savedOnly) c += 1;
    if (minPrice.trim() || maxPrice.trim()) c += 1;
    return c;
  }, [availableOnly, category, maxPrice, minPrice, rateType, savedOnly, tab, workType]);

  function clearFilters() {
    setQuery('');
    setSubmitted('');
    setCategory('');
    setWorkType('');
    setRateType('');
    setMinPrice('');
    setMaxPrice('');
    setAvailableOnly(false);
    setSavedOnly(false);
  }

  const fetchPage = useCallback(
    async (pageNum = 1, isRefresh = false) => {
      if (fetchingRef.current === pageNum && !isRefresh) return;
      fetchingRef.current = pageNum;
      if (pageNum === 1 && !isRefresh) setLoading(true);
      if (pageNum > 1) setLoadingMore(true);

      try {
        const trimmedQ = submitted.trim();
        const isCodeSearch = /^KS[A-Z0-9]{4,12}$/i.test(trimmedQ);
        const params = new URLSearchParams();
        if (trimmedQ) params.set('q', isCodeSearch ? trimmedQ.toUpperCase() : trimmedQ);
        if (!isCodeSearch) {
          if (Number.isFinite(area?.lat) && Number.isFinite(area?.lng)) {
            params.set('lat', String(area.lat));
            params.set('lng', String(area.lng));
            params.set('radiusKm', String(area.radiusKm || 10));
          } else {
            if (area?.city) params.set('city', area.city);
            if (area?.locality) params.set('locality', area.locality);
          }
        }
        if (category) params.set('category', category);

        const cleanMin = minPrice.trim();
        const cleanMax = maxPrice.trim();
        const validMin = /^\d+(?:\.\d{1,2})?$/.test(cleanMin) ? cleanMin : '';
        const validMax = /^\d+(?:\.\d{1,2})?$/.test(cleanMax) ? cleanMax : '';

        if (tab === 'people') {
          if (availableOnly) params.set('availableNow', 'true');
          if (rateType) {
            params.set('rateType', rateType);
            if (validMin) params.set('minRate', validMin);
            if (validMax) params.set('maxRate', validMax);
          }
        } else {
          if (workType) params.set('workType', workType);
          if (validMin) params.set('minBudget', validMin);
          if (validMax) params.set('maxBudget', validMax);
        }

        params.set('page', String(pageNum));
        params.set('limit', '20');

        const endpoint = tab === 'people' ? '/listings' : '/work-posts';
        const res = await apiRequest(`${endpoint}?${params.toString()}`);
        const incoming = res.data || [];
        setTotalCount(res.pagination?.total ?? incoming.length);
        setTotalPages(res.pagination?.totalPages ?? 1);

        if (pageNum === 1) {
          setItems(incoming);
        } else {
          setItems((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            return [...prev, ...incoming.filter((x) => !seen.has(x.id))];
          });
        }
      } catch (err) {
        showToast(friendlyError(err), 'error');
      } finally {
        fetchingRef.current = 0;
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [area, availableOnly, category, maxPrice, minPrice, rateType, showToast, submitted, tab, workType]
  );

  useEffect(() => {
    setPage(1);
    fetchPage(1);
  }, [tab, submitted, category, workType, rateType, minPrice, maxPrice, availableOnly, area, fetchPage]);

  const visibleItems = useMemo(() => {
    if (!savedOnly || tab !== 'people') return items;
    return items.filter((it) => savedIds.has(it.id));
  }, [items, savedIds, savedOnly, tab]);

  function onRefresh() {
    setRefreshing(true);
    setPage(1);
    fetchPage(1, true);
  }

  function onEndReached() {
    if (!loading && !loadingMore && page < totalPages) {
      const next = page + 1;
      setPage(next);
      fetchPage(next);
    }
  }

  function triggerAuthAction(kind, target = null) {
    if (['booking', 'booking-work', 'apply', 'contact'].includes(kind) && isItemUnavailable(target)) {
      showToast('This customer or kaam is currently unavailable.', 'error');
      return;
    }
    setSelectedItem(target);
    if (!token) {
      setPendingAction(kind);
      setActionModal('auth/login');
      return;
    }
    setActionModal(kind);
  }

  async function blockUser(item) {
    if (!token) {
      setActionModal('auth/login');
      return;
    }
    try {
      await apiRequest(`/blocks/${item.user_id}`, { method: 'POST', auth: true });
      showToast('Account blocked.');
      fetchPage(1, true);
    } catch (err) {
      showToast(friendlyError(err), 'error');
    }
  }

  function openMoreActions(item) {
    const unavailable = isItemUnavailable(item);
    const profileId = item.provider_code || item.hirer_code || item.user_id;
    const options = [];
    if (profileId) {
      options.push({
        text: 'View public profile',
        onPress: () =>
          openPublicProfile(profileId, {
            onBookItem: tab === 'people' ? (it) => triggerAuthAction('booking', it) : undefined,
            onApplyItem: tab === 'work' ? (it) => triggerAuthAction('apply', it) : undefined,
          }),
      });
    }
    if (tab === 'people') {
      options.push({
        text: unavailable ? 'Request contact (Unavailable)' : 'Request contact',
        onPress: () => !unavailable && triggerAuthAction('contact', item),
      });
    } else if (item.work_type !== 'full-time') {
      options.push({
        text: unavailable ? 'Request booking (Unavailable)' : 'Request booking',
        onPress: () => !unavailable && triggerAuthAction('booking-work', item),
      });
    }
    options.push({
      text: 'Report',
      onPress: () => triggerAuthAction('report', item),
    });
    options.push({
      text: 'Block account',
      style: 'destructive',
      onPress: () => blockUser(item),
    });
    options.push({ text: 'Cancel', style: 'cancel' });

    Alert.alert(item.provider_name || item.hirer_name || 'Actions', item.title, options);
  }

  const areaHeading = [area?.locality, area?.city].filter(Boolean).join(', ') || 'All India';

  const listHeader = (
    <View style={styles.topBlock}>
      {/* Web-Matching 2-Column Hero + Neighbourhood Pulse on Wide Screens, Clean Compact Stack on Phone */}
      <View style={[styles.heroGrid, isWide && styles.heroGridWide]}>
        <View style={[styles.pulseHeroCard, isWide && { flex: 1.75 }]}>
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="pulseHeroGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor={theme.heroStart} />
                <Stop offset="100%" stopColor={theme.heroEnd} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#pulseHeroGrad)" />
            <Circle cx="92%" cy="18%" r="72" fill="rgba(255,255,255,0.08)" />
            <Circle cx="86%" cy="85%" r="48" fill="rgba(255,255,255,0.06)" />
          </Svg>

          <View style={styles.heroPillRow}>
            <View style={styles.heroLiveDot} />
            <Text style={styles.heroKicker}>KAAM BHI, KAAMGAR BHI · WORK & TALENT</Text>
          </View>
          <Text style={styles.heroTitle}>
            Find trusted kaam.{'\n'}
            <Text style={{ color: 'rgba(255,255,255,0.78)' }}>Connect faster.</Text>
          </Text>
          <Text style={styles.heroSub}>
            Ghar, shehar ya gaon — discover verified local kaam, browse skilled workers with live slots, and book directly.
          </Text>

          <View style={styles.heroBtnsRow}>
            <Pressable
              onPress={() => triggerAuthAction('post')}
              style={({ pressed }) => [styles.heroPrimaryBtn, pressed && { opacity: 0.9 }]}
            >
              <Plus size={14} color="#15283b" />
              <Text style={styles.heroPrimaryText}>Post a kaam</Text>
              <ArrowRight size={13} color="#15283b" />
            </Pressable>

            <Pressable
              onPress={() => triggerAuthAction('listing')}
              style={({ pressed }) => [styles.heroGhostBtn, pressed && { opacity: 0.85 }]}
            >
              <Sparkles size={13} color="#ffffff" />
              <Text style={styles.heroGhostText}>Add your skill</Text>
            </Pressable>
          </View>
        </View>

        <Pressable onPress={() => setAreaModal(true)} style={[styles.focusCard, isWide && { flex: 1 }]}>
          <View style={styles.focusTop}>
            <View style={styles.focusIconBox}>
              <MapPin size={15} color={theme.brand} />
            </View>
            <Text style={styles.focusLabel}>NEIGHBOURHOOD PULSE</Text>
          </View>
          <Text style={styles.focusTitle}>{areaHeading}</Text>
          <Text style={styles.focusSub}>
            Showing verified {tab === 'work' ? 'kaam posts' : 'skilled profiles'} within {area?.radiusKm || 10} km.
          </Text>
          <View style={styles.focusStats}>
            <View style={styles.focusStatRow}>
              <View style={[styles.focusDot, { backgroundColor: theme.brand }]} />
              <Text style={styles.focusStatLbl}>Active results</Text>
              <Text style={styles.focusStatVal}>{totalCount}</Text>
            </View>
            <View style={styles.focusStatRow}>
              <View style={[styles.focusDot, { backgroundColor: theme.accent }]} />
              <Text style={styles.focusStatLbl}>View mode</Text>
              <Text style={styles.focusStatVal}>{tab === 'work' ? 'Find kaam' : 'Find people'}</Text>
            </View>
          </View>
          <View style={styles.focusFooter}>
            <Text style={styles.focusLinkText}>Adjust pin or search radius</Text>
            <ArrowUpRight size={14} color={theme.brand} />
          </View>
        </Pressable>
      </View>

      {/* Web-Matching Unified Search Box */}
      <View style={styles.searchCard}>
        <View style={styles.searchCardTop}>
          <View style={styles.tabsWrap}>
            <Pressable
              onPress={() => {
                setTab('work');
                setSavedOnly(false);
              }}
              style={[styles.modeTab, tab === 'work' && styles.modeTabActive]}
            >
              <Briefcase size={14} color={tab === 'work' ? theme.brand : theme.muted} />
              <Text style={[styles.modeTabText, tab === 'work' && styles.modeTabTextActive]}>Find kaam</Text>
            </Pressable>
            <Pressable
              onPress={() => setTab('people')}
              style={[styles.modeTab, tab === 'people' && styles.modeTabActive]}
            >
              <Users size={14} color={tab === 'people' ? theme.brand : theme.muted} />
              <Text style={[styles.modeTabText, tab === 'people' && styles.modeTabTextActive]}>Find people</Text>
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.radiusRow}>
            <Text style={styles.radiusLabel}>Radius:</Text>
            {RADIUS_OPTIONS.map((km) => (
              <Pressable
                key={km}
                onPress={() => updateArea({ ...area, radiusKm: km })}
                style={[styles.radChip, area?.radiusKm === km && styles.radChipActive]}
              >
                <Text style={[styles.radChipText, area?.radiusKm === km && styles.radChipTextActive]}>
                  {km} km
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.searchRow}>
          <Search size={16} color={theme.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search kaam, name or KS code..."
            placeholderTextColor={theme.mutedLight}
            style={styles.searchInput}
          />
          {!!query && (
            <Pressable
              onPress={() => {
                setQuery('');
                setSubmitted('');
              }}
              style={styles.clearBtn}
            >
              <X size={14} color={theme.muted} />
            </Pressable>
          )}
          <Pressable
            onPress={() => {
              setPage(1);
              setSubmitted(query);
              fetchPage(1, true);
            }}
            style={styles.searchGoBtn}
          >
            <Text style={styles.searchGoText}>Search</Text>
            <ArrowRight size={13} color="#ffffff" />
          </Pressable>
        </View>

        <View style={styles.searchSubRow}>
          <View style={styles.subrowLeft}>
            <Pressable onPress={() => setShowFilters((s) => !s)} style={styles.filterToggleBtn}>
              <Filter size={12.5} color={theme.brand} />
              <Text style={styles.filterToggleText}>
                {showFilters ? 'Hide filters' : 'More filters'}
              </Text>
              {activeFilterCount > 0 && (
                <View style={styles.filterBadge}>
                  <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
                </View>
              )}
            </Pressable>

            {tab === 'people' && savedIds.size > 0 && (
              <Pressable
                onPress={() => setSavedOnly((v) => !v)}
                style={[styles.savedChip, savedOnly && styles.savedChipActive]}
              >
                <Heart
                  size={11.5}
                  color={savedOnly ? '#ffffff' : '#b91c1c'}
                  fill={savedOnly ? '#ffffff' : '#b91c1c'}
                />
                <Text style={[styles.savedChipText, savedOnly && { color: '#ffffff' }]}>
                  Saved ({savedIds.size})
                </Text>
              </Pressable>
            )}

            {(activeFilterCount > 0 || Boolean(submitted)) && (
              <Pressable onPress={clearFilters} style={styles.resetMiniBtn}>
                <RotateCcw size={11} color={theme.redText} />
                <Text style={styles.resetMiniText}>Reset all</Text>
              </Pressable>
            )}
          </View>
        </View>

        {showFilters && (
          <View style={styles.advancedBox}>
            {tab === 'people' && (
              <View style={styles.availFilterRow}>
                <Text style={styles.availFilterText}>Available right now only</Text>
                <Switch
                  value={availableOnly}
                  onValueChange={setAvailableOnly}
                  trackColor={{ true: theme.accent }}
                />
              </View>
            )}

            <Text style={styles.advLabel}>{tab === 'work' ? 'Work type' : 'Rate type'}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Pressable
                onPress={() => (tab === 'work' ? setWorkType('') : setRateType(''))}
                style={[
                  styles.advChip,
                  (tab === 'work' ? !workType : !rateType) && styles.advChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.advChipText,
                    (tab === 'work' ? !workType : !rateType) && styles.advChipTextActive,
                  ]}
                >
                  Any
                </Text>
              </Pressable>
              {(tab === 'work' ? WORK_TYPES : RATE_TYPES).map((t) => {
                const active = (tab === 'work' ? workType : rateType) === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() =>
                      tab === 'work'
                        ? setWorkType(active ? '' : t)
                        : setRateType(active ? '' : t)
                    }
                    style={[styles.advChip, active && styles.advChipActive]}
                  >
                    <Text style={[styles.advChipText, active && styles.advChipTextActive]}>{t}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.advLabel}>
              {tab === 'work'
                ? 'Budget range (₹)'
                : rateType
                ? `Rate range (₹ / ${rateType})`
                : 'Rate range (pick Rate type above)'}
            </Text>
            <View style={styles.priceRangeRow}>
              <TextInput
                value={minPrice}
                onChangeText={setMinPrice}
                keyboardType="numeric"
                editable={tab === 'work' || Boolean(rateType)}
                placeholder="Min ₹"
                placeholderTextColor={theme.mutedLight}
                style={[styles.priceInput, tab === 'people' && !rateType && styles.priceInputDisabled]}
              />
              <Text style={{ color: theme.muted, fontWeight: '700' }}>–</Text>
              <TextInput
                value={maxPrice}
                onChangeText={setMaxPrice}
                keyboardType="numeric"
                editable={tab === 'work' || Boolean(rateType)}
                placeholder="Max ₹"
                placeholderTextColor={theme.mutedLight}
                style={[styles.priceInput, tab === 'people' && !rateType && styles.priceInputDisabled]}
              />
            </View>
          </View>
        )}
      </View>

      {/* Multi-Hue Category Pills with Icons */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catRow}>
        <Text style={styles.catHeading}>EXPLORE</Text>
        {['All', ...QUICK_CATEGORIES].map((c) => {
          const val = c === 'All' ? '' : c;
          const active = category === val;
          const meta = CATEGORY_META[c] || CATEGORY_META.All;
          const CatIcon = meta.Icon;
          const badgeBg = theme.colorScheme === 'dark' ? meta.darkBg : meta.lightBg;
          return (
            <Pressable
              key={c}
              onPress={() => setCategory(active && val ? '' : val)}
              style={[styles.catChip, active && styles.catChipActive]}
            >
              <View style={[styles.catIconCircle, { backgroundColor: active ? 'rgba(255,255,255,0.22)' : badgeBg }]}>
                <CatIcon size={13} color={active ? '#ffffff' : meta.tint} />
              </View>
              <Text style={[styles.catText, active && styles.catTextActive]}>{c}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Web-Matching Results Header */}
      <View style={styles.resultsHeaderRow}>
        <View>
          <Text style={styles.resultsEyebrow}>EXPLORE KAAMSANG</Text>
          <Text style={styles.resultsTitle}>
            {tab === 'work' ? 'Kaam near you.' : 'Skilled people near you.'}
          </Text>
        </View>
        <Text style={styles.resultsCountTag}>
          {visibleItems.length} OF {totalCount} RESULTS
        </Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <BrandHeader
        onOpenArea={() => setAreaModal(true)}
        onOpenAuth={() => setActionModal('auth/login')}
        onOpenProfile={() => navigation.navigate('Profile')}
        onOpenActivity={() => navigation.navigate('Activity')}
      />

      <FlatList
        key={isWide ? 'grid2' : 'grid1'}
        numColumns={isWide ? 2 : 1}
        columnWrapperStyle={isWide ? { gap: 14 } : undefined}
        data={visibleItems}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        contentContainerStyle={[styles.listContent, { paddingHorizontal: horizontalPad }]}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.45}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.brand} />}
        renderItem={({ item }) => (
          <MarketplaceCard
            item={item}
            tab={tab}
            isSaved={savedIds.has(item.id)}
            style={isWide ? { flex: 1 } : undefined}
            onPrimaryAction={(it) => triggerAuthAction(tab === 'people' ? 'booking' : 'apply', it)}
            onDetails={(it) => setDetailItem(it)}
            onToggleSave={toggleSaveListing}
            onMoreActions={openMoreActions}
            onOpenProfile={(it) =>
              openPublicProfile(it.provider_code || it.hirer_code || it.user_id, {
                onBookItem: tab === 'people' ? (x) => triggerAuthAction('booking', x) : undefined,
                onApplyItem: tab === 'work' ? (x) => triggerAuthAction('apply', x) : undefined,
              })
            }
          />
        )}
        ListEmptyComponent={
          loading ? (
            <View style={{ paddingTop: 4 }}>
              <SkeletonCard styles={styles} />
              <SkeletonCard styles={styles} />
              <SkeletonCard styles={styles} />
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No matching results found</Text>
              <Text style={styles.emptyText}>
                Try resetting filters, expanding to all cities, or tapping Retry to reload listings.
              </Text>
              <View style={styles.emptyActions}>
                <Pressable onPress={() => fetchPage(1, true)} style={styles.emptyOutlineBtn}>
                  <RotateCcw size={13} color={theme.brand} />
                  <Text style={styles.emptyOutlineText}>Retry</Text>
                </Pressable>
                <Pressable
                  onPress={() => updateArea({ city: '', locality: '', lat: null, lng: null, radiusKm: 100 })}
                  style={styles.emptyPrimaryBtn}
                >
                  <Globe size={13} color="#ffffff" />
                  <Text style={styles.emptyPrimaryText}>Show all cities</Text>
                </Pressable>
              </View>
            </View>
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={{ paddingVertical: 18 }}>
              <ActivityIndicator size="small" color={theme.brand} />
            </View>
          ) : null
        }
      />

      <AreaPickerModal visible={areaModal} onClose={() => setAreaModal(false)} />

      <DetailsModal
        item={detailItem}
        tab={tab}
        visible={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        onPrimaryAction={(it) => triggerAuthAction(tab === 'people' ? 'booking' : 'apply', it)}
        onSecondaryAction={(it) => triggerAuthAction(tab === 'people' ? 'contact' : 'booking-work', it)}
      />

      <ActionSheetModal
        modal={actionModal}
        selectedItem={selectedItem}
        tab={tab}
        onClose={() => {
          setActionModal('');
          setPendingAction('');
        }}
        onSuccess={() => {
          if (pendingAction) {
            const next = pendingAction;
            setPendingAction('');
            setTimeout(() => setActionModal(next), 150);
          } else {
            fetchPage(1, true);
          }
        }}
      />
    </View>
  );
}

function makeStyles(t) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: t.cream,
    },
    listContent: {
      width: '100%',
      maxWidth: 1040,
      alignSelf: 'center',
      paddingBottom: 118,
    },
    topBlock: {
      paddingTop: 12,
      paddingBottom: 4,
      gap: 12,
    },
    heroGrid: {
      gap: 12,
    },
    heroGridWide: {
      flexDirection: 'row',
      alignItems: 'stretch',
    },
    pulseHeroCard: {
      borderRadius: 20,
      padding: 18,
      overflow: 'hidden',
      shadowColor: t.brand,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.22,
      shadowRadius: 18,
      elevation: 7,
    },
    heroPillRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    heroLiveDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
      backgroundColor: '#bbf7d0',
    },
    heroKicker: {
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 1.1,
      color: 'rgba(255,255,255,0.84)',
    },
    heroTitle: {
      fontSize: 23,
      fontWeight: '800',
      color: '#ffffff',
      lineHeight: 28,
      marginTop: 9,
      letterSpacing: -0.6,
    },
    heroSub: {
      fontSize: 12.5,
      lineHeight: 18,
      color: 'rgba(255,255,255,0.88)',
      marginTop: 6,
      marginBottom: 14,
    },
    heroBtnsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    heroPrimaryBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      backgroundColor: '#ffffff',
      borderRadius: 11,
      paddingVertical: 10.5,
      paddingHorizontal: 10,
    },
    heroPrimaryText: {
      color: '#15283b',
      fontSize: 12.5,
      fontWeight: '800',
    },
    heroGhostBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      backgroundColor: 'rgba(255,255,255,0.14)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.34)',
      borderRadius: 11,
      paddingVertical: 10.5,
      paddingHorizontal: 10,
    },
    heroGhostText: {
      color: '#ffffff',
      fontSize: 12.5,
      fontWeight: '800',
    },
    focusCard: {
      backgroundColor: t.surface,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: t.border,
      justifyContent: 'space-between',
      gap: 6,
    },
    focusTop: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    focusIconBox: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: t.surfaceTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    focusLabel: {
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 1,
      color: t.muted,
    },
    focusTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: t.ink,
      marginTop: 2,
    },
    focusSub: {
      fontSize: 12,
      color: t.muted,
    },
    focusStats: {
      marginTop: 4,
      gap: 4,
    },
    focusStatRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    focusDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
    },
    focusStatLbl: {
      fontSize: 12.5,
      color: t.inkSoft,
      fontWeight: '600',
      flex: 1,
    },
    focusStatVal: {
      fontSize: 13,
      fontWeight: '800',
      color: t.ink,
    },
    focusFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 6,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: t.border,
    },
    focusLinkText: {
      fontSize: 12,
      fontWeight: '700',
      color: t.brand,
    },
    searchCard: {
      backgroundColor: t.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.border,
      padding: 10,
      gap: 8,
      shadowColor: '#0f172a',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: t.colorScheme === 'dark' ? 0.22 : 0.04,
      shadowRadius: 10,
      elevation: 2,
    },
    searchCardTop: {
      gap: 8,
      paddingBottom: 8,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    tabsWrap: {
      flexDirection: 'row',
      gap: 6,
    },
    modeTab: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 10,
    },
    modeTabActive: {
      backgroundColor: t.surfaceTint,
    },
    modeTabText: {
      fontSize: 13,
      fontWeight: '700',
      color: t.muted,
    },
    modeTabTextActive: {
      color: t.brand,
      fontWeight: '800',
    },
    radiusRow: {
      flexGrow: 0,
    },
    radiusLabel: {
      alignSelf: 'center',
      fontSize: 11,
      fontWeight: '700',
      color: t.muted,
      marginRight: 5,
    },
    radChip: {
      paddingHorizontal: 8.5,
      paddingVertical: 4.5,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
      marginRight: 4,
    },
    radChipActive: {
      backgroundColor: t.brand,
      borderColor: t.brand,
    },
    radChipText: {
      fontSize: 11,
      fontWeight: '600',
      color: t.inkSoft,
    },
    radChipTextActive: {
      color: '#ffffff',
      fontWeight: '700',
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 4,
      paddingVertical: 2,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      color: t.ink,
      paddingVertical: 4,
    },
    clearBtn: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: t.surfaceTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    searchGoBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.brandDark,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    searchGoText: {
      color: '#ffffff',
      fontSize: 12.5,
      fontWeight: '800',
    },
    searchSubRow: {
      borderTopWidth: 1,
      borderTopColor: t.border,
      paddingTop: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    subrowLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    filterToggleBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      backgroundColor: t.surfaceTint,
    },
    filterToggleText: {
      fontSize: 12,
      fontWeight: '700',
      color: t.brand,
    },
    filterBadge: {
      minWidth: 17,
      height: 17,
      borderRadius: 8.5,
      backgroundColor: t.brand,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    filterBadgeText: {
      color: '#ffffff',
      fontSize: 10,
      fontWeight: '800',
    },
    savedChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      backgroundColor: t.redSurface,
      borderWidth: 1,
      borderColor: t.redBorder,
    },
    savedChipActive: {
      backgroundColor: '#b91c1c',
      borderColor: '#b91c1c',
    },
    savedChipText: {
      fontSize: 11.5,
      fontWeight: '800',
      color: '#b91c1c',
    },
    resetMiniBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      backgroundColor: t.redHalo,
    },
    resetMiniText: {
      fontSize: 11,
      fontWeight: '800',
      color: t.redText,
    },
    advancedBox: {
      borderTopWidth: 1,
      borderTopColor: t.border,
      paddingTop: 10,
      gap: 8,
    },
    availFilterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    availFilterText: {
      fontSize: 13,
      fontWeight: '700',
      color: t.ink,
    },
    advLabel: {
      fontSize: 11.5,
      fontWeight: '800',
      color: t.muted,
    },
    advChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      backgroundColor: t.surfaceTint,
      marginRight: 6,
    },
    advChipActive: {
      backgroundColor: t.brand,
    },
    advChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: t.inkSoft,
      textTransform: 'capitalize',
    },
    advChipTextActive: {
      color: '#ffffff',
    },
    priceRangeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    priceInput: {
      flex: 1,
      height: 40,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.borderStrong,
      backgroundColor: t.cream,
      paddingHorizontal: 11,
      fontSize: 13,
      color: t.ink,
    },
    priceInputDisabled: {
      opacity: 0.45,
    },
    catRow: {
      flexGrow: 0,
    },
    catHeading: {
      alignSelf: 'center',
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 1.2,
      color: t.mutedLight,
      marginRight: 8,
    },
    catChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingLeft: 5,
      paddingRight: 12,
      paddingVertical: 5,
      borderRadius: RADII.pill,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      marginRight: 7,
    },
    catChipActive: {
      backgroundColor: t.brand,
      borderColor: t.brand,
    },
    catIconCircle: {
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    catText: {
      fontSize: 12,
      fontWeight: '700',
      color: t.inkSoft,
    },
    catTextActive: {
      color: '#ffffff',
      fontWeight: '800',
    },
    resultsHeaderRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      paddingTop: 2,
    },
    resultsEyebrow: {
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 1.2,
      color: t.brand,
    },
    resultsTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: t.ink,
      letterSpacing: -0.5,
    },
    resultsCountTag: {
      fontSize: 10.5,
      fontWeight: '800',
      color: t.muted,
    },
    skelCard: {
      backgroundColor: t.surface,
      borderRadius: 18,
      padding: 16,
      marginBottom: 14,
    },
    skelHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    skelAvatar: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: t.surfaceTint,
    },
    skelLine: {
      height: 12,
      borderRadius: 6,
      backgroundColor: t.surfaceTint,
    },
    emptyCard: {
      backgroundColor: t.surface,
      borderRadius: 20,
      padding: 24,
      alignItems: 'center',
      marginTop: 10,
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: t.ink,
    },
    emptyText: {
      fontSize: 12.5,
      color: t.muted,
      textAlign: 'center',
      marginTop: 4,
      marginBottom: 14,
    },
    emptyActions: {
      flexDirection: 'row',
      gap: 8,
    },
    emptyOutlineBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 13,
      paddingVertical: 9,
      borderRadius: RADII.sm,
      backgroundColor: t.surfaceTint,
    },
    emptyOutlineText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: t.brand,
    },
    emptyPrimaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: RADII.sm,
      backgroundColor: t.brand,
    },
    emptyPrimaryText: {
      fontSize: 12.5,
      fontWeight: '800',
      color: '#ffffff',
    },
  });
}
