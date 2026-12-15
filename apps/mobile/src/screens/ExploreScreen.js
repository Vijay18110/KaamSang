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
import {
  Briefcase,
  Filter,
  Globe,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react-native';
import { apiRequest, friendlyError } from '../api/client';
import { useApp } from '../context/AppContext';
import { COLORS, QUICK_CATEGORIES, RADII, RADIUS_OPTIONS } from '../theme';
import { MAX_CONTENT_WIDTH, useResponsive } from '../utils/responsive';
import BrandHeader from '../components/BrandHeader';
import MarketplaceCard, { isItemUnavailable } from '../components/MarketplaceCard';
import AreaPickerModal from '../components/AreaPickerModal';
import DetailsModal from '../components/DetailsModal';
import ActionSheetModal from '../components/ActionSheetModal';

const WORK_TYPES = ['hourly', 'daily', 'project', 'part-time', 'full-time'];
const RATE_TYPES = ['hour', 'day', 'project', 'month'];

function SkeletonCard() {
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
      <View style={[styles.skelLine, { width: '100%', height: 48, marginTop: 14, borderRadius: 12 }]} />
    </View>
  );
}

export default function ExploreScreen({ navigation }) {
  const { token, area, savedIds, toggleSaveListing, updateArea, showToast } = useApp();
  const { isCompact, horizontalPad } = useResponsive();
  const [tab, setTab] = useState('work');
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [category, setCategory] = useState('');
  const [workType, setWorkType] = useState('');
  const [rateType, setRateType] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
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
    if (minPrice.trim() || maxPrice.trim()) c += 1;
    return c;
  }, [availableOnly, category, maxPrice, minPrice, rateType, tab, workType]);

  function clearFilters() {
    setQuery('');
    setSubmitted('');
    setCategory('');
    setWorkType('');
    setRateType('');
    setMinPrice('');
    setMaxPrice('');
    setAvailableOnly(false);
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
    const options = [];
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

  const listHeader = (
    <View style={styles.topBlock}>
      <Text style={styles.kicker}>● KAAM BHI, KAAMGAR BHI</Text>
      <Text style={[styles.heroTitle, isCompact && styles.heroTitleCompact]}>
        Find trusted work, <Text style={{ color: COLORS.accent }}>right near you.</Text>
      </Text>
      <Text style={styles.heroSub}>
        Connect directly with local skilled workers or verified opportunities.
      </Text>

      <View style={styles.quickCards}>
        <Pressable
          onPress={() => triggerAuthAction('post')}
          style={({ pressed }) => [styles.quickDark, isCompact && styles.quickCardCompact, pressed && { opacity: 0.9 }]}
        >
          <View style={styles.quickDarkIcon}>
            <Plus size={16} color={COLORS.white} />
          </View>
          <Text style={styles.quickDarkTitle}>Post kaam</Text>
          <Text style={styles.quickDarkSub}>Hire nearby talent fast</Text>
        </Pressable>

        <Pressable
          onPress={() => triggerAuthAction('listing')}
          style={({ pressed }) => [styles.quickLight, isCompact && styles.quickCardCompact, pressed && { opacity: 0.85 }]}
        >
          <View style={styles.quickLightIcon}>
            <Sparkles size={16} color={COLORS.greenText} />
          </View>
          <Text style={styles.quickLightTitle}>Add your skill</Text>
          <Text style={styles.quickLightSub}>Get booked in your area</Text>
        </Pressable>
      </View>

      <View style={styles.searchCard}>
        <View style={styles.tabSwitch}>
          <Pressable
            onPress={() => setTab('work')}
            style={[styles.tabPill, tab === 'work' && styles.tabPillActive]}
          >
            <Briefcase size={14} color={tab === 'work' ? COLORS.brand : COLORS.muted} />
            <Text style={[styles.tabPillText, tab === 'work' && styles.tabPillTextActive]}>
              Find kaam
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('people')}
            style={[styles.tabPill, tab === 'people' && styles.tabPillActive]}
          >
            <Users size={14} color={tab === 'people' ? COLORS.brand : COLORS.muted} />
            <Text style={[styles.tabPillText, tab === 'people' && styles.tabPillTextActive]}>
              Find people
            </Text>
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.radiusRow}>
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

        <View style={styles.searchRow}>
          <Search size={17} color={COLORS.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search kaam, skill, name, or KS code"
            placeholderTextColor={COLORS.mutedLight}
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
              <X size={15} color={COLORS.muted} />
            </Pressable>
          )}
        </View>

        <View style={styles.filterToggleRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable onPress={() => setShowFilters((s) => !s)} style={styles.filterToggleBtn}>
              <Filter size={13} color={COLORS.brand} />
              <Text style={styles.filterToggleText}>
                {showFilters ? 'Hide filters' : 'More filters'}
              </Text>
              {activeFilterCount > 0 && (
                <View style={styles.filterBadge}>
                  <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
                </View>
              )}
            </Pressable>

            {(activeFilterCount > 0 || Boolean(submitted)) && (
              <Pressable onPress={clearFilters} style={styles.resetMiniBtn}>
                <RotateCcw size={11} color={COLORS.redText} />
                <Text style={styles.resetMiniText}>Reset</Text>
              </Pressable>
            )}
          </View>
          <Text style={styles.resultsLabel}>
            {items.length} of {totalCount} results
          </Text>
        </View>

        {showFilters && (
          <View style={styles.advancedBox}>
            {tab === 'people' && (
              <View style={styles.availFilterRow}>
                <Text style={styles.availFilterText}>Available right now only</Text>
                <Switch
                  value={availableOnly}
                  onValueChange={setAvailableOnly}
                  trackColor={{ true: COLORS.accent }}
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
                : 'Rate range (select a Rate type above first)'}
            </Text>
            <View style={styles.priceRangeRow}>
              <TextInput
                value={minPrice}
                onChangeText={setMinPrice}
                keyboardType="numeric"
                editable={tab === 'work' || Boolean(rateType)}
                placeholder="Min ₹"
                placeholderTextColor={COLORS.mutedLight}
                style={[styles.priceInput, tab === 'people' && !rateType && styles.priceInputDisabled]}
              />
              <Text style={{ color: COLORS.muted, fontWeight: '700' }}>–</Text>
              <TextInput
                value={maxPrice}
                onChangeText={setMaxPrice}
                keyboardType="numeric"
                editable={tab === 'work' || Boolean(rateType)}
                placeholder="Max ₹"
                placeholderTextColor={COLORS.mutedLight}
                style={[styles.priceInput, tab === 'people' && !rateType && styles.priceInputDisabled]}
              />
            </View>
          </View>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catRow}>
        <Pressable
          onPress={() => setCategory('')}
          style={[styles.catChip, !category && styles.catChipActive]}
        >
          <Text style={[styles.catText, !category && styles.catTextActive]}>All</Text>
        </Pressable>
        {QUICK_CATEGORIES.map((c) => (
          <Pressable
            key={c}
            onPress={() => setCategory(category === c ? '' : c)}
            style={[styles.catChip, category === c && styles.catChipActive]}
          >
            <Text style={[styles.catText, category === c && styles.catTextActive]}>{c}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.container}>
      <BrandHeader
        onOpenArea={() => setAreaModal(true)}
        onOpenAuth={() => setActionModal('auth/login')}
        onOpenProfile={() => navigation.navigate('Profile')}
      />

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        contentContainerStyle={[
          styles.listContent,
          { paddingHorizontal: horizontalPad },
        ]}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.45}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.brand} />}
        renderItem={({ item, index }) => (
          <MarketplaceCard
            item={item}
            index={index}
            tab={tab}
            isSaved={savedIds.has(item.id)}
            onPrimaryAction={(it) => triggerAuthAction(tab === 'people' ? 'booking' : 'apply', it)}
            onDetails={(it) => setDetailItem(it)}
            onToggleSave={toggleSaveListing}
            onMoreActions={openMoreActions}
          />
        )}
        ListEmptyComponent={
          loading ? (
            <View style={{ paddingTop: 4 }}>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No matching results found</Text>
              <Text style={styles.emptyText}>
                Try resetting filters or expanding search to all cities.
              </Text>
              <View style={styles.emptyActions}>
                {(activeFilterCount > 0 || Boolean(submitted)) && (
                  <Pressable onPress={clearFilters} style={styles.emptyOutlineBtn}>
                    <RotateCcw size={13} color={COLORS.brand} />
                    <Text style={styles.emptyOutlineText}>Clear filters</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => updateArea({ city: '', locality: '', lat: null, lng: null, radiusKm: 100 })}
                  style={styles.emptyPrimaryBtn}
                >
                  <Globe size={13} color={COLORS.white} />
                  <Text style={styles.emptyPrimaryText}>Show all cities</Text>
                </Pressable>
              </View>
            </View>
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={{ paddingVertical: 18 }}>
              <ActivityIndicator size="small" color={COLORS.brand} />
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },
  listContent: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    paddingBottom: 118,
  },
  topBlock: {
    paddingTop: 12,
    paddingBottom: 6,
  },
  kicker: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.greenText,
    letterSpacing: 0.7,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.ink,
    letterSpacing: -0.6,
    lineHeight: 32,
    marginTop: 4,
  },
  heroTitleCompact: {
    fontSize: 22,
    lineHeight: 27,
  },
  heroSub: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 4,
    lineHeight: 18,
  },
  quickCards: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  quickCardCompact: {
    padding: 11,
  },
  quickDark: {
    flex: 1,
    backgroundColor: COLORS.brand,
    borderRadius: RADII.lg,
    padding: 13,
  },
  quickDarkIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickDarkTitle: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '800',
  },
  quickDarkSub: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 11.5,
    marginTop: 2,
  },
  quickLight: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
  },
  quickLightIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickLightTitle: {
    color: COLORS.ink,
    fontSize: 14.5,
    fontWeight: '800',
  },
  quickLightSub: {
    color: COLORS.muted,
    fontSize: 11.5,
    marginTop: 2,
  },
  searchCard: {
    marginTop: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 10,
  },
  tabSwitch: {
    flexDirection: 'row',
    gap: 8,
  },
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: RADII.md,
    backgroundColor: COLORS.cream,
  },
  tabPillActive: {
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  tabPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.muted,
  },
  tabPillTextActive: {
    color: COLORS.brand,
  },
  radiusRow: {
    flexDirection: 'row',
  },
  radChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.cream,
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
    marginRight: 7,
  },
  radChipActive: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.brand,
  },
  radChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  radChipTextActive: {
    color: COLORS.white,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: COLORS.ink,
    paddingVertical: 7,
  },
  clearBtn: {
    padding: 4,
  },
  filterToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filterToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  filterToggleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.brand,
  },
  filterBadge: {
    backgroundColor: COLORS.accent,
    borderRadius: 99,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  filterBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '800',
  },
  resetMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.redHalo,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  resetMiniText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.redText,
  },
  resultsLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.muted,
  },
  advancedBox: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    gap: 8,
  },
  availFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  availFilterText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  advLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.muted,
  },
  advChip: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.cream,
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
    marginRight: 6,
  },
  advChipActive: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.brand,
  },
  advChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
    textTransform: 'capitalize',
  },
  advChipTextActive: {
    color: COLORS.white,
  },
  priceRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  priceInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    color: COLORS.ink,
  },
  priceInputDisabled: {
    opacity: 0.45,
  },
  catRow: {
    marginTop: 12,
    marginBottom: 8,
  },
  catChip: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 7,
  },
  catChipActive: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.brand,
  },
  catText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  catTextActive: {
    color: COLORS.white,
  },
  skelCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    marginBottom: 12,
  },
  skelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  skelAvatar: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#e7efe2',
  },
  skelLine: {
    height: 12,
    borderRadius: 6,
    backgroundColor: '#e7efe2',
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.xl,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
    marginTop: 6,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.ink,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: 'center',
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  emptyOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  emptyOutlineText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.brand,
  },
  emptyPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.brand,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  emptyPrimaryText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.white,
  },
});
