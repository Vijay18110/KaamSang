import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import {
  Briefcase,
  ClipboardList,
  Edit3,
  MapPin,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react-native';
import { apiRequest, friendlyError } from '../api/client';
import { useApp } from '../context/AppContext';
import { QUICK_CATEGORIES, RADII } from '../theme';
import { MAX_CONTENT_WIDTH, useResponsive } from '../utils/responsive';
import BrandHeader from '../components/BrandHeader';
import AreaPickerModal from '../components/AreaPickerModal';
import ActionSheetModal from '../components/ActionSheetModal';
import GuestShowcaseCard from '../components/GuestShowcaseCard';

export default function PostsScreen({ navigation }) {
  const { token, showToast, theme: COLORS } = useApp();
  const { horizontalPad } = useResponsive();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const [listings, setListings] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [areaModal, setAreaModal] = useState(false);
  const [actionModal, setActionModal] = useState('');
  const [editItem, setEditItem] = useState(null);
  const [saving, setSaving] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ mode: 'onChange', reValidateMode: 'onChange' });

  const loadData = useCallback(async () => {
    if (!token) {
      setListings([]);
      setPosts([]);
      return;
    }
    setLoading(true);
    try {
      const [s, w] = await Promise.all([
        apiRequest('/me/listings', { auth: true }),
        apiRequest('/me/work-posts', { auth: true }),
      ]);
      setListings(s.data || []);
      setPosts(w.data || []);
    } catch (err) {
      showToast(friendlyError(err), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast, token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function startEdit(type, item) {
    setEditItem({ type, id: item.id });
    reset({
      title: item.title || '',
      category: item.category || '',
      city: item.city || '',
      state: item.state || 'Uttar Pradesh',
      country: item.country || 'India',
      pincode: item.pincode || '',
      address: item.address || item.locality || '',
      amount: String(type === 'listing' ? item.rate ?? '' : item.budget ?? ''),
      description: item.description || '',
    });
  }

  async function saveEdit(values) {
    if (!editItem) return;
    setSaving(true);
    try {
      const path =
        editItem.type === 'listing' ? `/listings/${editItem.id}` : `/work-posts/${editItem.id}`;
      const body = {
        title: values.title.trim(),
        category: values.category.trim(),
        city: values.city.trim(),
        state: values.state.trim(),
        country: values.country.trim(),
        pincode: values.pincode.trim(),
        address: values.address.trim(),
        locality: values.address.trim().slice(0, 100),
        description: values.description.trim(),
        ...(editItem.type === 'listing'
          ? { rate: Number(values.amount) }
          : { budget: Number(values.amount) }),
      };
      await apiRequest(path, { method: 'PATCH', auth: true, body });
      setEditItem(null);
      showToast('Post updated.');
      await loadData();
    } catch (err) {
      showToast(friendlyError(err), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(type, item, nextStatus) {
    try {
      const path = type === 'listing' ? `/listings/${item.id}` : `/work-posts/${item.id}`;
      await apiRequest(path, { method: 'PATCH', auth: true, body: { status: nextStatus } });
      showToast('Status updated.');
      await loadData();
    } catch (err) {
      showToast(friendlyError(err), 'error');
    }
  }

  const qNorm = searchQuery.trim().toLowerCase();
  const match = (...vals) => !qNorm || vals.some((v) => String(v || '').toLowerCase().includes(qNorm));
  const filteredListings = listings.filter((x) =>
    match(x.title, x.category, x.description, x.address, x.locality, x.city, x.pincode, x.status)
  );
  const filteredPosts = posts.filter((x) =>
    match(x.title, x.category, x.description, x.address, x.locality, x.city, x.pincode, x.status)
  );

  return (
    <View style={styles.container}>
      <BrandHeader
        onOpenArea={() => setAreaModal(true)}
        onOpenAuth={() => setActionModal('auth/login')}
        onOpenProfile={() => navigation.navigate('Profile')}
        onOpenActivity={() => navigation.navigate('Activity')}
      />

      {!token ? (
        <GuestShowcaseCard
          icon={ClipboardList}
          eyebrow="MY LISTINGS & WORK"
          title="Manage skills & kaam posts"
          subtitle="Publish your craft skills or post local work openings, pause listings anytime, and update rates in seconds."
          highlights={[
            'Post hourly, daily, project, or monthly work with pincode accuracy',
            'Add multiple skills with service areas and daily/project rates',
            'One-tap pause, resume, or edit from anywhere',
          ]}
          onSignIn={() => setActionModal('auth/login')}
          onRegister={() => setActionModal('auth/register')}
        />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingHorizontal: horizontalPad }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData();
              }}
            />
          }
        >
          <View style={styles.topRow}>
            <Text style={styles.pageTitle}>My posts</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable onPress={() => setActionModal('post')} style={styles.addBtn}>
                <Plus size={14} color={COLORS.white} />
                <Text style={styles.addBtnText}>Post kaam</Text>
              </Pressable>
              <Pressable onPress={() => setActionModal('listing')} style={styles.addOutlineBtn}>
                <Plus size={14} color={COLORS.brand} />
                <Text style={styles.addOutlineText}>Add skill</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.searchBar}>
            <Search size={16} color={COLORS.muted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search your posts by title, category, area, or pincode..."
              placeholderTextColor={COLORS.mutedLight}
              style={styles.searchInput}
            />
          </View>

          <View style={styles.tabRow}>
            {[
              ['all', `All (${filteredListings.length + filteredPosts.length})`],
              ['skills', `Skills (${filteredListings.length})`],
              ['jobs', `Kaam (${filteredPosts.length})`],
            ].map(([k, lbl]) => (
              <Pressable
                key={k}
                onPress={() => setTab(k)}
                style={[styles.tabPill, tab === k && styles.tabPillActive]}
              >
                <Text style={[styles.tabText, tab === k && styles.tabTextActive]}>{lbl}</Text>
              </Pressable>
            ))}
          </View>

          {loading && !listings.length && !posts.length ? (
            <ActivityIndicator size="large" color={COLORS.brand} style={{ marginTop: 30 }} />
          ) : (
            <>
              {(tab === 'all' || tab === 'skills') && (
                <View style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <Sparkles size={16} color={COLORS.brand} />
                    <Text style={styles.sectionTitle}>My skills</Text>
                  </View>
                  {filteredListings.length === 0 ? (
                    <Text style={styles.emptySmall}>No skill listings found.</Text>
                  ) : (
                    filteredListings.map((x) => (
                      <View key={x.id} style={styles.card}>
                        <View style={styles.cardHead}>
                          <Text style={styles.catBadge}>{x.category}</Text>
                          <View
                            style={[
                              styles.statusPill,
                              x.status === 'paused' ? styles.statusPillWarn : styles.statusPillOk,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusText,
                                { color: x.status === 'paused' ? COLORS.amberText : COLORS.greenText },
                              ]}
                            >
                              {x.status || 'active'}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.cardTitle}>{x.title}</Text>
                        <View style={styles.locRow}>
                          <MapPin size={12} color={COLORS.muted} />
                          <Text style={styles.locText}>
                            {[x.address || x.locality, x.city, x.pincode].filter(Boolean).join(', ')}
                          </Text>
                        </View>
                        <Text style={styles.priceText}>
                          ₹{x.rate} / {x.rate_type}
                        </Text>
                        <View style={styles.actionsRow}>
                          <Pressable onPress={() => startEdit('listing', x)} style={styles.actionBtn}>
                            <Edit3 size={13} color={COLORS.inkSoft} />
                            <Text style={styles.actionBtnText}>Edit</Text>
                          </Pressable>
                          <Pressable
                            onPress={() =>
                              toggleStatus('listing', x, x.status === 'paused' ? 'active' : 'paused')
                            }
                            style={styles.actionBtn}
                          >
                            {x.status === 'paused' ? (
                              <PlayCircle size={13} color={COLORS.greenText} />
                            ) : (
                              <PauseCircle size={13} color={COLORS.inkSoft} />
                            )}
                            <Text style={styles.actionBtnText}>
                              {x.status === 'paused' ? 'Resume' : 'Pause'}
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}

              {(tab === 'all' || tab === 'jobs') && (
                <View style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <Briefcase size={16} color={COLORS.brand} />
                    <Text style={styles.sectionTitle}>My kaam posts</Text>
                  </View>
                  {filteredPosts.length === 0 ? (
                    <Text style={styles.emptySmall}>No kaam posts found.</Text>
                  ) : (
                    filteredPosts.map((x) => (
                      <View key={x.id} style={styles.card}>
                        <View style={styles.cardHead}>
                          <Text style={styles.catBadge}>{x.category}</Text>
                          <View
                            style={[
                              styles.statusPill,
                              x.status === 'published' ? styles.statusPillOk : styles.statusPillWarn,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusText,
                                { color: x.status === 'published' ? COLORS.greenText : COLORS.amberText },
                              ]}
                            >
                              {x.status}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.cardTitle}>{x.title}</Text>
                        <View style={styles.locRow}>
                          <MapPin size={12} color={COLORS.muted} />
                          <Text style={styles.locText}>
                            {[x.address || x.locality, x.city, x.pincode].filter(Boolean).join(', ')}
                          </Text>
                        </View>
                        <Text style={styles.priceText}>
                          ₹{x.budget} / {x.work_type}
                        </Text>
                        {x.can_manage && (
                          <View style={styles.actionsRow}>
                            <Pressable onPress={() => startEdit('post', x)} style={styles.actionBtn}>
                              <Edit3 size={13} color={COLORS.inkSoft} />
                              <Text style={styles.actionBtnText}>Edit</Text>
                            </Pressable>
                            <Pressable
                              onPress={() =>
                                toggleStatus('post', x, x.status === 'published' ? 'closed' : 'published')
                              }
                              style={styles.actionBtn}
                            >
                              <Text style={styles.actionBtnText}>
                                {x.status === 'published' ? 'Close' : 'Reopen'}
                              </Text>
                            </Pressable>
                          </View>
                        )}
                      </View>
                    ))
                  )}
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}

      <Modal visible={Boolean(editItem)} animationType="slide" transparent onRequestClose={() => setEditItem(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>
                {editItem?.type === 'listing' ? 'Edit Skill Listing' : 'Edit Kaam Post'}
              </Text>
              <Pressable onPress={() => setEditItem(null)} style={styles.closeIconBtn}>
                <X size={18} color={COLORS.ink} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {[
                ['title', 'Title'],
                ['category', 'Category'],
                ['amount', 'Amount (₹)'],
                ['address', 'Address'],
                ['pincode', 'Pincode'],
                ['city', 'City'],
                ['state', 'State'],
                ['country', 'Country'],
                ['description', 'Description'],
              ].map(([name, label]) => (
                <View key={name} style={{ marginBottom: 10 }}>
                  <Text style={styles.fieldLabel}>{label}</Text>
                  <Controller
                    control={control}
                    name={name}
                    rules={{ required: `${label} is required` }}
                    render={({ field: { onChange, value } }) => (
                      <>
                        {name === 'category' && (
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                            {QUICK_CATEGORIES.map((c) => {
                              const active = String(value || '').toLowerCase() === c.toLowerCase();
                              return (
                                <Pressable
                                  key={c}
                                  onPress={() => onChange(c)}
                                  style={[styles.catEditChip, active && styles.catEditChipActive]}
                                >
                                  <Text style={[styles.catEditText, active && styles.catEditTextActive]}>
                                    {c}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </ScrollView>
                        )}
                        <TextInput
                          value={value}
                          onChangeText={onChange}
                          multiline={name === 'description'}
                          keyboardType={name === 'amount' || name === 'pincode' ? 'numeric' : 'default'}
                          style={[
                            styles.input,
                            name === 'description' && { minHeight: 78, textAlignVertical: 'top' },
                            errors[name] && styles.inputInvalid,
                          ]}
                        />
                      </>
                    )}
                  />
                  {!!errors[name] && <Text style={styles.errText}>{errors[name].message}</Text>}
                </View>
              ))}
              <Pressable onPress={handleSubmit(saveEdit)} disabled={saving} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>{saving ? 'Saving...' : 'Save changes'}</Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <AreaPickerModal visible={areaModal} onClose={() => setAreaModal(false)} />
      <ActionSheetModal modal={actionModal} onClose={() => setActionModal('')} onSuccess={loadData} />
    </View>
  );
}

function makeStyles(COLORS) {
  return StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.cream },
  scrollContent: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    paddingTop: 14,
    paddingBottom: 118,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  pageTitle: { fontSize: 23, fontWeight: '800', color: COLORS.ink },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.brand,
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  addBtnText: { color: COLORS.white, fontSize: 12, fontWeight: '700' },
  addOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  addOutlineText: { color: COLORS.brand, fontSize: 12, fontWeight: '700' },
  guestBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  guestTitle: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  guestSub: { fontSize: 13.5, color: COLORS.muted, textAlign: 'center', marginBottom: 6 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    paddingHorizontal: 12,
    marginBottom: 12,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: COLORS.colorScheme === 'dark' ? 0.2 : 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.ink, paddingVertical: 10 },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  tabPill: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  tabPillActive: { backgroundColor: COLORS.brand },
  tabText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSoft },
  tabTextActive: { color: COLORS.white },
  section: { marginBottom: 18 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  sectionTitle: { fontSize: 15.5, fontWeight: '800', color: COLORS.ink },
  emptySmall: { fontSize: 13, color: COLORS.muted },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 15,
    marginBottom: 12,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: COLORS.colorScheme === 'dark' ? 0.24 : 0.05,
    shadowRadius: 14,
    elevation: 3,
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  catBadge: {
    backgroundColor: COLORS.surfaceTint,
    color: COLORS.greenText,
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  statusPill: {
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusPillOk: { backgroundColor: COLORS.greenHalo },
  statusPillWarn: { backgroundColor: COLORS.amberBg },
  statusText: { fontSize: 11, fontWeight: '800', textTransform: 'capitalize' },
  cardTitle: { fontSize: 15.5, fontWeight: '800', color: COLORS.ink, marginTop: 8 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  locText: { fontSize: 12, color: COLORS.muted, flex: 1 },
  priceText: { fontSize: 15, fontWeight: '800', color: COLORS.ink, marginTop: 6 },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  actionBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSoft },
  primaryBtn: {
    backgroundColor: COLORS.brandDark,
    borderRadius: RADII.md,
    paddingHorizontal: 18,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 16,
  },
  primaryBtnText: { color: COLORS.white, fontSize: 13.5, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(14,34,24,0.48)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalSheet: {
    width: '100%',
    maxWidth: 620,
    backgroundColor: COLORS.cream,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    paddingTop: 10,
    maxHeight: '90%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 99,
    backgroundColor: COLORS.borderStrong,
    alignSelf: 'center',
    marginBottom: 10,
  },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catEditChip: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginRight: 6,
  },
  catEditChipActive: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  catEditText: { fontSize: 11.5, fontWeight: '700', color: COLORS.inkSoft },
  catEditTextActive: { color: COLORS.white },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.ink },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: COLORS.inkSoft, marginBottom: 4 },
  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 14,
    color: COLORS.ink,
  },
  inputInvalid: { borderColor: COLORS.redDot },
  errText: { color: COLORS.redText, fontSize: 11.5, marginTop: 3 },
  });
}
