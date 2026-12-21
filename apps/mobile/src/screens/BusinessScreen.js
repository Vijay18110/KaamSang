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
import { Building2, Copy, Edit3, Mail, Plus, Search, Users, X } from 'lucide-react-native';
import { apiRequest, friendlyError, searchMembers } from '../api/client';
import { useApp } from '../context/AppContext';
import { RADII } from '../theme';
import { MAX_CONTENT_WIDTH, useResponsive } from '../utils/responsive';
import BrandHeader from '../components/BrandHeader';
import AreaPickerModal from '../components/AreaPickerModal';
import ActionSheetModal from '../components/ActionSheetModal';
import GuestShowcaseCard from '../components/GuestShowcaseCard';

export default function BusinessScreen({ navigation }) {
  const { token, showToast, copyMemberCode, theme: COLORS } = useApp();
  const { horizontalPad } = useResponsive();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const [orgs, setOrgs] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [areaModal, setAreaModal] = useState(false);
  const [authModal, setAuthModal] = useState('');

  const [orgModal, setOrgModal] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [orgForm, setOrgForm] = useState({ name: '', businessType: '', city: '', description: '' });

  const [teamOrg, setTeamOrg] = useState(null);
  const [members, setMembers] = useState([]);
  const [inviteQuery, setInviteQuery] = useState('');
  const [inviteRole, setInviteRole] = useState('manager');
  const [memberHits, setMemberHits] = useState([]);

  const refresh = useCallback(async () => {
    if (!token) {
      setOrgs([]);
      setInvitations([]);
      return;
    }
    setLoading(true);
    try {
      const [o, inv] = await Promise.all([
        apiRequest('/organizations', { auth: true }),
        apiRequest('/organization-invitations', { auth: true }),
      ]);
      setOrgs(o.data || []);
      setInvitations(inv.data || []);
    } catch (err) {
      showToast(friendlyError(err), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast, token]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const q = inviteQuery.trim();
    if (!teamOrg || q.length < 2 || /^[0-9a-f-]{24,}$/i.test(q)) {
      setMemberHits([]);
      return;
    }
    let active = true;
    const t = setTimeout(async () => {
      try {
        const res = await searchMembers(q);
        if (active) setMemberHits(res);
      } catch {
        if (active) setMemberHits([]);
      }
    }, 220);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [inviteQuery, teamOrg]);

  async function saveOrg() {
    try {
      await apiRequest(editingId ? `/organizations/${editingId}` : '/organizations', {
        method: editingId ? 'PATCH' : 'POST',
        auth: true,
        body: orgForm,
      });
      setOrgModal(false);
      setEditingId('');
      showToast(editingId ? 'Business updated.' : 'Organization created.');
      await refresh();
    } catch (err) {
      showToast(friendlyError(err), 'error');
    }
  }

  async function openTeam(org) {
    try {
      const res = await apiRequest(`/organizations/${org.id}/members`, { auth: true });
      setTeamOrg(org);
      setMembers(res.data || []);
      setInviteQuery('');
      setMemberHits([]);
    } catch (err) {
      showToast(friendlyError(err), 'error');
    }
  }

  async function sendInvite() {
    if (!teamOrg || !inviteQuery.trim()) return;
    try {
      await apiRequest(`/organizations/${teamOrg.id}/invitations`, {
        method: 'POST',
        auth: true,
        body: { userId: inviteQuery.trim(), role: inviteRole },
      });
      setInviteQuery('');
      setMemberHits([]);
      showToast('Invitation sent.');
      await openTeam(teamOrg);
    } catch (err) {
      showToast(friendlyError(err), 'error');
    }
  }

  async function respondInvitation(id, status) {
    try {
      await apiRequest(`/organization-invitations/${id}/respond`, {
        method: 'POST',
        auth: true,
        body: { status },
      });
      showToast(`Invitation ${status}.`);
      await refresh();
    } catch (err) {
      showToast(friendlyError(err), 'error');
    }
  }

  return (
    <View style={styles.container}>
      <BrandHeader
        onOpenArea={() => setAreaModal(true)}
        onOpenAuth={() => setAuthModal('auth/login')}
        onOpenProfile={() => navigation.navigate('Profile')}
        onOpenActivity={() => navigation.navigate('Activity')}
      />

      {!token ? (
        <GuestShowcaseCard
          icon={Building2}
          eyebrow="TEAMS & ORGANIZATIONS"
          title="Business & Hiring Teams"
          subtitle="Create shop, dairy, contractor, or company profiles and collaborate with managers across local branches."
          highlights={[
            'Create verified business entities with local city tags',
            'Invite team managers instantly via Name or KS Member Code',
            'Publish kaam posts directly under your organization name',
          ]}
          onSignIn={() => setAuthModal('auth/login')}
          onRegister={() => setAuthModal('auth/register')}
        />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingHorizontal: horizontalPad }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                refresh();
              }}
            />
          }
        >
          <View style={styles.topRow}>
            <Text style={styles.pageTitle}>Business & teams</Text>
            <Pressable
              onPress={() => {
                setEditingId('');
                setOrgForm({ name: '', businessType: '', city: '', description: '' });
                setOrgModal(true);
              }}
              style={styles.addBtn}
            >
              <Plus size={14} color={COLORS.white} />
              <Text style={styles.addBtnText}>New org</Text>
            </Pressable>
          </View>

          {invitations.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionTitleRow}>
                <Mail size={16} color={COLORS.brand} />
                <Text style={styles.sectionTitle}>Pending team invitations</Text>
              </View>
              {invitations.map((inv) => (
                <View key={inv.id} style={styles.card}>
                  <Text style={styles.cardTitle}>{inv.organization_name || 'Organization invite'}</Text>
                  <Text style={styles.cardMeta}>Role: {inv.role}</Text>
                  <View style={styles.actionsRow}>
                    <Pressable
                      onPress={() => respondInvitation(inv.id, 'accepted')}
                      style={styles.smallPrimaryBtn}
                    >
                      <Text style={styles.smallPrimaryText}>Accept</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => respondInvitation(inv.id, 'declined')}
                      style={styles.smallBtn}
                    >
                      <Text style={styles.smallBtnText}>Decline</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          )}

          <View style={styles.section}>
            <View style={styles.sectionTitleRow}>
              <Building2 size={16} color={COLORS.brand} />
              <Text style={styles.sectionTitle}>Your organizations</Text>
            </View>
            {loading && !orgs.length ? (
              <ActivityIndicator size="large" color={COLORS.brand} />
            ) : orgs.length === 0 ? (
              <Text style={styles.emptySmall}>No organizations yet. Tap New org to create one.</Text>
            ) : (
              orgs.map((o) => (
                <View key={o.id} style={styles.card}>
                  <View style={styles.cardHead}>
                    <Text style={styles.catBadge}>{o.business_type}</Text>
                    <Text style={styles.roleBadge}>{o.role}</Text>
                  </View>
                  <Text style={styles.cardTitle}>{o.name}</Text>
                  <Text style={styles.cardMeta}>{o.city}</Text>
                  {!!o.description && <Text style={styles.cardDesc}>{o.description}</Text>}
                  {o.role === 'owner' && (
                    <View style={styles.actionsRow}>
                      <Pressable
                        onPress={() => {
                          setEditingId(o.id);
                          setOrgForm({
                            name: o.name,
                            businessType: o.business_type,
                            city: o.city,
                            description: o.description || '',
                          });
                          setOrgModal(true);
                        }}
                        style={styles.smallBtn}
                      >
                        <Edit3 size={13} color={COLORS.inkSoft} />
                        <Text style={styles.smallBtnText}>Edit</Text>
                      </Pressable>
                      <Pressable onPress={() => openTeam(o)} style={styles.smallPrimaryBtn}>
                        <Users size={13} color={COLORS.white} />
                        <Text style={styles.smallPrimaryText}>Team members</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}

      {/* Create / Edit Org Modal */}
      <Modal visible={orgModal} animationType="slide" transparent onRequestClose={() => setOrgModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>{editingId ? 'Edit organization' : 'Create organization'}</Text>
              <Pressable onPress={() => setOrgModal(false)} style={styles.closeIconBtn}>
                <X size={18} color={COLORS.ink} />
              </Pressable>
            </View>
            <TextInput
              value={orgForm.name}
              onChangeText={(v) => setOrgForm((p) => ({ ...p, name: v }))}
              placeholder="Business name (e.g. Awadh Dairy)"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.input}
            />
            <TextInput
              value={orgForm.businessType}
              onChangeText={(v) => setOrgForm((p) => ({ ...p, businessType: v }))}
              placeholder="Business type (e.g. Dairy, Construction)"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.input}
            />
            <TextInput
              value={orgForm.city}
              onChangeText={(v) => setOrgForm((p) => ({ ...p, city: v }))}
              placeholder="City (e.g. Lucknow)"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.input}
            />
            <TextInput
              value={orgForm.description}
              onChangeText={(v) => setOrgForm((p) => ({ ...p, description: v }))}
              placeholder="Description (optional)"
              placeholderTextColor={COLORS.mutedLight}
              multiline
              style={[styles.input, { minHeight: 72, textAlignVertical: 'top' }]}
            />
            <Pressable onPress={saveOrg} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>{editingId ? 'Update business' : 'Create business'}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Team Members & Invite Modal */}
      <Modal visible={Boolean(teamOrg)} animationType="slide" transparent onRequestClose={() => setTeamOrg(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Team · {teamOrg?.name}</Text>
              <Pressable onPress={() => setTeamOrg(null)} style={styles.closeIconBtn}>
                <X size={18} color={COLORS.ink} />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 410 }} keyboardShouldPersistTaps="handled">
              {members.length === 0 ? (
                <Text style={styles.emptySmall}>No team members yet.</Text>
              ) : (
                members.map((m) => (
                  <View key={m.id} style={styles.memberRow}>
                    <View style={{ flex: 1, minWidth: 160 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                        <Text style={styles.cardTitle}>{m.name}</Text>
                        {!!m.user_code && (
                          <Pressable onPress={() => copyMemberCode(m.user_code)} style={styles.suggestCodeBtn}>
                            <Text style={styles.suggestCode}>{m.user_code}</Text>
                            <Copy size={10} color={COLORS.greenText} />
                          </Pressable>
                        )}
                      </View>
                      <Text style={styles.cardMeta}>
                        {m.role} · {m.status}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      {m.status === 'active' && (
                        <Pressable
                          onPress={async () => {
                            await apiRequest(`/organizations/${teamOrg.id}/members/${m.user_id}`, {
                              method: 'PATCH',
                              auth: true,
                              body: { role: m.role === 'manager' ? 'viewer' : 'manager' },
                            });
                            openTeam(teamOrg);
                          }}
                          style={styles.smallBtn}
                        >
                          <Text style={styles.smallBtnText}>
                            Make {m.role === 'manager' ? 'viewer' : 'manager'}
                          </Text>
                        </Pressable>
                      )}
                      <Pressable
                        onPress={async () => {
                          await apiRequest(`/organizations/${teamOrg.id}/members/${m.user_id}`, {
                            method: 'DELETE',
                            auth: true,
                          });
                          openTeam(teamOrg);
                        }}
                        style={styles.smallBtn}
                      >
                        <Text style={[styles.smallBtnText, { color: COLORS.redText }]}>Remove</Text>
                      </Pressable>
                    </View>
                  </View>
                ))
              )}

              <Text style={styles.subHead}>Invite team member</Text>
              <View style={styles.searchBar}>
                <Search size={15} color={COLORS.muted} />
                <TextInput
                  value={inviteQuery}
                  onChangeText={setInviteQuery}
                  placeholder="Name or KS member code (e.g. KS9880668)"
                  placeholderTextColor={COLORS.mutedLight}
                  style={styles.searchInput}
                />
              </View>

              {memberHits.length > 0 && (
                <View style={styles.suggestBox}>
                  {memberHits.map((u) => (
                    <Pressable
                      key={u.id}
                      onPress={() => {
                        setInviteQuery(u.user_code || u.id);
                        setMemberHits([]);
                      }}
                      style={styles.suggestRow}
                    >
                      <Text style={styles.suggestName}>{u.name}</Text>
                      {!!u.user_code && <Text style={styles.suggestCode}>{u.user_code}</Text>}
                      {!!u.city && <Text style={styles.suggestCity}>{u.city}</Text>}
                    </Pressable>
                  ))}
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                {[
                  ['manager', 'Hiring manager'],
                  ['viewer', 'Read-only viewer'],
                ].map(([r, lbl]) => (
                  <Pressable
                    key={r}
                    onPress={() => setInviteRole(r)}
                    style={[styles.tabPill, inviteRole === r && styles.tabPillActive]}
                  >
                    <Text style={[styles.tabText, inviteRole === r && styles.tabTextActive]}>{lbl}</Text>
                  </Pressable>
                ))}
              </View>

              <Pressable onPress={sendInvite} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Send invitation</Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <AreaPickerModal visible={areaModal} onClose={() => setAreaModal(false)} />
      <ActionSheetModal modal={authModal} onClose={() => setAuthModal('')} onSuccess={refresh} />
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
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  pageTitle: { fontSize: 23, fontWeight: '800', color: COLORS.ink },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.brand,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  addBtnText: { color: COLORS.white, fontSize: 12.5, fontWeight: '700' },
  guestBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  guestTitle: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  guestSub: { fontSize: 13.5, color: COLORS.muted, textAlign: 'center', marginBottom: 6 },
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
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  catBadge: {
    backgroundColor: COLORS.surfaceTint,
    color: COLORS.greenText,
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  roleBadge: { fontSize: 11.5, fontWeight: '700', color: COLORS.muted, textTransform: 'capitalize' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.ink },
  cardMeta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  cardDesc: { fontSize: 12.5, color: COLORS.inkSoft, marginTop: 6 },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  smallBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSoft },
  smallPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.brand,
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  smallPrimaryText: { fontSize: 12, fontWeight: '700', color: COLORS.white },
  primaryBtn: {
    backgroundColor: COLORS.brandDark,
    borderRadius: RADII.md,
    paddingHorizontal: 18,
    paddingVertical: 13,
    alignItems: 'center',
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
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.ink, flex: 1 },
  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.ink,
    marginBottom: 10,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    padding: 10,
    marginBottom: 8,
  },
  suggestCodeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.accentSoft,
    borderRadius: RADII.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  subHead: { fontSize: 14, fontWeight: '800', color: COLORS.ink, marginTop: 12, marginBottom: 8 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.ink, paddingVertical: 9 },
  suggestBox: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.sm,
    marginBottom: 10,
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  suggestName: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  suggestCode: {
    backgroundColor: COLORS.accentSoft,
    color: COLORS.greenText,
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  suggestCity: { marginLeft: 'auto', fontSize: 11.5, color: COLORS.muted },
  tabPill: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  tabPillActive: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  tabText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSoft },
  tabTextActive: { color: COLORS.white },
  });
}
