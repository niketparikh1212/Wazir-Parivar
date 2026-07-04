import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  onSnapshot,
  Timestamp,
  serverTimestamp
} from 'firebase/firestore';
import { db, auth } from './firebase';
import { OperationType, FirestoreErrorInfo, UserProfile, Family, Chore, WazirEvent } from './types';
import { getSafeDate } from './utils';
import { supabase, isSupabaseConfigured } from './supabase';

// --- Supabase Mapping Helpers ---
export function mapEventFromSupabase(data: any): WazirEvent {
  let rsvpUids: string[] = [];
  try {
    if (Array.isArray(data.rsvpUids)) {
      rsvpUids = data.rsvpUids;
    } else if (Array.isArray(data.rsvp_uids)) {
      rsvpUids = data.rsvp_uids;
    } else if (typeof data.rsvpUids === 'string') {
      rsvpUids = JSON.parse(data.rsvpUids);
    } else if (typeof data.rsvp_uids === 'string') {
      rsvpUids = JSON.parse(data.rsvp_uids);
    }
  } catch (e) {
    console.error("Error parsing rsvpUids", e);
  }

  return {
    id: data.id,
    familyId: data.familyId || data.family_id,
    title: data.title,
    description: data.description || '',
    date: toTimestamp(data.date),
    time: data.time || '',
    venue: data.venue || '',
    category: data.category || 'general',
    rsvpUids,
    createdBy: data.createdBy || data.created_by || ''
  };
}

export function mapEventToSupabase(event: Partial<WazirEvent>) {
  const result: any = { ...event };
  if (event.date !== undefined) result.date = toISOString(event.date);
  
  const mapped: any = {};
  Object.keys(result).forEach(key => {
    const val = result[key];
    mapped[key] = val;
    const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
    if (snakeKey !== key) {
      mapped[snakeKey] = val;
    }
  });
  return mapped;
}
export function toTimestamp(date: any) {
  if (!date) return null;
  const d = new Date(date);
  if (isNaN(d.getTime())) return null;
  return {
    seconds: Math.floor(d.getTime() / 1000),
    nanoseconds: (d.getTime() % 1000) * 1000000,
    toDate: () => d,
    toString: () => d.toISOString()
  };
}

export function toISOString(date: any) {
  if (!date) return null;
  if (typeof date.toDate === 'function') return date.toDate().toISOString();
  if (date instanceof Date) return date.toISOString();
  if (date.seconds) return new Date(date.seconds * 1000).toISOString();
  const d = new Date(date);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function mapUserFromSupabase(data: any): UserProfile {
  return {
    uid: data.uid || data.id,
    email: data.email || '',
    displayName: data.displayName || data.display_name || 'Anonymous',
    familyId: data.familyId || data.family_id || undefined,
    role: data.role || 'contributor',
    photoURL: data.photoURL || data.photo_url || '',
    createdAt: toTimestamp(data.createdAt || data.created_at)
  };
}

export function mapUserToSupabase(user: UserProfile) {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName || 'Anonymous',
    familyId: user.familyId || null,
    role: user.role || 'contributor',
    photoURL: user.photoURL || '',
    createdAt: toISOString(user.createdAt)
  };
}

export function mapFamilyFromSupabase(data: any): Family {
  let organizerIds: string[] = [];
  try {
    if (Array.isArray(data.organizerIds)) {
      organizerIds = data.organizerIds;
    } else if (Array.isArray(data.organizer_ids)) {
      organizerIds = data.organizer_ids;
    } else if (typeof data.organizerIds === 'string') {
      organizerIds = JSON.parse(data.organizerIds);
    } else if (typeof data.organizer_ids === 'string') {
      organizerIds = JSON.parse(data.organizer_ids);
    }
  } catch (e) {
    console.error("Error parsing organizerIds", e);
  }

  return {
    id: data.id,
    name: data.name,
    inviteCode: data.inviteCode || data.invite_code || '',
    organizerIds,
    createdAt: toTimestamp(data.createdAt || data.created_at)
  };
}

export function mapFamilyToSupabase(family: Family) {
  return {
    id: family.id,
    name: family.name,
    inviteCode: family.inviteCode,
    organizerIds: family.organizerIds,
    createdAt: toISOString(family.createdAt)
  };
}

export function mapChoreFromSupabase(data: any): Chore {
  return {
    id: data.id,
    familyId: data.familyId || data.family_id,
    title: data.title,
    description: data.description || '',
    assignedTo: data.assignedTo || data.assigned_to || undefined,
    status: data.status || 'pending',
    dueDate: toTimestamp(data.dueDate || data.due_date),
    points: typeof data.points === 'number' ? data.points : parseInt(data.points) || 0,
    createdBy: data.createdBy || data.created_by || '',
    completedAt: toTimestamp(data.completedAt || data.completed_at),
    completedBy: data.completedBy || data.completed_by || undefined,
    isRecurring: data.isRecurring === undefined ? !!(data.is_recurring) : !!(data.isRecurring),
    recurrence: data.recurrence || 'none',
    recurrenceInterval: data.recurrenceInterval || data.recurrence_interval || 1,
    isProjected: !!(data.isProjected || data.is_projected),
    originalChoreId: data.originalChoreId || data.original_chore_id || undefined,
    color: data.color || undefined,
    endDate: toTimestamp(data.endDate || data.end_date)
  };
}

export function mapChoreToSupabase(chore: Partial<Chore>) {
  const result: any = { ...chore };
  if (chore.dueDate !== undefined) result.dueDate = toISOString(chore.dueDate);
  if (chore.completedAt !== undefined) result.completedAt = toISOString(chore.completedAt);
  if (chore.endDate !== undefined) result.endDate = toISOString(chore.endDate);
  
  const mapped: any = {};
  Object.keys(result).forEach(key => {
    const val = result[key];
    mapped[key] = val;
    const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
    if (snakeKey !== key) {
      mapped[snakeKey] = val;
    }
  });
  return mapped;
}

// --- Firestore Error Handler ---
function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function cleanObject(obj: any) {
  const newObj = { ...obj };
  Object.keys(newObj).forEach(key => {
    if (newObj[key] === undefined) {
      delete newObj[key];
    }
  });
  return newObj;
}

// --- Combined Services ---
export const userService = {
  async getProfile(uid: string): Promise<UserProfile | null> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase.from('users').select('*').eq('uid', uid).maybeSingle();
        if (error) throw error;
        return data ? mapUserFromSupabase(data) : null;
      } catch (error) {
        console.error("Supabase error getting profile:", error);
      }
    }

    const path = `users/${uid}`;
    try {
      const docRef = doc(db, 'users', uid);
      const docSnap = await getDoc(docRef);
      return docSnap.exists() ? (docSnap.data() as UserProfile) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
      return null;
    }
  },

  async createProfile(profile: UserProfile): Promise<void> {
    if (isSupabaseConfigured()) {
      try {
        const { error } = await supabase.from('users').upsert(mapUserToSupabase(profile));
        if (error) throw error;
        return;
      } catch (error) {
        console.error("Supabase error creating profile:", error);
      }
    }

    const path = `users/${profile.uid}`;
    try {
      await setDoc(doc(db, 'users', profile.uid), {
        ...profile,
        createdAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async updateProfile(uid: string, data: Partial<UserProfile>): Promise<void> {
    if (isSupabaseConfigured()) {
      try {
        const mapped = mapUserToSupabase({ ...data, uid } as any);
        delete mapped.uid;
        const { error } = await supabase.from('users').update(mapped).eq('uid', uid);
        if (error) throw error;
        return;
      } catch (error) {
        console.error("Supabase error updating profile:", error);
      }
    }

    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteUserData(uid: string, familyId?: string): Promise<void> {
    if (isSupabaseConfigured()) {
      try {
        if (familyId) {
          await supabase.from('chores').delete().eq('familyId', familyId);
          await supabase.from('families').delete().eq('id', familyId);
        }
        await supabase.from('users').delete().eq('uid', uid);
        return;
      } catch (error) {
        console.error("Supabase error deleting user data:", error);
      }
    }

    try {
      if (familyId) {
        const choresQuery = query(collection(db, 'chores'), where('familyId', '==', familyId));
        const choresSnap = await getDocs(choresQuery);
        const deletePromises = choresSnap.docs.map(d => deleteDoc(doc(db, 'chores', d.id)));
        await Promise.all(deletePromises);
        await deleteDoc(doc(db, 'families', familyId));
      }
      await deleteDoc(doc(db, 'users', uid));
    } catch (error) {
      console.error("Error deleting user data:", error);
    }
  }
};

export const familyService = {
  async createFamily(name: string, organizerId: string): Promise<string> {
    const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    
    if (isSupabaseConfigured()) {
      try {
        const id = Math.random().toString(36).substring(2, 15);
        const family: Family = {
          id,
          name,
          inviteCode,
          organizerIds: [organizerId],
          createdAt: new Date()
        };
        const { error } = await supabase.from('families').insert(mapFamilyToSupabase(family));
        if (error) throw error;
        await userService.updateProfile(organizerId, { familyId: id, role: 'organizer' });
        return id;
      } catch (error) {
        console.error("Supabase error creating family:", error);
      }
    }

    const familyRef = doc(collection(db, 'families'));
    const familyData: any = {
      id: familyRef.id,
      name,
      inviteCode,
      organizerIds: [organizerId],
      createdAt: serverTimestamp()
    };
    
    try {
      await setDoc(familyRef, familyData);
      await userService.updateProfile(organizerId, { familyId: familyRef.id, role: 'organizer' });
      return familyRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `families/${familyRef.id}`);
      return '';
    }
  },

  async joinFamily(inviteCode: string, userId: string): Promise<string | null> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase.from('families').select('*').eq('inviteCode', inviteCode).maybeSingle();
        if (error || !data) return null;
        const familyId = data.id;
        await userService.updateProfile(userId, { familyId, role: 'contributor' });
        return familyId;
      } catch (error) {
        console.error("Supabase error joining family:", error);
      }
    }

    try {
      const q = query(collection(db, 'families'), where('inviteCode', '==', inviteCode));
      const querySnapshot = await getDocs(q);
      
      if (querySnapshot.empty) return null;
      
      const familyDoc = querySnapshot.docs[0];
      const familyId = familyDoc.id;
      
      await userService.updateProfile(userId, { familyId, role: 'contributor' });
      return familyId;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'families');
      return null;
    }
  },

  async getFamily(familyId: string): Promise<Family | null> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase.from('families').select('*').eq('id', familyId).maybeSingle();
        if (error || !data) return null;
        return mapFamilyFromSupabase(data);
      } catch (error) {
        console.error("Supabase error getting family:", error);
      }
    }

    try {
      const docSnap = await getDoc(doc(db, 'families', familyId));
      return docSnap.exists() ? (docSnap.data() as Family) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `families/${familyId}`);
      return null;
    }
  },

  async updateFamily(familyId: string, data: Partial<Family>): Promise<void> {
    if (isSupabaseConfigured()) {
      try {
        const mapped = mapFamilyToSupabase({ ...data, id: familyId } as any);
        delete mapped.id;
        const { error } = await supabase.from('families').update(mapped).eq('id', familyId);
        if (error) throw error;
        return;
      } catch (error) {
        console.error("Supabase error updating family:", error);
      }
    }

    try {
      await updateDoc(doc(db, 'families', familyId), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `families/${familyId}`);
    }
  },

  async removeMember(userId: string): Promise<void> {
    if (isSupabaseConfigured()) {
      try {
        await userService.updateProfile(userId, { familyId: undefined, role: 'contributor' });
        return;
      } catch (error) {
        console.error("Supabase error removing member:", error);
      }
    }

    try {
      await updateDoc(doc(db, 'users', userId), {
        familyId: null,
        role: 'contributor'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  },

  async updateMember(userId: string, data: Partial<UserProfile>): Promise<void> {
    await userService.updateProfile(userId, data);
  },

  subscribeToMembers(familyId: string, callback: (members: UserProfile[]) => void) {
    if (isSupabaseConfigured()) {
      const fetchMembers = async () => {
        try {
          const { data, error } = await supabase
            .from('users')
            .select('*')
            .eq('familyId', familyId);
          if (error) {
            // Also try snake_case if camelCase fails
            const { data: dataSnake, error: errorSnake } = await supabase
              .from('users')
              .select('*')
              .eq('family_id', familyId);
            if (errorSnake) throw errorSnake;
            callback((dataSnake || []).map(mapUserFromSupabase));
          } else {
            callback((data || []).map(mapUserFromSupabase));
          }
        } catch (err) {
          console.error("Error fetching members from Supabase:", err);
        }
      };
      fetchMembers();

      const channel = supabase
        .channel(`public:users:${familyId}`)
        .on('postgres_changes', { 
          event: '*', 
          schema: 'public', 
          table: 'users'
        }, (payload) => {
          const record = (payload.new || payload.old) as any;
          if (record && (record.familyId === familyId || record.family_id === familyId)) {
            fetchMembers();
          }
        })
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }

    // Fallback to Firestore
    const q = query(collection(db, 'users'), where('familyId', '==', familyId));
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map(d => d.data() as UserProfile));
    }, (error) => {
      console.error("Firestore error subscribing to members:", error);
    });
  }
};

export const choreService = {
  subscribeToChores(familyId: string, callback: (chores: Chore[]) => void) {
    if (isSupabaseConfigured()) {
      const fetchChores = async () => {
        try {
          const { data, error } = await supabase
            .from('chores')
            .select('*')
            .eq('familyId', familyId);
          if (error) {
            // Also try snake_case if camelCase fails
            const { data: dataSnake, error: errorSnake } = await supabase
              .from('chores')
              .select('*')
              .eq('family_id', familyId);
            if (errorSnake) throw errorSnake;
            callback((dataSnake || []).map(mapChoreFromSupabase));
          } else {
            callback((data || []).map(mapChoreFromSupabase));
          }
        } catch (err) {
          console.error("Error fetching chores from Supabase:", err);
        }
      };
      fetchChores();

      const channel = supabase
        .channel(`public:chores:${familyId}`)
        .on('postgres_changes', { 
          event: '*', 
          schema: 'public', 
          table: 'chores'
        }, (payload) => {
          const record = (payload.new || payload.old) as any;
          if (record && (record.familyId === familyId || record.family_id === familyId)) {
            fetchChores();
          }
        })
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }

    // Fallback to Firestore
    const q = query(collection(db, 'chores'), where('familyId', '==', familyId));
    return onSnapshot(q, (snapshot) => {
      const chores = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Chore));
      callback(chores);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'chores');
    });
  },

  async addChore(chore: Omit<Chore, 'id'>): Promise<void> {
    if (isSupabaseConfigured()) {
      try {
        const id = Math.random().toString(36).substring(2, 15);
        const { error } = await supabase.from('chores').insert(mapChoreToSupabase({ ...chore, id }));
        if (error) throw error;
        return;
      } catch (error) {
        console.error("Supabase error adding chore:", error);
      }
    }

    try {
      const choreRef = doc(collection(db, 'chores'));
      await setDoc(choreRef, cleanObject({ ...chore, id: choreRef.id }));
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'chores');
    }
  },

  async toggleChoreStatus(choreId: string, status: 'pending' | 'done', userId: string): Promise<void> {
    const isProjected = choreId.includes('-projected-');
    const actualChoreId = isProjected ? choreId.split('-projected-')[0] : choreId;

    if (isSupabaseConfigured()) {
      try {
        const { data: choreData, error: fetchErr } = await supabase.from('chores').select('*').eq('id', actualChoreId).maybeSingle();
        if (fetchErr || !choreData) return;
        const chore = mapChoreFromSupabase(choreData);
        
        if (chore.isRecurring && status === 'done') {
          let completedDate = chore.dueDate ? getSafeDate(chore.dueDate) : new Date();
          if (isProjected) {
            const timestamp = parseInt(choreId.split('-projected-')[1]);
            completedDate = new Date(timestamp);
          }

          // 1. Create a new chore for the completed instance
          const completedId = Math.random().toString(36).substring(2, 15);
          const { id: _, ...dataToCopy } = chore;
          const rootChoreId = chore.originalChoreId || chore.id;

          const completedChore = {
            ...dataToCopy,
            id: completedId,
            originalChoreId: rootChoreId,
            status: 'done' as const,
            completedAt: new Date(),
            completedBy: userId,
            assignedTo: chore.assignedTo || userId,
            dueDate: completedDate,
            isRecurring: false,
            recurrence: 'none' as const,
            color: chore.color || null
          };
          await supabase.from('chores').insert(mapChoreToSupabase(completedChore));

          // 2. Advance original chore's dueDate
          if (!isProjected && chore.isRecurring) {
            let nextDate = new Date(completedDate);
            const interval = chore.recurrenceInterval || 1;
            if (chore.recurrence === 'daily') nextDate.setDate(nextDate.getDate() + interval);
            else if (chore.recurrence === 'weekly') nextDate.setDate(nextDate.getDate() + (7 * interval));
            else if (chore.recurrence === 'monthly') nextDate.setMonth(nextDate.getMonth() + interval);

            await supabase.from('chores').update(mapChoreToSupabase({ dueDate: nextDate })).eq('id', actualChoreId);
          }
        } else {
          const updateData: any = {
            status,
            completedAt: status === 'done' ? new Date() : null,
            completedBy: status === 'done' ? userId : null
          };
          
          if (status === 'done' && !chore.assignedTo) {
            updateData.assignedTo = userId;
          }
          await supabase.from('chores').update(mapChoreToSupabase(updateData)).eq('id', actualChoreId);
        }
        return;
      } catch (error) {
        console.error("Supabase error toggling chore status:", error);
      }
    }

    try {
      const choreRef = doc(db, 'chores', actualChoreId);
      const choreSnap = await getDoc(choreRef);
      if (!choreSnap.exists()) return;
      
      const choreData = choreSnap.data() as Chore;
      const chore = { ...choreData, id: choreSnap.id };
      
      if (chore.isRecurring && status === 'done') {
        let completedDate = chore.dueDate ? getSafeDate(chore.dueDate) : new Date();
        if (isProjected) {
          const timestamp = parseInt(choreId.split('-projected-')[1]);
          completedDate = new Date(timestamp);
        }

        const completedChoreRef = doc(collection(db, 'chores'));
        const { id: _, ...dataToCopy } = chore;
        const rootChoreId = chore.originalChoreId || chore.id;

        await setDoc(completedChoreRef, cleanObject({
          ...dataToCopy,
          id: completedChoreRef.id,
          originalChoreId: rootChoreId,
          status: 'done',
          completedAt: serverTimestamp(),
          completedBy: userId,
          assignedTo: chore.assignedTo || userId,
          dueDate: Timestamp.fromDate(completedDate),
          isRecurring: false,
          recurrence: 'none',
          color: chore.color || null
        }));

        if (!isProjected && chore.isRecurring) {
          let nextDate = new Date(completedDate);
          const interval = chore.recurrenceInterval || 1;
          if (chore.recurrence === 'daily') nextDate.setDate(nextDate.getDate() + interval);
          else if (chore.recurrence === 'weekly') nextDate.setDate(nextDate.getDate() + (7 * interval));
          else if (chore.recurrence === 'monthly') nextDate.setMonth(nextDate.getMonth() + interval);

          await updateDoc(choreRef, {
            dueDate: Timestamp.fromDate(nextDate)
          });
        }
      } else {
        const updateData: any = {
          status,
          completedAt: status === 'done' ? serverTimestamp() : null,
          completedBy: status === 'done' ? userId : null
        };
        
        if (status === 'done' && !chore.assignedTo) {
          updateData.assignedTo = userId;
        }
        
        await updateDoc(choreRef, updateData);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `chores/${actualChoreId}`);
    }
  },

  async claimChore(choreId: string, userId: string): Promise<void> {
    const actualChoreId = choreId.includes('-projected-') ? choreId.split('-projected-')[0] : choreId;

    if (isSupabaseConfigured()) {
      try {
        await supabase.from('chores').update(mapChoreToSupabase({ assignedTo: userId })).eq('id', actualChoreId);
        return;
      } catch (error) {
        console.error("Supabase error claiming chore:", error);
      }
    }

    try {
      await updateDoc(doc(db, 'chores', actualChoreId), { assignedTo: userId });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `chores/${actualChoreId}`);
    }
  },

  async updateChore(choreId: string, data: Partial<Chore>, mode: 'single' | 'series' = 'series'): Promise<void> {
    const isProjected = choreId.includes('-projected-');
    const actualChoreId = isProjected ? choreId.split('-projected-')[0] : choreId;

    if (isSupabaseConfigured()) {
      try {
        if (mode === 'single') {
          const { data: choreData, error } = await supabase.from('chores').select('*').eq('id', actualChoreId).maybeSingle();
          if (error || !choreData) return;
          const originalChore = mapChoreFromSupabase(choreData);

          let occurrenceDate = originalChore.dueDate ? getSafeDate(originalChore.dueDate) : new Date();
          if (isProjected) {
            occurrenceDate = new Date(parseInt(choreId.split('-projected-')[1]));
          }

          const newChoreId = Math.random().toString(36).substring(2, 15);
          const newChoreData = {
            ...originalChore,
            ...data,
            id: newChoreId,
            originalChoreId: actualChoreId,
            isRecurring: false,
            recurrence: 'none' as const,
            dueDate: occurrenceDate,
            status: 'pending' as const
          };
          await supabase.from('chores').insert(mapChoreToSupabase(newChoreData));

          if (!isProjected) {
            let nextDate = new Date(occurrenceDate);
            const interval = originalChore.recurrenceInterval || 1;
            if (originalChore.recurrence === 'daily') nextDate.setDate(nextDate.getDate() + interval);
            else if (originalChore.recurrence === 'weekly') nextDate.setDate(nextDate.getDate() + (7 * interval));
            else if (originalChore.recurrence === 'monthly') nextDate.setMonth(nextDate.getMonth() + interval);

            await supabase.from('chores').update(mapChoreToSupabase({ dueDate: nextDate })).eq('id', actualChoreId);
          }
        } else {
          await supabase.from('chores').update(mapChoreToSupabase(data)).eq('id', actualChoreId);
        }
        return;
      } catch (error) {
        console.error("Supabase error updating chore:", error);
      }
    }

    try {
      const choreRef = doc(db, 'chores', actualChoreId);

      if (mode === 'single') {
        const choreSnap = await getDoc(choreRef);
        if (!choreSnap.exists()) return;
        const originalChore = choreSnap.data() as Chore;

        let occurrenceDate = originalChore.dueDate ? getSafeDate(originalChore.dueDate) : new Date();
        if (isProjected) {
          occurrenceDate = new Date(parseInt(choreId.split('-projected-')[1]));
        }

        const newChoreRef = doc(collection(db, 'chores'));
        const newChoreData = {
          ...originalChore,
          ...data,
          id: newChoreRef.id,
          originalChoreId: actualChoreId,
          isRecurring: false,
          recurrence: 'none',
          dueDate: Timestamp.fromDate(occurrenceDate),
          status: 'pending'
        };
        await setDoc(newChoreRef, cleanObject(newChoreData));

        if (!isProjected) {
          let nextDate = new Date(occurrenceDate);
          const interval = originalChore.recurrenceInterval || 1;
          if (originalChore.recurrence === 'daily') nextDate.setDate(nextDate.getDate() + interval);
          else if (originalChore.recurrence === 'weekly') nextDate.setDate(nextDate.getDate() + (7 * interval));
          else if (originalChore.recurrence === 'monthly') nextDate.setMonth(nextDate.getMonth() + interval);

          await updateDoc(choreRef, {
            dueDate: Timestamp.fromDate(nextDate)
          });
        }
      } else {
        await updateDoc(choreRef, cleanObject(data));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `chores/${actualChoreId}`);
    }
  },

  async deleteChore(choreId: string): Promise<void> {
    const actualChoreId = choreId.includes('-projected-') ? choreId.split('-projected-')[0] : choreId;

    if (isSupabaseConfigured()) {
      try {
        await supabase.from('chores').delete().eq('id', actualChoreId);
        return;
      } catch (error) {
        console.error("Supabase error deleting chore:", error);
      }
    }

    try {
      await deleteDoc(doc(db, 'chores', actualChoreId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `chores/${actualChoreId}`);
    }
  }
};

export const eventService = {
  subscribeToEvents(familyId: string, callback: (events: WazirEvent[]) => void) {
    if (isSupabaseConfigured()) {
      const fetchEvents = async () => {
        try {
          const { data, error } = await supabase
            .from('events')
            .select('*')
            .eq('familyId', familyId);
          if (error) {
            const { data: dataSnake, error: errorSnake } = await supabase
              .from('events')
              .select('*')
              .eq('family_id', familyId);
            if (errorSnake) throw errorSnake;
            callback((dataSnake || []).map(mapEventFromSupabase));
          } else {
            callback((data || []).map(mapEventFromSupabase));
          }
        } catch (err) {
          console.error("Error fetching events from Supabase:", err);
        }
      };
      fetchEvents();

      const channel = supabase
        .channel(`public:events:${familyId}`)
        .on('postgres_changes', { 
          event: '*', 
          schema: 'public', 
          table: 'events'
        }, (payload) => {
          const record = (payload.new || payload.old) as any;
          if (record && (record.familyId === familyId || record.family_id === familyId)) {
            fetchEvents();
          }
        })
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }

    // Fallback to Firestore
    const q = query(collection(db, 'events'), where('familyId', '==', familyId));
    return onSnapshot(q, (snapshot) => {
      const events = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as WazirEvent));
      callback(events);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'events');
    });
  },

  async addEvent(event: Omit<WazirEvent, 'id'>): Promise<void> {
    const id = Math.random().toString(36).substring(2, 15);
    
    if (isSupabaseConfigured()) {
      try {
        const { error } = await supabase.from('events').insert(mapEventToSupabase({ ...event, id }));
        if (error) throw error;
        return;
      } catch (error) {
        console.error("Supabase error adding event:", error);
      }
    }

    try {
      const eventRef = doc(db, 'events', id);
      await setDoc(eventRef, cleanObject({
        ...event,
        id,
        date: event.date instanceof Date ? Timestamp.fromDate(event.date) : event.date
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `events/${id}`);
    }
  },

  async updateEvent(eventId: string, data: Partial<WazirEvent>): Promise<void> {
    if (isSupabaseConfigured()) {
      try {
        const { error } = await supabase.from('events').update(mapEventToSupabase(data)).eq('id', eventId);
        if (error) throw error;
        return;
      } catch (error) {
        console.error("Supabase error updating event:", error);
      }
    }

    try {
      const eventRef = doc(db, 'events', eventId);
      const updateData = { ...data };
      if (data.date instanceof Date) {
        updateData.date = Timestamp.fromDate(data.date);
      }
      await updateDoc(eventRef, cleanObject(updateData));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `events/${eventId}`);
    }
  },

  async deleteEvent(eventId: string): Promise<void> {
    if (isSupabaseConfigured()) {
      try {
        const { error } = await supabase.from('events').delete().eq('id', eventId);
        if (error) throw error;
        return;
      } catch (error) {
        console.error("Supabase error deleting event:", error);
      }
    }

    try {
      await deleteDoc(doc(db, 'events', eventId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `events/${eventId}`);
    }
  },

  async rsvpEvent(eventId: string, userId: string, rsvp: boolean): Promise<void> {
    let event: WazirEvent | null = null;
    
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase.from('events').select('*').eq('id', eventId).maybeSingle();
        if (error) throw error;
        if (data) {
          event = mapEventFromSupabase(data);
        }
      } catch (error) {
        console.error("Supabase error fetching event for RSVP:", error);
      }
    } else {
      try {
        const docSnap = await getDoc(doc(db, 'events', eventId));
        if (docSnap.exists()) {
          event = { id: docSnap.id, ...docSnap.data() } as WazirEvent;
        }
      } catch (error) {
        console.error("Firestore error fetching event for RSVP:", error);
      }
    }

    if (!event) return;

    let rsvpUids = [...(event.rsvpUids || [])];
    if (rsvp) {
      if (!rsvpUids.includes(userId)) rsvpUids.push(userId);
    } else {
      rsvpUids = rsvpUids.filter(uid => uid !== userId);
    }

    await this.updateEvent(eventId, { rsvpUids });
  }
};

