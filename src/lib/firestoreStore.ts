import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {
  AccountStatus,
  AdPlacement,
  AuditLog,
  DnsRecord,
  DomainRegistration,
  KycProfile,
  Lang,
  LedgerEntry,
  MusicRelease,
  PayoutRequest,
  RightsReference,
  UserAccount,
  UserRole,
  VideoAsset,
  ViewEvent,
} from '../core/types';
import { db, handleFirestoreError, OperationType } from './firebase';

const FOUNDER_EMAIL = 'sagorhosse' + 'njoy.me@gmail.com';

function toIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

export async function syncSignedInUser(user: User, preferredLang: Lang): Promise<UserAccount> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  try {
    const snap = await getDoc(userRef);
    const isFounder = user.emailVerified && user.email === FOUNDER_EMAIL;
    const defaultRole: UserRole = isFounder ? 'ceo' : 'creator';

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName: (user.displayName || user.email?.split('@')[0] || 'Creator').slice(0, 100),
        role: defaultRole,
        accountStatus: 'active',
        preferredLang,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(privateRef, {
        uid: user.uid,
        email: (user.email || 'unknown@nexora.local').slice(0, 254),
        payoutChannel: 'unset',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return {
        uid: user.uid,
        displayName: (user.displayName || user.email?.split('@')[0] || 'Creator').slice(0, 100),
        role: defaultRole,
        accountStatus: 'active',
        preferredLang,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const data = snap.data();
    return {
      uid: String(data.uid),
      displayName: String(data.displayName),
      role: (data.role as UserRole) || defaultRole,
      accountStatus:
        data.accountStatus === 'banned'
          ? 'banned'
          : data.accountStatus === 'suspended'
            ? 'suspended'
            : 'active',
      preferredLang: data.preferredLang === 'bn' ? 'bn' : 'en',
      createdAt: toIso(data.createdAt),
      updatedAt: toIso(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

function mapVideoDoc(data: Record<string, unknown>): VideoAsset {
  return {
    id: String(data.id),
    creatorUid: String(data.creatorUid),
    creatorName: String(data.creatorName),
    title: String(data.title),
    titleBn: String(data.titleBn),
    description: String(data.description),
    descriptionBn: String(data.descriptionBn),
    category: data.category as VideoAsset['category'],
    thumbnailUrl: String(data.thumbnailUrl),
    streamUrl: String(data.streamUrl),
    durationSec: Number(data.durationSec),
    priceBdt: Number(data.priceBdt),
    status: data.status as VideoAsset['status'],
    validViews: Number(data.validViews || 0),
    flaggedViews: Number(data.flaggedViews || 0),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function fetchPublishedVideos(): Promise<VideoAsset[]> {
  try {
    // Avoid requiring a composite Firestore index by sorting client-side
    const q = query(collection(db, 'videos'), where('status', '==', 'published'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapVideoDoc(d.data() as Record<string, unknown>))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'videos');
  }
}

export async function fetchCreatorVideos(creatorUid: string): Promise<VideoAsset[]> {
  if (!creatorUid) return [];
  try {
    const q = query(collection(db, 'videos'), where('creatorUid', '==', creatorUid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapVideoDoc(d.data() as Record<string, unknown>))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'videos');
  }
}

export async function createVideoInFirestore(video: Omit<VideoAsset, 'createdAt' | 'updatedAt'>): Promise<void> {
  const path = `videos/${video.id}`;
  try {
    await setDoc(doc(db, 'videos', video.id), {
      ...video,
      thumbnailUrl: video.thumbnailUrl.slice(0, 1000),
      streamUrl: video.streamUrl.slice(0, 1000),
      validViews: 0,
      flaggedViews: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteVideoInFirestore(videoId: string): Promise<void> {
  const path = `videos/${videoId}`;
  try {
    await deleteDoc(doc(db, 'videos', videoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createViewEventInFirestore(event: Omit<ViewEvent, 'createdAt' | 'updatedAt'>): Promise<void> {
  const path = `viewEvents/${event.id}`;
  try {
    await setDoc(doc(db, 'viewEvents', event.id), {
      ...event,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createLedgerEntryInFirestore(entry: Omit<LedgerEntry, 'createdAt'>): Promise<void> {
  const path = `ledgerEntries/${entry.id}`;
  try {
    await setDoc(doc(db, 'ledgerEntries', entry.id), {
      ...entry,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createKycProfileInFirestore(kyc: Omit<KycProfile, 'createdAt' | 'updatedAt'>): Promise<void> {
  const path = `kycProfiles/${kyc.id}`;
  try {
    await setDoc(doc(db, 'kycProfiles', kyc.id), {
      ...kyc,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reviewKycProfileInFirestore(
  kycId: string,
  status: 'approved' | 'rejected',
  reviewerNote: string,
  reviewedBy: string,
): Promise<void> {
  const path = `kycProfiles/${kycId}`;
  try {
    await updateDoc(doc(db, 'kycProfiles', kycId), {
      status,
      reviewerNote: reviewerNote.slice(0, 300),
      reviewedBy: reviewedBy.slice(0, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createPayoutRequestInFirestore(payout: Omit<PayoutRequest, 'createdAt' | 'updatedAt'>): Promise<void> {
  const path = `payoutRequests/${payout.id}`;
  try {
    await setDoc(doc(db, 'payoutRequests', payout.id), {
      ...payout,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reviewPayoutRequestInFirestore(
  payoutId: string,
  status: 'approved_manual_batch' | 'settled' | 'rejected',
  reviewerNote: string,
  reviewedBy: string,
): Promise<void> {
  const path = `payoutRequests/${payoutId}`;
  try {
    await updateDoc(doc(db, 'payoutRequests', payoutId), {
      status,
      reviewerNote: reviewerNote.slice(0, 300),
      reviewedBy: reviewedBy.slice(0, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reviewViewEventInFirestore(
  eventId: string,
  fraudStatus: 'cleared' | 'confirmed_fraud',
  reviewedBy: string,
): Promise<void> {
  const path = `viewEvents/${eventId}`;
  try {
    await updateDoc(doc(db, 'viewEvents', eventId), {
      fraudStatus,
      reviewedBy: reviewedBy.slice(0, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createDomainInFirestore(domain: Omit<DomainRegistration, 'createdAt' | 'updatedAt'>): Promise<void> {
  const path = `domains/${domain.id}`;
  try {
    await setDoc(doc(db, 'domains', domain.id), {
      ...domain,
      expiresAt: Timestamp.fromDate(new Date(domain.expiresAt)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDomainInFirestore(
  domainId: string,
  patch: Partial<Pick<DomainRegistration, 'autoRenew' | 'eppLocked' | 'sslStatus' | 'years' | 'expiresAt'>>,
): Promise<void> {
  const path = `domains/${domainId}`;
  try {
    const payload: Record<string, unknown> = {
      ...patch,
      updatedAt: serverTimestamp(),
    };
    if (patch.expiresAt) {
      payload.expiresAt = Timestamp.fromDate(new Date(patch.expiresAt));
    }
    await updateDoc(doc(db, 'domains', domainId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createDnsRecordInFirestore(record: Omit<DnsRecord, 'createdAt' | 'updatedAt'>): Promise<void> {
  const path = `domains/${record.domainId}/dnsRecords/${record.id}`;
  try {
    await setDoc(doc(db, 'domains', record.domainId, 'dnsRecords', record.id), {
      ...record,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteDnsRecordInFirestore(domainId: string, recordId: string): Promise<void> {
  const path = `domains/${domainId}/dnsRecords/${recordId}`;
  try {
    await deleteDoc(doc(db, 'domains', domainId, 'dnsRecords', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function appendAuditLogInFirestore(log: Omit<AuditLog, 'createdAt'>): Promise<void> {
  const path = `auditLogs/${log.id}`;
  try {
    await setDoc(doc(db, 'auditLogs', log.id), {
      ...log,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserDomains(ownerUid: string, isAdminUser: boolean): Promise<DomainRegistration[]> {
  try {
    const q = isAdminUser
      ? query(collection(db, 'domains'), limit(40))
      : query(collection(db, 'domains'), where('ownerUid', '==', ownerUid), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id),
        ownerUid: String(data.ownerUid),
        domainName: String(data.domainName),
        tld: String(data.tld),
        registrarAdapter: data.registrarAdapter,
        registrationMode: data.registrationMode,
        years: Number(data.years),
        annualPriceBdt: Number(data.annualPriceBdt),
        autoRenew: Boolean(data.autoRenew),
        eppLocked: Boolean(data.eppLocked),
        sslStatus: data.sslStatus,
        btclDocType: data.btclDocType,
        expiresAt: toIso(data.expiresAt),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      } as DomainRegistration;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'domains');
  }
}

export async function fetchDomainDnsRecords(domainId: string): Promise<DnsRecord[]> {
  const path = `domains/${domainId}/dnsRecords`;
  try {
    const q = query(collection(db, 'domains', domainId, 'dnsRecords'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id),
        domainId: String(data.domainId),
        ownerUid: String(data.ownerUid),
        recordType: data.recordType,
        host: String(data.host),
        value: String(data.value),
        ttl: Number(data.ttl),
        priority: Number(data.priority),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      } as DnsRecord;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMusicReleaseInFirestore(
  release: Omit<MusicRelease, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `musicReleases/${release.id}`;
  try {
    await setDoc(doc(db, 'musicReleases', release.id), {
      ...release,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createRightsReferenceInFirestore(
  refItem: Omit<RightsReference, 'createdAt'>,
): Promise<void> {
  const path = `rightsReferences/${refItem.id}`;
  try {
    await setDoc(doc(db, 'rightsReferences', refItem.id), {
      ...refItem,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function upsertAdPlacementInFirestore(
  placement: Omit<AdPlacement, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `adPlacements/${placement.id}`;
  try {
    const existing = await getDoc(doc(db, 'adPlacements', placement.id));
    if (existing.exists()) {
      await updateDoc(doc(db, 'adPlacements', placement.id), {
        adFormat: placement.adFormat,
        gamTagConfigured: placement.gamTagConfigured,
        status: placement.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'adPlacements', placement.id), {
        ...placement,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserStatusInFirestore(
  uid: string,
  accountStatus: AccountStatus,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      accountStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
