import { doc, onSnapshot, setDoc, getDoc, getDocFromCache, DocumentReference, DocumentData, DocumentSnapshot } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db, ensureAuth } from '../lib/firebase';
import { StorageData, loadStorageData, saveStorageData } from './storage';
import { INITIAL_PRODUCTS } from '../data/initialData';

const STORE_PIN_KEY = 'hershe_pos_store_pin';
const DEFAULT_STORE_PIN = '1234';

export function getStoredPinCode(): string {
  return localStorage.getItem(STORE_PIN_KEY) || DEFAULT_STORE_PIN;
}

export function hasStoredPinCode(): boolean {
  return Boolean(localStorage.getItem(STORE_PIN_KEY));
}

export function setStoredPinCode(pin: string): void {
  localStorage.setItem(STORE_PIN_KEY, pin);
}

export function clearStoredPinCode(): void {
  localStorage.removeItem(STORE_PIN_KEY);
}

function getStoreDocRef(pinCode: string) {
  return doc(db, 'stores', pinCode);
}

/**
 * Register a brand new 4-digit PIN store account.
 * Rejects if the PIN is already taken by another store with existing data.
 */
export async function registerNewStorePin(pinCode: string): Promise<StorageData> {
  const pin = pinCode.trim();
  if (pin.length !== 4 || !/^\d{4}$/.exec(pin)) {
    throw new Error('Store PIN must be exactly 4 numeric digits.');
  }

  await ensureAuth().catch(() => {});

  const storeRef = getStoreDocRef(pin);

  try {
    const snapshot = await getDoc(storeRef);
    if (snapshot.exists()) {
      const data = snapshot.data();
      if (data && (Array.isArray(data.orders) && data.orders.length > 0 || Array.isArray(data.products) && data.products.length > 0)) {
        throw new Error(
          `PIN "${pin}" is already taken by an existing store. Please choose a different 4-digit PIN or select "Existing Store" to connect.`
        );
      }
    }
  } catch (err: any) {
    if (err?.message?.includes('already taken')) throw err;
    console.warn('Existing PIN check skipped:', err);
  }

  const initialData: StorageData = {
    products: INITIAL_PRODUCTS,
    orders: [],
    expenses: [],
    pendingOrders: [],
    shifts: [],
    distributions: {},
    inventory: loadStorageData().inventory,
    inventoryLogs: [],
    currentUser: null,
  };

  await setDoc(storeRef, {
    pinCode: pin,
    products: initialData.products,
    orders: initialData.orders,
    expenses: initialData.expenses,
    pendingOrders: initialData.pendingOrders,
    shifts: initialData.shifts,
    distributions: initialData.distributions,
    inventory: initialData.inventory,
    inventoryLogs: initialData.inventoryLogs,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }, { merge: true });

  setStoredPinCode(pin);
  saveStorageData(initialData);
  return initialData;
}

/**
 * Connect to an existing 4-digit PIN store account.
 * Safely fetches store data or initializes document if needed.
 */
export async function connectExistingStorePin(pinCode: string): Promise<StorageData> {
  const pin = pinCode.trim();
  if (pin.length !== 4 || !/^\d{4}$/.exec(pin)) {
    throw new Error('Store PIN must be exactly 4 numeric digits.');
  }

  await ensureAuth().catch(() => {});

  const storeRef = getStoreDocRef(pin);
  let snapshot: DocumentSnapshot<DocumentData> | null = null;

  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      snapshot = await getDoc(storeRef);
      if (snapshot) break;
    } catch (err) {
      console.warn(`Attempt ${attempt} connecting store PIN ${pin} failed:`, err);
      if (attempt < 4) {
        await new Promise((res) => setTimeout(res, 600));
      }
    }
  }

  if (!snapshot) {
    try {
      snapshot = await getDocFromCache(storeRef);
    } catch (e) {
      console.warn('Cache lookup failed:', e);
    }
  }

  const local = loadStorageData();

  if (snapshot && snapshot.exists()) {
    const raw = snapshot.data();
    const syncedData: StorageData = {
      products: Array.isArray(raw.products) && raw.products.length > 0 ? raw.products : local.products,
      orders: Array.isArray(raw.orders) ? raw.orders : local.orders,
      expenses: Array.isArray(raw.expenses) ? raw.expenses : local.expenses,
      pendingOrders: Array.isArray(raw.pendingOrders) ? raw.pendingOrders : local.pendingOrders,
      shifts: Array.isArray(raw.shifts) ? raw.shifts : local.shifts,
      distributions: raw.distributions && typeof raw.distributions === 'object' ? raw.distributions : local.distributions,
      inventory: Array.isArray(raw.inventory) ? raw.inventory : local.inventory,
      inventoryLogs: Array.isArray(raw.inventoryLogs) ? raw.inventoryLogs : local.inventoryLogs,
      currentUser: local.currentUser || null,
    };
    setStoredPinCode(pin);
    saveStorageData(syncedData);
    return syncedData;
  } else {
    // If store doc does not exist in Cloud Firestore yet, create/merge it with current local data
    const syncedData = local;
    await setDoc(storeRef, {
      pinCode: pin,
      products: syncedData.products,
      orders: syncedData.orders,
      expenses: syncedData.expenses,
      pendingOrders: syncedData.pendingOrders,
      shifts: syncedData.shifts,
      distributions: syncedData.distributions || {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }, { merge: true }).catch((e) => console.warn('Auto setDoc merge failed:', e));

    setStoredPinCode(pin);
    saveStorageData(syncedData);
    return syncedData;
  }
}

/**
 * Real-time synchronization subscription for the active 4-digit PIN store.
 */
export function subscribeToFirebaseSync(onDataChange: (data: StorageData) => void): () => void {
  let unsubscribeSnapshot: (() => void) | null = null;

  const setupSnapshotListener = () => {
    const currentPin = getStoredPinCode();
    if (!currentPin) return;

    if (unsubscribeSnapshot) {
      unsubscribeSnapshot();
    }

    const storeRef = getStoreDocRef(currentPin);

    // Ensure authentication and pull latest cloud document immediately
    ensureAuth().then(() => {
      getDoc(storeRef).then((snap) => {
        if (!snap.exists()) {
          const local = loadStorageData();
          // Only seed if local actually has meaningful items
          setDoc(storeRef, {
            pinCode: currentPin,
            products: local.products,
            orders: local.orders,
            expenses: local.expenses,
            pendingOrders: local.pendingOrders,
            shifts: local.shifts,
            distributions: local.distributions || {},
            inventory: local.inventory || [],
            inventoryLogs: local.inventoryLogs || [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }, { merge: true }).catch((e) => console.warn('Auto seed setDoc failed:', e));
        } else {
          // Document exists on Cloud Firestore! Immediately update local data and trigger UI
          const raw = snap.data();
          if (raw) {
            const local = loadStorageData();
            const syncedData: StorageData = {
              products: Array.isArray(raw.products) && raw.products.length > 0 ? raw.products : local.products,
              orders: Array.isArray(raw.orders) ? raw.orders : local.orders,
              expenses: Array.isArray(raw.expenses) ? raw.expenses : local.expenses,
              pendingOrders: Array.isArray(raw.pendingOrders) ? raw.pendingOrders : local.pendingOrders,
              shifts: Array.isArray(raw.shifts) ? raw.shifts : local.shifts,
              distributions: raw.distributions && typeof raw.distributions === 'object' ? raw.distributions : local.distributions,
              inventory: Array.isArray(raw.inventory) ? raw.inventory : local.inventory,
              inventoryLogs: Array.isArray(raw.inventoryLogs) ? raw.inventoryLogs : local.inventoryLogs,
              currentUser: local.currentUser || null,
            };
            saveStorageData(syncedData);
            onDataChange(syncedData);
          }
        }
      }).catch((e) => console.warn('Initial getDoc check failed:', e));
    }).catch(() => {});

    unsubscribeSnapshot = onSnapshot(
      storeRef,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.exists()) {
          const raw = snapshot.data();
          const local = loadStorageData();
          const syncedData: StorageData = {
            products: Array.isArray(raw.products) && raw.products.length > 0 ? raw.products : local.products,
            orders: Array.isArray(raw.orders) ? raw.orders : local.orders,
            expenses: Array.isArray(raw.expenses) ? raw.expenses : local.expenses,
            pendingOrders: Array.isArray(raw.pendingOrders) ? raw.pendingOrders : local.pendingOrders,
            shifts: Array.isArray(raw.shifts) ? raw.shifts : local.shifts,
            distributions: raw.distributions && typeof raw.distributions === 'object' ? raw.distributions : local.distributions,
            inventory: Array.isArray(raw.inventory) ? raw.inventory : local.inventory,
            inventoryLogs: Array.isArray(raw.inventoryLogs) ? raw.inventoryLogs : local.inventoryLogs,
            currentUser: local.currentUser || null,
          };
          saveStorageData(syncedData);
          onDataChange(syncedData);
        }
      },
      (error) => {
        console.error(`Firestore snapshot error for store PIN [${currentPin}]:`, error);
      }
    );
  };

  setupSnapshotListener();

  const unsubscribeAuth = onAuthStateChanged(auth, () => {
    setupSnapshotListener();
  });

  return () => {
    if (unsubscribeSnapshot) unsubscribeSnapshot();
    unsubscribeAuth();
  };
}

/**
 * Saves terminal store data to the active 4-digit PIN document in Firestore.
 */
export async function saveDataToFirebase(data: StorageData): Promise<void> {
  saveStorageData(data);

  const pin = getStoredPinCode();
  if (!pin) return;

  const storeRef = getStoreDocRef(pin);
  const payload = {
    products: data.products,
    orders: data.orders,
    expenses: data.expenses,
    pendingOrders: data.pendingOrders,
    shifts: data.shifts,
    distributions: data.distributions || {},
    inventory: data.inventory || [],
    inventoryLogs: data.inventoryLogs || [],
    updatedAt: new Date().toISOString(),
  };

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await ensureAuth().catch(() => {});
      await setDoc(storeRef, payload, { merge: true });
      return;
    } catch (err) {
      console.warn(`saveDataToFirebase attempt ${attempt}/3 failed:`, err);
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
    }
  }
}

